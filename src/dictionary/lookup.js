import { readingSourceLang, scheduleTranslitCacheSave } from "./cache.js";
import { getLocalKoreanRomanization, isKoreanReadingLanguage } from "./readings.js";
import { cleanWord, normalizeWord, shouldLookup } from "./segmentation.js";
import { DICT_LANG, WORD_INFO_CONCURRENCY, dictCache, dictPending, dictionaryState, translitCache, wordInfoQueue } from "./state.js";
import { scheduleDictionaryOverlayRefresh } from "../overlay/queue.js";
import { utils } from "../player/api.js";
import { normalizeLangForSubtitleMatch } from "../player/track-languages.js";
import { getSelectedSubTrack } from "../player/tracks.js";
import { escapeHtml } from "../subtitles/formatting.js";
import { GOOGLE_TRANSLATE_CLIENT, safeHttpGet, translateTextGoogle } from "../translation/google.js";

function enqueueWordInfo(word) {
  const key = normalizeWord(word);
  if (!key) return;
  if (dictCache.has(key) || dictPending.has(key)) return;
  wordInfoQueue.push(key);
  pumpWordInfoQueue();
}

function pumpWordInfoQueue() {
  if (dictionaryState.wordInfoActive >= WORD_INFO_CONCURRENCY) return;
  const next = wordInfoQueue.shift();
  if (!next) return;
  dictionaryState.wordInfoActive += 1;
  fetchWordInfo(next).catch(() => {
  }).finally(() => {
    dictionaryState.wordInfoActive -= 1;
    pumpWordInfoQueue();
  });
}

async function openUrlExternal(url) {
  const target = String(url || "").trim();
  if (!target || !(utils?.exec)) return false;
  try {
    await utils.exec("/usr/bin/open", [target]);
    return true;
  } catch {
    return false;
  }
}

function parseDictionary(data) {
  if (!data || !data[12]) return [];
  return data[12].map((posEntry) => ({
    pos: posEntry[0],
    definitions: (posEntry[1] || []).map((defEntry) => ({
      def: defEntry[0],
      example: defEntry[2] || null
    }))
  }));
}

function normalizeLookupInfo(data) {
  let translation = "";
  if (data && data[0]) {
    data[0].forEach((seg) => {
      if (seg[0]) translation += seg[0];
    });
  }
  let translit = "";
  if (data && data[0] && data[0][data[0].length - 1] && data[0][data[0].length - 1][3]) {
    translit = data[0][data[0].length - 1][3] || "";
  }
  return {
    translation,
    translit,
    dictionary: parseDictionary(data),
  };
}

function truncateLookupCopy(text, maxLength = 180) {
  const normalized = String(text || "").replace(/\s+/g, " ").trim();
  if (!normalized || normalized.length <= maxLength) return normalized;
  const sliced = normalized.slice(0, maxLength);
  const boundary = sliced.lastIndexOf(" ");
  return `${(boundary > 80 ? sliced.slice(0, boundary) : sliced).trim()}\u2026`;
}

function hasExpandedLookupDetails(info) {
  const dictionaryEntries = Array.isArray(info?.dictionary) ? info.dictionary : [];
  const hasDenseDictionary = dictionaryEntries.some((entry) => {
    const definitions = Array.isArray(entry?.definitions) ? entry.definitions : [];
    return definitions.length > 1 || definitions.some((definition) => String((definition?.def) || "").trim().length > 180);
  });
  return hasDenseDictionary;
}

function inferLookupLanguage(word, info = null) {
  const selectedTrack = getSelectedSubTrack();
  const selectedTrackLang = normalizeLangForSubtitleMatch((selectedTrack?.lang) || (selectedTrack?.language) || "");
  if (selectedTrackLang === "la") return "lat";
  const sourceText = String(word || "");
  if (/[\u1F00-\u1FFF]/u.test(sourceText)) return "grc";
  return "";
}

function buildLookupLinks(word, info = null) {
  const term = cleanWord(word);
  if (!term) return [];
  const lookupLanguage = inferLookupLanguage(term, info);
  const encodedWord = encodeURIComponent(term);
  const googleSourceLanguage = lookupLanguage === "lat" ? "la" : "auto";
  const links = [
    {
      label: "Google Translate",
      href: `https://translate.google.com/?sl=${googleSourceLanguage}&tl=en&text=${encodedWord}&op=translate`
    }
  ];
  if (lookupLanguage === "grc" || lookupLanguage === "lat") {
    links.push(
      {
        label: "Logeion",
        href: `https://logeion.uchicago.edu/${encodedWord}`
      },
      {
        label: "Wiktionary",
        href: `https://en.wiktionary.org/wiki/${encodedWord}`
      }
    );
  }
  links.push({
    label: "Search",
    href: `https://www.google.com/search?q=define+${encodedWord}`
  });
  return links;
}

function buildLookupLinksHtml(word, info = null) {
  const links = buildLookupLinks(word, info);
  if (!links.length) return "";
  const openLink = "event.stopPropagation(); if (window.iina && window.iina.postMessage) { event.preventDefault(); window.iina.postMessage('ps:lookup', { label: this.textContent }); }";
  return `<div class="ps-dict-links">${links.map((link) => `<a class="ps-dict-link" data-clickable onclick="${openLink}" href="${escapeHtml(link.href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(link.label)}</a>`).join("")}</div>`;
}

async function fetchWordInfo(word) {
  const key = normalizeWord(word);
  if (!key || dictCache.has(key) || dictPending.has(key)) return;
  if (!shouldLookup(key)) return;
  const language = readingSourceLang();
  dictPending.add(key);
  try {
    if (isKoreanReadingLanguage()) {
      const translation = await translateTextGoogle(key, DICT_LANG, "ko");
      if (language !== readingSourceLang()) return;
      const info2 = {
        translation: String(translation || "").trim(),
        translit: getLocalKoreanRomanization(key),
        dictionary: [],
      };
      dictCache.set(key, info2);
      if (info2.translit) translitCache.set(key, info2.translit);
      scheduleTranslitCacheSave();
      return;
    }
    const url = `https://translate.googleapis.com/translate_a/single?client=${GOOGLE_TRANSLATE_CLIENT}&sl=${encodeURIComponent(readingSourceLang())}&tl=${encodeURIComponent(DICT_LANG)}&dt=t&dt=rm&dt=md&dt=ex&q=${encodeURIComponent(key)}`;
    const translationResp = await safeHttpGet(url);
    if (language !== readingSourceLang() || translationResp.statusCode >= 400 || !translationResp.data) return;
    const info = normalizeLookupInfo(translationResp.data);
    dictCache.set(key, info);
    const { translit } = info;
    if (translit) translitCache.set(key, translit);
    scheduleTranslitCacheSave();
  } catch (e) {
    return;
  } finally {
    if (language === readingSourceLang()) dictPending.delete(key);
    if (dictCache.has(key)) scheduleDictionaryOverlayRefresh();
  }
}

export {
  buildLookupLinks,
  buildLookupLinksHtml,
  enqueueWordInfo,
  hasExpandedLookupDetails,
  openUrlExternal,
  truncateLookupCopy,
};
