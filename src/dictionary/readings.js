import { ensureTranslitCacheMatchesLanguage, readingSourceLang, scheduleTranslitCacheSave, translitTokensCache } from "./cache.js";
import { romanize } from "./koroman.js";
import { detectSegmentationLangForText, normalizeWord, segmentText } from "./segmentation.js";
import { DICT_LANG, dictionaryState, translitCache, translitPending } from "./state.js";
import { normalizeReadingCasing } from "./tokens.js";
import { scheduleRender } from "../overlay/queue.js";
import { overlayState } from "../overlay/state.js";
import { console, mpv } from "../player/api.js";
import { options } from "../player/options.js";
import { normalizeLangForSubtitleMatch } from "../player/track-languages.js";
import { subtitlesState } from "../subtitles/state.js";
import { subtitleTimeMs } from "../subtitles/timeline.js";
import { GOOGLE_TRANSLATE_CLIENT, safeHttpGet } from "../translation/google.js";

function isKoreanReadingLanguage(language = readingSourceLang()) {
  const normalized = normalizeLangForSubtitleMatch(language || "");
  return normalized === "ko" || normalized.startsWith("ko-");
}

function getLocalKoreanRomanization(text) {
  const value = String(text || "").trim();
  if (!value || !/[\p{Script=Hangul}]/u.test(value)) return "";
  try {
    const romanized = romanize(value, {
      usePronunciationRules: true,
      useHyphen: true
    });
    return String(romanized || "").trim();
  } catch (error) {
    console.log(`POLYSCRIPT-WARN: Local Korean romanization failed: ${String((error?.message) || error)}`);
    return "";
  }
}

async function fetchTransliterationBatch(texts) {
  ensureTranslitCacheMatchesLanguage();
  const language = readingSourceLang();
  const wanted = Array.from(new Set((texts || []).map((t) => String(t || "")).filter(Boolean))).filter((t) => !translitTokensCache.has(t) && !translitPending.has(t)).slice(0, 40);
  if (!wanted.length) return;
  wanted.forEach((t) => translitPending.add(t));
  let anyStored = false;
  try {
    if (isKoreanReadingLanguage()) {
      wanted.forEach((text) => {
        const reading = getLocalKoreanRomanization(text);
        if (!reading) return;
        translitTokensCache.set(text, [{ t: text, r: reading }]);
        translitCache.set(normalizeWord(text), reading);
        anyStored = true;
      });
      if (anyStored) return;
    }
    for (let start = 0; start < wanted.length; start += 4) {
      if (language !== readingSourceLang()) return;
      await Promise.all(wanted.slice(start, start + 4).map(async (text) => {
        try {
          const url = `https://translate.googleapis.com/translate_a/single?client=${GOOGLE_TRANSLATE_CLIENT}&sl=${encodeURIComponent(readingSourceLang())}&tl=${encodeURIComponent(DICT_LANG)}&dt=rm&q=${encodeURIComponent(text)}`;
          const res = await safeHttpGet(url);
          if (language !== readingSourceLang()) return;
          const data = res.data;
          let translit = "";
          if (data && data[0] && data[0][data[0].length - 1] && data[0][data[0].length - 1][3]) {
            translit = data[0][data[0].length - 1][3] || "";
          }
          if (translit) {
            translitCache.set(normalizeWord(text), normalizeReadingCasing(translit, text));
            anyStored = true;
          }
        } catch (_) {
        }
      }));
    }
  } finally {
    if (language !== readingSourceLang()) return;
    wanted.forEach((t) => {
      const key = normalizeWord(t);
      if (!translitTokensCache.has(t) && !translitCache.has(key)) {
        translitCache.set(key, "");
      }
      translitPending.delete(t);
    });
    if (anyStored) {
      scheduleTranslitCacheSave();
      if (subtitlesState.lastRenderedText) scheduleRender(subtitlesState.lastRenderedText);
    }
  }
}
const TRANSLIT_PREFETCH_CUES = 30;

function prefetchUpcomingTransliterations() {
  if (!overlayState.showTransliteration || !Array.isArray(subtitlesState.subtitleEntries) || !subtitlesState.subtitleEntries.length) return;
  let nowMs = null;
  try {
    const timePos = typeof mpv.getNumber === "function" ? mpv.getNumber("time-pos") : null;
    if (Number.isFinite(timePos)) nowMs = subtitleTimeMs(timePos);
  } catch (_) {
  }
  if (nowMs == null) return;
  const segs = new Set();
  let taken = 0;
  for (const entry of subtitlesState.subtitleEntries) {
    if (taken >= TRANSLIT_PREFETCH_CUES || segs.size >= 240) break;
    const start = Number(entry?.startMs);
    if (!Number.isFinite(start) || start < nowMs) continue;
    taken += 1;
    const text = String(entry.translatedContent || entry.content || "").replace(/\\n|\\N/g, "\n");
    for (const line of text.split("\n")) {
      const lang = detectSegmentationLangForText(line);
      if (!lang) continue;
      for (const seg of segmentText(line, lang, true)) {
        const segText = seg.text || "";
        if (!seg.isWord || !segText.trim()) continue;
        if (!shouldTransliterate(segText) && options.segmentationEnabledSetting) continue;
        if (translitTokensCache.has(segText) || translitCache.has(normalizeWord(segText))) continue;
        segs.add(segText);
        if (segs.size >= 240) break;
      }
    }
  }
  if (segs.size && !dictionaryState.translitPrefetchRunning) {
    const all = Array.from(segs);
    dictionaryState.translitPrefetchRunning = true;
    void (async () => {
      try {
        for (let i = 0; i < all.length; i += 40) {
          await fetchTransliterationBatch(all.slice(i, i + 40));
        }
      } catch (_) {
      } finally {
        dictionaryState.translitPrefetchRunning = false;
      }
    })();
  }
}

function shouldTransliterate(word) {
  if (!word || word.length > 20) return false;
  if (/^[a-zA-Z0-9\s.,!?'"-]+$/.test(word)) return false;
  return true;
}

export {
  fetchTransliterationBatch,
  getLocalKoreanRomanization,
  isKoreanReadingLanguage,
  prefetchUpcomingTransliterations,
  shouldTransliterate,
};
