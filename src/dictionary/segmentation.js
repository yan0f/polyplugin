import { options } from "../player/options.js";

function segmentText(text, lang, forceSegmentation = false) {
  if (!options.segmentationEnabledSetting && !forceSegmentation) {
    return text.split(/(\s+)/).filter((t) => t.length > 0).map((t) => ({
      text: t,
      isWord: !/^\s+$/.test(t)
    }));
  }
  const needsSegmentation = ["th", "zh", "ja", "lo", "km", "my"].some(
    (l) => lang && lang.startsWith(l)
  );
  if (needsSegmentation && typeof Intl !== "undefined" && Intl.Segmenter) {
    try {
      const segmenter = new Intl.Segmenter(lang, { granularity: "word" });
      return Array.from(segmenter.segment(text)).map((s) => ({
        text: s.segment,
        isWord: !!s.isWordLike
      }));
    } catch (e) {
    }
  }
  return text.split(/(\s+)/).filter((t) => t.length > 0).map((t) => ({
    text: t,
    isWord: !/^\s+$/.test(t)
  }));
}

function getSegmentationLang() {
  const lang = options.targetLang || "";
  if (/^[a-z]{2,3}(-[A-Za-z]{2})?$/.test(lang)) {
    return lang;
  }
  return "en";
}

function detectSegmentationLangForText(text) {
  const value = String(text || "");
  if (!value) return "";
  if (/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(value)) return "ja";
  if (/[\p{Script=Han}]/u.test(value)) return "zh";
  if (/[\p{Script=Thai}]/u.test(value)) return "th";
  if (/[\p{Script=Lao}]/u.test(value)) return "lo";
  if (/[\p{Script=Khmer}]/u.test(value)) return "km";
  if (/[\p{Script=Myanmar}]/u.test(value)) return "my";
  return "";
}

function cleanWord(word) {
  return String(word || "").replace(/\p{P}+/gu, "").trim();
}

function normalizeWord(word) {
  return cleanWord(word).toLowerCase();
}

function shouldLookup(word) {
  if (!word || word.length > 24) return false;
  if (/^\s+$/.test(word)) return false;
  return true;
}

export { cleanWord, detectSegmentationLangForText, getSegmentationLang, normalizeWord, segmentText, shouldLookup };
