import { scheduleRender } from "../overlay/queue.js";
import { core } from "../player/api.js";
import { getEffectiveTargetLang } from "../player/options.js";
import { subtitlesState } from "../subtitles/state.js";
import { translateText } from "./google.js";
import { ensureSecondarySubtitleTranslation, getSecondarySubtitleState } from "./secondary.js";
import {
  lineTranslationCache,
  lineTranslationPending,
  lineTranslationQueue,
  lineTranslationQueued,
  translationState,
} from "./state.js";

async function translateLine(text) {
  if (!text) return "";
  if (lineTranslationCache.has(text)) return lineTranslationCache.get(text);
  if (lineTranslationPending.has(text) || lineTranslationQueued.has(text)) return null;
  lineTranslationQueue.push(text);
  lineTranslationQueued.add(text);
  pumpLineTranslationQueue();
  return null;
}

function getLineTranslationConcurrency() {
  return 3;
}

function pumpLineTranslationQueue() {
  const maxConcurrency = getLineTranslationConcurrency();
  while (translationState.lineTranslationActive < maxConcurrency && lineTranslationQueue.length > 0) {
    const text = lineTranslationQueue.shift();
    if (!text) continue;
    lineTranslationQueued.delete(text);
    if (lineTranslationPending.has(text)) continue;
    const generation = translationState.lineTranslationGeneration;
    lineTranslationPending.add(text);
    translationState.lineTranslationActive += 1;
    translateLineNow(text, generation).catch(() => {
    }).finally(() => {
      translationState.lineTranslationActive = Math.max(0, translationState.lineTranslationActive - 1);
      lineTranslationPending.delete(text);
      pumpLineTranslationQueue();
    });
  }
}

async function translateLineNow(text, generation) {
  const effectiveTarget = getEffectiveTargetLang();
  try {
    if (!translationState.showedLineTranslateOsd) {
      translationState.showedLineTranslateOsd = true;
      core.osd("POLYSCRIPT: Line-by-line translation active", 2e3);
    }
    const translation = await translateText(text, effectiveTarget, () => generation === translationState.lineTranslationGeneration);
    if (generation !== translationState.lineTranslationGeneration) return;
    if (translation) {
      lineTranslationCache.set(text, translation);
    } else {
      lineTranslationCache.set(text, text);
    }
  } catch (e) {
    if (generation !== translationState.lineTranslationGeneration) return;
    lineTranslationCache.set(text, text);
  } finally {
    if (generation === translationState.lineTranslationGeneration && subtitlesState.lastOriginalText === text && subtitlesState.lastOriginalCueToken && subtitlesState.lastOriginalCueToken === subtitlesState.subLastDisplayedCueToken) {
      const translatedLine = lineTranslationCache.get(text);
      if (translatedLine) {
        const secondaryState = getSecondarySubtitleState(text, translatedLine);
        ensureSecondarySubtitleTranslation(text, subtitlesState.lastOriginalCueToken);
        scheduleRender(translatedLine, {
          sourceText: secondaryState.text || (!secondaryState.required ? subtitlesState.lastOriginalSourceText : ""),
          cueToken: subtitlesState.lastOriginalCueToken
        });
      }
    }
  }
}

export { translateLine };
