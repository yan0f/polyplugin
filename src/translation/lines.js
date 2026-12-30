import { scheduleRender } from "../overlay/queue.js";
import { console, mpv } from "../player/api.js";
import { getEffectiveTargetLang, getSecondaryTargetLang } from "../player/options.js";
import { primaryVisible } from "../player/properties.js";
import { stripSubtitleFormatting } from "../subtitles/formatting.js";
import { composeSubtitleScene } from "../subtitles/scene.js";
import { subtitlesState } from "../subtitles/state.js";
import { findEntryAtTime, getLiveSubtitleText, hasExactSubtitleTimeline, subtitleTimeMs } from "../subtitles/timeline.js";
import { restoreLineBreaks, translateBatch } from "./batch.js";
import { maybeStartExactTimelineFullFileTranslation } from "./files.js";
import { translateLine } from "./queue.js";
import { ensureSecondarySubtitleTranslation, getSecondarySubtitleState, prefetchSecondarySubtitleWindow } from "./secondary.js";
import { EXACT_TIMELINE_WINDOW_LOOKAHEAD, lineTranslationCache, translationState } from "./state.js";

const linesState = {
  lastLookaheadIndex: -1
};

const LOOKAHEAD_COUNT = 8;
const PREFETCH_INITIAL_COUNT = 24;
const EXACT_TIMELINE_WINDOW_REFRESH_DISTANCE = 12;

function prefetchUpcomingTranslations(currentText) {
  if (!primaryVisible() || !subtitlesState.subtitleEntries || !subtitlesState.subtitleEntries.length) return;
  if (translationState.usingFullFileTranslation) return;
  if (hasExactSubtitleTimeline()) return;
  const timePos = typeof mpv.getNumber === "function" ? mpv.getNumber("time-pos") : null;
  let idx = -1;
  if (typeof timePos === "number") {
    const result = findEntryAtTime(subtitlesState.subtitleEntries, subtitleTimeMs(timePos), linesState.lastLookaheadIndex > 0 ? linesState.lastLookaheadIndex - 1 : 0);
    idx = result.index;
  }
  if (idx < 0 && currentText) {
    const trimmed = currentText.trim();
    for (let i = Math.max(0, linesState.lastLookaheadIndex - 2); i < subtitlesState.subtitleEntries.length; i++) {
      if (subtitlesState.subtitleEntries[i].content && subtitlesState.subtitleEntries[i].content.trim() === trimmed) {
        idx = i;
        break;
      }
    }
  }
  if (idx < 0) return;
  linesState.lastLookaheadIndex = idx;
  for (let i = 1; i <= LOOKAHEAD_COUNT; i++) {
    const next = idx + i;
    if (next >= subtitlesState.subtitleEntries.length) break;
    const nextText = subtitlesState.subtitleEntries[next].content;
    if (nextText && !lineTranslationCache.has(nextText)) {
      translateLine(nextText);
    }
    if (nextText && getSecondaryTargetLang()) {
      ensureSecondarySubtitleTranslation(nextText);
    }
  }
}

function prefetchFirstLines() {
  if (!primaryVisible() || !subtitlesState.subtitleEntries || !subtitlesState.subtitleEntries.length) return;
  if (translationState.usingFullFileTranslation) {
    if (hasExactSubtitleTimeline()) {
      void prefetchSecondarySubtitleWindow(0, EXACT_TIMELINE_WINDOW_LOOKAHEAD).catch(() => {
      });
    }
    return;
  }
  if (hasExactSubtitleTimeline()) {
    maybeStartExactTimelineFullFileTranslation("prefetch");
    if (translationState.translatingFile) return;
    void ensureExactTimelineTranslationWindow(0).catch(() => {
    });
    void prefetchSecondarySubtitleWindow(0, EXACT_TIMELINE_WINDOW_LOOKAHEAD).catch(() => {
    });
    return;
  }
  const count = Math.min(PREFETCH_INITIAL_COUNT, subtitlesState.subtitleEntries.length);
  for (let i = 0; i < count; i++) {
    const text = subtitlesState.subtitleEntries[i].content;
    if (text && !lineTranslationCache.has(text)) {
      translateLine(text);
    }
    if (text && getSecondaryTargetLang()) {
      ensureSecondarySubtitleTranslation(text);
    }
  }
}

function prefetchExactTimelineTranslations(activeEntry, reason = "playback") {
  if (!hasExactSubtitleTimeline()) return;
  if (!Array.isArray(subtitlesState.subtitleEntries) || !subtitlesState.subtitleEntries.length) return;
  if (translationState.translatingFile) return;
  const anchorIndex = Number(activeEntry?.index);
  if (!Number.isFinite(anchorIndex) || anchorIndex < 0 || anchorIndex >= subtitlesState.subtitleEntries.length) return;
  const entry = activeEntry?.entry;
  const sourceText = String((entry?.sourceContent) || (entry?.content) || "").trim();
  if (getSecondaryTargetLang()) {
    void prefetchSecondarySubtitleWindow(anchorIndex, EXACT_TIMELINE_WINDOW_LOOKAHEAD).catch(() => {
    });
  }
  if (translationState.usingFullFileTranslation || subtitlesState.usingNativeTargetSubs) return;
  const currentNeedsTranslation = !!sourceText && !String((entry?.translatedContent) || "").trim() && !String(lineTranslationCache.get(sourceText) || "").trim();
  const currentNeedsSecondary = !!sourceText && getSecondarySubtitleState(sourceText, String((entry?.translatedContent) || lineTranslationCache.get(sourceText) || "")).required && !getSecondarySubtitleState(sourceText, String((entry?.translatedContent) || lineTranslationCache.get(sourceText) || "")).ready;
  const shouldRefreshWindow = currentNeedsTranslation || currentNeedsSecondary || translationState.exactTimelineWindowAnchorIndex < 0 || anchorIndex < translationState.exactTimelineWindowAnchorIndex || anchorIndex >= translationState.exactTimelineWindowAnchorIndex + EXACT_TIMELINE_WINDOW_REFRESH_DISTANCE;
  if (!shouldRefreshWindow) return;
  if (translationState.exactTimelineWindowActive && translationState.exactTimelineWindowAnchorIndex === anchorIndex) return;
  console.log(`POLYSCRIPT: Prefetching exact subtitle window (${reason}) at ${anchorIndex}.`);
  void ensureExactTimelineTranslationWindow(anchorIndex).catch((error) => {
    console.log(`POLYSCRIPT-ERROR: Exact subtitle window prefetch failed: ${String((error?.message) || error)}`);
  });
}

async function ensureExactTimelineTranslationWindow(anchorIndex) {
  if (translationState.translatingFile || !hasExactSubtitleTimeline() || translationState.usingFullFileTranslation || subtitlesState.usingNativeTargetSubs) return false;
  if (!Array.isArray(subtitlesState.subtitleEntries) || !subtitlesState.subtitleEntries.length) return false;
  if (!Number.isFinite(Number(anchorIndex)) || anchorIndex < 0 || anchorIndex >= subtitlesState.subtitleEntries.length) return false;
  const windowStart = Math.max(0, Number(anchorIndex) - 2);
  const windowEnd = Math.min(subtitlesState.subtitleEntries.length, Number(anchorIndex) + EXACT_TIMELINE_WINDOW_LOOKAHEAD);
  const entriesToTranslate = subtitlesState.subtitleEntries.slice(windowStart, windowEnd).filter((entry) => {
    const source = String((entry?.content) || "").trim();
    return source && !String((entry?.translatedContent) || "").trim();
  });
  if (!entriesToTranslate.length) {
    translationState.exactTimelineWindowAnchorIndex = Number(anchorIndex);
    return true;
  }
  if (translationState.exactTimelineWindowAnchorIndex === Number(anchorIndex) && translationState.exactTimelineWindowActive) {
    return false;
  }
  const effectiveTarget = getEffectiveTargetLang();
  const batchSize = 18;
  const generation = ++translationState.exactTimelineWindowGeneration;
  translationState.exactTimelineWindowAnchorIndex = Number(anchorIndex);
  translationState.exactTimelineWindowActive = true;
  try {
    for (let i = 0; i < entriesToTranslate.length; i += batchSize) {
      if (generation !== translationState.exactTimelineWindowGeneration) return false;
      const batch = entriesToTranslate.slice(i, i + batchSize);
      const batchTexts = batch.map((entry) => stripSubtitleFormatting(entry.content).replace(/\n/g, " <|ps_line|> "));
      const translations = await translateBatch(batchTexts, effectiveTarget, () => generation === translationState.exactTimelineWindowGeneration);
      if (generation !== translationState.exactTimelineWindowGeneration) return false;
      batch.forEach((entry, index) => {
        const restored = restoreLineBreaks(translations[index]).trim();
        entry.translatedContent = restored;
        if (entry.content && entry.translatedContent) {
          lineTranslationCache.set(entry.content, entry.translatedContent);
        }
      });
      const timePos = typeof mpv.getNumber === "function" ? mpv.getNumber("time-pos") : null;
      const timeMs = subtitleTimeMs(timePos);
      const activeEntry = timeMs != null ? findEntryAtTime(subtitlesState.subtitleEntries, timeMs, subtitlesState.lastActiveSubtitleIndex) : { entry: null, index: -1 };
      if ((activeEntry?.entry) && batch.includes(activeEntry.entry)) {
        const scene = composeSubtitleScene({
          activeEntry,
          timePos,
          rawCurrentText: getLiveSubtitleText(),
          exactTimelineMode: true
        });
        if (scene.hasRenderableCue) {
          scheduleRender(scene.currentText, { sourceText: scene.sourceText, cueToken: scene.cueToken });
        }
      }
    }
    return true;
  } catch (error) {
    console.log(`POLYSCRIPT-ERROR: Exact timeline window translation failed: ${String((error?.message) || error)}`);
    return false;
  } finally {
    if (generation === translationState.exactTimelineWindowGeneration) {
      translationState.exactTimelineWindowActive = false;
    }
  }
}

export { linesState, prefetchExactTimelineTranslations, prefetchFirstLines, prefetchUpcomingTranslations };
