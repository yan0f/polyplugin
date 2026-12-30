import { refreshDefinitionSubtitle } from "../overlay/definition.js";
import { scheduleRender } from "../overlay/queue.js";
import { interactionState } from "../overlay/state.js";
import { console } from "../player/api.js";
import { getEffectiveTargetLang, getSecondaryTargetLang, normalizeSubtitleTargetLang } from "../player/options.js";
import { secondaryActive } from "../player/properties.js";
import { getDistinctSecondarySubtitleText, normalizeSubtitleComparisonText } from "../subtitles/formatting.js";
import { subtitlesState } from "../subtitles/state.js";
import { restoreLineBreaks, translateBatch } from "./batch.js";
import { translateText } from "./google.js";
import { EXACT_TIMELINE_WINDOW_LOOKAHEAD, secondaryTranslationCache, secondaryTranslationPending, translationState } from "./state.js";

function getSecondaryTranslationCacheKey(text, target = getSecondaryTargetLang()) {
  const source = String(text || "").trim();
  const lang = normalizeSubtitleTargetLang(target);
  if (!source || !lang) return "";
  return JSON.stringify([lang, source]);
}

function getSecondarySubtitleState(sourceText, primaryText = "") {
  const target = getSecondaryTargetLang();
  const source = String(sourceText || "").trim();
  if (!target || !source) {
    return { required: false, ready: true, text: "" };
  }
  if (normalizeSubtitleComparisonText(target) === normalizeSubtitleComparisonText(getEffectiveTargetLang())) {
    return { required: false, ready: true, text: "" };
  }
  const key = getSecondaryTranslationCacheKey(source, target);
  if (!key) {
    return { required: false, ready: true, text: "" };
  }
  if (secondaryTranslationCache.has(key)) {
    const text = getDistinctSecondarySubtitleText(secondaryTranslationCache.get(key), primaryText);
    return {
      required: true,
      ready: true,
      text,
      // Cached but identical to the primary line — the secondary language is the source
      // language, or a name/number both languages share. The pair is complete; there is
      // simply no distinct second line to show, so this must not block rendering (which
      // previously left the previous cue's pair frozen on screen until the next cue).
      duplicate: !text
    };
  }
  ensureSecondarySubtitleTranslation(source);
  return { required: true, ready: false, text: "" };
}

function isSecondarySubtitleSatisfied(state) {
  if (!(state?.required)) return true;
  return !!state.ready && (!!String(state.text || "").trim() || !!state.duplicate);
}

function ensureSecondarySubtitleTranslation(sourceText, cueToken = subtitlesState.subLastDisplayedCueToken) {
  const target = getSecondaryTargetLang();
  const source = String(sourceText || "").trim();
  const key = getSecondaryTranslationCacheKey(source, target);
  if (!key || secondaryTranslationCache.has(key) || secondaryTranslationPending.has(key)) return;
  secondaryTranslationPending.add(key);
  translateText(source, target, () => target === getSecondaryTargetLang()).then((translated) => {
    if (target !== getSecondaryTargetLang()) return;
    const text = String(translated || "").trim();
    secondaryTranslationCache.set(key, text || source);
  }).catch(() => {
    secondaryTranslationCache.set(key, source);
  }).finally(() => {
    secondaryTranslationPending.delete(key);
  }).then(() => {
    maybeScheduleRenderForCompletedSecondary();
  });
}

function maybeScheduleRenderForCompletedSecondary() {
  const source = String(subtitlesState.lastCueSecondarySourceText || "").trim();
  if (!source || !subtitlesState.lastRenderedText || secondaryActive()) return;
  const secondaryState = getSecondarySubtitleState(source, subtitlesState.lastRenderedText);
  if (interactionState.definitionOpen) refreshDefinitionSubtitle(secondaryState.text);
  if (!subtitlesState.lastRenderedCueToken || subtitlesState.lastRenderedCueToken !== subtitlesState.subLastDisplayedCueToken) return;
  if (!isSecondarySubtitleSatisfied(secondaryState) || secondaryState.text === subtitlesState.lastRenderedSourceText) return;
  scheduleRender(subtitlesState.lastRenderedText, {
    sourceText: secondaryState.text || "",
    cueToken: subtitlesState.subLastDisplayedCueToken
  });
}

async function prefetchSecondarySubtitleWindow(anchorIndex, count = EXACT_TIMELINE_WINDOW_LOOKAHEAD) {
  if (translationState.translatingFile) return false;
  const target = getSecondaryTargetLang();
  if (!target || !Array.isArray(subtitlesState.subtitleEntries) || !subtitlesState.subtitleEntries.length) return false;
  if (normalizeSubtitleComparisonText(target) === normalizeSubtitleComparisonText(getEffectiveTargetLang())) return false;
  if (!Number.isFinite(Number(anchorIndex)) || anchorIndex < 0 || anchorIndex >= subtitlesState.subtitleEntries.length) return false;
  const start = Math.max(0, Number(anchorIndex) - 2);
  const end = Math.min(subtitlesState.subtitleEntries.length, Number(anchorIndex) + count);
  const batch = [];
  for (let i = start; i < end; i += 1) {
    const source = String((subtitlesState.subtitleEntries[i]?.sourceContent) || (subtitlesState.subtitleEntries[i]?.content) || "").trim();
    const key = getSecondaryTranslationCacheKey(source, target);
    if (!key || secondaryTranslationCache.has(key) || secondaryTranslationPending.has(key)) continue;
    secondaryTranslationPending.add(key);
    batch.push({ key, source });
  }
  if (!batch.length) return true;
  try {
    const texts = batch.map((item) => item.source.replace(/\n/g, " <|ps_line|> "));
    const job = translationState.currentTranslateJobId;
    const isCurrent = () => job === translationState.currentTranslateJobId && target === getSecondaryTargetLang();
    const translated = await translateBatch(texts, target, isCurrent);
    if (!isCurrent()) return false;
    batch.forEach((item, index) => {
      const restored = restoreLineBreaks(translated[index]).trim();
      secondaryTranslationCache.set(item.key, restored || item.source);
    });
    return true;
  } catch (error) {
    batch.forEach((item) => {
      secondaryTranslationCache.set(item.key, item.source);
    });
    console.log(`POLYSCRIPT-WARN: Secondary subtitle prefetch failed: ${String((error?.message) || error)}`);
    return false;
  } finally {
    batch.forEach((item) => {
      secondaryTranslationPending.delete(item.key);
    });
    maybeScheduleRenderForCompletedSecondary();
  }
}

export { ensureSecondarySubtitleTranslation, getSecondarySubtitleState, prefetchSecondarySubtitleWindow };
