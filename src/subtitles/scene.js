import { getSecondaryTargetLang, options } from "../player/options.js";
import { secondaryActive } from "../player/properties.js";
import { getDistinctSecondarySubtitleText, stripSubtitleFormatting } from "./formatting.js";
import { subtitlesState } from "./state.js";
import { findEntryAtTime, hasExactSubtitleTimeline, subtitleTimeMs } from "./timeline.js";
import { translateLine } from "../translation/queue.js";
import { ensureSecondarySubtitleTranslation, getSecondarySubtitleState } from "../translation/secondary.js";
import { lineTranslationCache, translationState } from "../translation/state.js";

function getSynchronizedSourceSubtitleText({ activeEntry = null, timePos = null } = {}) {
  if (secondaryActive() || !options.showSourceSubtitles || getSecondaryTargetLang() || !hasExactSubtitleTimeline()) return "";
  if (translationState.usingFullFileTranslation && (activeEntry?.entry)) {
    const indexedSource = typeof activeEntry.index === "number" ? String((subtitlesState.sourceSubtitleEntries?.[activeEntry.index]?.content) || "").trim() : "";
    if (indexedSource) return indexedSource;
    const directSource = String(activeEntry.entry.sourceContent || "").trim();
    if (directSource) return directSource;
  }
  if (!Array.isArray(subtitlesState.sourceSubtitleEntries) || !subtitlesState.sourceSubtitleEntries.length || !Number.isFinite(timePos)) {
    return "";
  }
  // A separate file has its own clock. Translations of the primary cue above
  // share its timing and must not be shifted a second time.
  const sourceMs = subtitleTimeMs(timePos, "secondary-sub-delay");
  const sourceMatch = findEntryAtTime(subtitlesState.sourceSubtitleEntries, sourceMs, subtitlesState.lastSourceSubtitleIndex);
  if (sourceMatch?.entry) {
    subtitlesState.lastSourceSubtitleIndex = sourceMatch.index;
    return String(sourceMatch.entry.content || "").trim();
  }
  if (typeof (sourceMatch?.index) === "number" && sourceMatch.index >= 0) {
    subtitlesState.lastSourceSubtitleIndex = Math.max(0, sourceMatch.index - 1);
  }
  return "";
}

function resetCueTracking() {
  subtitlesState.liveCueActive = false;
  subtitlesState.subLastDisplayedCueToken = "";
  subtitlesState.subLastDisplayedSub = null;
  subtitlesState.subLastDisplayedText = "";
  subtitlesState.subFirstShownAt = 0;
  subtitlesState.lastCueSecondarySourceText = "";
}

function buildSubtitleCueToken({ exactTimelineMode, activeEntry, currentText }) {
  if (exactTimelineMode && (activeEntry?.entry)) {
    const entry = activeEntry.entry;
    const start = Number(entry?.startMs);
    const end = Number(entry?.endMs);
    const index = String((entry?.index) || activeEntry.index || "");
    return JSON.stringify([
      index,
      Number.isFinite(start) ? start : "",
      Number.isFinite(end) ? end : "",
      String(currentText || "")
    ]);
  }
  return JSON.stringify(["live", subtitlesState.liveCueSequence, currentText]);
}

function composeSubtitleScene({ activeEntry, rawCurrentText, timePos, exactTimelineMode }) {
  const exactEntry = exactTimelineMode && (activeEntry?.entry) ? activeEntry.entry : null;
  if (!exactEntry) {
    const currentText2 = String(rawCurrentText || "");
    const plainCurrentText = stripSubtitleFormatting(currentText2);
    const secondaryState2 = getSecondarySubtitleState(plainCurrentText, plainCurrentText);
    if (plainCurrentText && getSecondaryTargetLang()) {
      ensureSecondarySubtitleTranslation(plainCurrentText);
    }
    return {
      currentText: currentText2,
      sourceText: secondaryState2.text,
      secondarySourceText: plainCurrentText,
      cueToken: buildSubtitleCueToken({ exactTimelineMode: false, currentText: currentText2 }),
      hasRenderableCue: !!plainCurrentText.trim()
    };
  }
  const sourceText = getSynchronizedSourceSubtitleText({ activeEntry, timePos }) || String(exactEntry.sourceContent || "").trim();
  const entryContent = String(exactEntry.content || "").trim();
  const sourceContent = String(exactEntry.sourceContent || "").trim();
  let currentText = "";
  if (translationState.usingFullFileTranslation || subtitlesState.usingNativeTargetSubs) {
    currentText = entryContent;
  } else {
    const translatedText = String(exactEntry.translatedContent || "").trim();
    const cachedText = lineTranslationCache.get(sourceContent || entryContent);
    currentText = translatedText || String(cachedText || "").trim() || sourceContent || entryContent;
    if (!translatedText && !String(cachedText || "").trim() && (sourceContent || entryContent)) {
      translateLine(sourceContent || entryContent);
    }
  }
  const cueSourceText = sourceContent || entryContent;
  const secondarySourceText = subtitlesState.usingNativeTargetSubs ? cueSourceText || sourceText : cueSourceText;
  const secondaryState = getSecondarySubtitleState(secondarySourceText, currentText);
  const renderSourceText = secondaryState.text || (!secondaryState.required && options.showSourceSubtitles ? getDistinctSecondarySubtitleText(sourceText, currentText) : "");
  const cueToken = buildSubtitleCueToken({
    exactTimelineMode: true,
    activeEntry,
    currentText
  });
  return {
    currentText,
    sourceText: renderSourceText,
    secondarySourceText,
    cueToken,
    hasRenderableCue: !!currentText
  };
}

export { composeSubtitleScene, resetCueTracking };
