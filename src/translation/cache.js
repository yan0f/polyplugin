import { dictCache, dictPending, translitCache, translitPending, wordInfoQueue } from "../dictionary/state.js";
import { resetCueTracking } from "../subtitles/scene.js";
import { subtitlesState } from "../subtitles/state.js";
import {
  lineTranslationCache,
  lineTranslationPending,
  lineTranslationQueue,
  lineTranslationQueued,
  secondaryTranslationCache,
  secondaryTranslationPending,
  translationState,
} from "./state.js";

function cancelSubtitleTranslation() {
  translationState.currentTranslateJobId++;
  translationState.translatingFile = false;
  translationState.exactTimelineFullFileTranslationRequestKey = "";
  translationState.exactTimelineWindowGeneration++;
  translationState.exactTimelineWindowActive = false;
  translationState.lineTranslationGeneration++;
  lineTranslationQueue.length = 0;
  lineTranslationQueued.clear();
}

function hashString(value) {
  const input = String(value || "");
  let hash = 5381;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash << 5) + hash ^ input.charCodeAt(i);
  }
  return (hash >>> 0).toString(36);
}

function preparedTranslationIsUntranslated(cachedEntries, sourceEntries) {
  const compared = Math.min(cachedEntries.length, sourceEntries.length);
  if (compared < 8) return false;
  let identical = 0;
  let counted = 0;
  for (let index = 0; index < compared; index += 1) {
    const cached = String((cachedEntries[index]?.content) || "").trim();
    const source = String((sourceEntries[index]?.content) || "").trim();
    if (source.length < 12) continue;
    counted += 1;
    if (cached === source) identical += 1;
  }
  return counted >= 8 && identical / counted > 0.8;
}

function preparedTranslationLooksCorrupt(text) {
  const raw = String(text || "");
  if (!raw) return false;
  return /<\s*\|\s*p\s*s\s*_\s*l\s*i\s*n\s*e\s*\|\s*>/i.test(raw) || /P\s*S\s*9\s*9\s*9\s*9\s*1/i.test(raw);
}

function buildPreparedSubtitleCachePath(sourceKey) {
  return `/tmp/polyscript_prepared_${hashString(sourceKey)}.srt`;
}

function clearTranslationCaches() {
  translitCache.clear();
  translitPending.clear();
  dictCache.clear();
  dictPending.clear();
  wordInfoQueue.length = 0;
  lineTranslationCache.clear();
  lineTranslationPending.clear();
  lineTranslationQueue.length = 0;
  lineTranslationQueued.clear();
  secondaryTranslationCache.clear();
  secondaryTranslationPending.clear();
  translationState.lineTranslationGeneration += 1;
  translationState.exactTimelineWindowGeneration += 1;
  translationState.exactTimelineWindowAnchorIndex = -1;
  translationState.exactTimelineWindowActive = false;
  translationState.exactTimelineFullFileTranslationRequestKey = "";
  if (Array.isArray(subtitlesState.subtitleEntries)) {
    subtitlesState.subtitleEntries.forEach((entry) => {
      if (entry && typeof entry === "object") {
        delete entry.translatedContent;
      }
    });
  }
  resetCueTracking();
  subtitlesState.lastRenderedText = "";
  subtitlesState.lastRenderedSourceText = "";
  subtitlesState.lastRenderedCueToken = "";
  subtitlesState.lastOriginalText = "";
  subtitlesState.lastOriginalCueToken = "";
  subtitlesState.lastOriginalSourceText = "";
  translationState.showedLineTranslateOsd = false;
  subtitlesState.usingNativeTargetSubs = false;
}

export {
  buildPreparedSubtitleCachePath,
  cancelSubtitleTranslation,
  clearTranslationCaches,
  hashString,
  preparedTranslationIsUntranslated,
  preparedTranslationLooksCorrupt,
};
