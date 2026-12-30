import { GOOGLE_TRANSLATE_LANGS, getLangLabel, resolveLanguageInput } from "../languages.js";
import { console } from "./api.js";
import { getEffectiveTargetLang } from "./options.js";
import { normalizeSubtitleComparisonText } from "../subtitles/formatting.js";

const NATIVE_SUBTITLE_LANG_ALIASES = {
  iw: "he",
  jw: "jv",
  in: "id",
  mo: "ro",
  sh: "sr",
  eng: "en",
  spa: "es",
  fra: "fr",
  fre: "fr",
  deu: "de",
  ger: "de",
  ita: "it",
  por: "pt",
  rus: "ru",
  jpn: "ja",
  kor: "ko",
  zho: "zh",
  chi: "zh",
  ell: "el",
  gre: "el",
  heb: "he",
  ara: "ar",
  hin: "hi",
  nld: "nl",
  dut: "nl",
  nor: "no-family",
  nob: "no-family",
  nno: "no-family",
  fil: "fil",
  tgl: "fil",
  lat: "la"
};

function normalizeLangForSubtitleMatch(code) {
  const raw = String(code || "").trim().toLowerCase().replace(/_/g, "-");
  if (!raw) return "";
  const zhSimplified = ["zh", "zh-cn", "zh-sg", "zh-my", "zh-hans"];
  if (zhSimplified.includes(raw) || raw.startsWith("zh-hans-") || raw.startsWith("zh-cn-") || raw.startsWith("zh-sg-")) {
    return "zh-hans";
  }
  const zhTraditional = ["zh-tw", "zh-hk", "zh-mo", "zh-hant"];
  if (zhTraditional.includes(raw) || raw.startsWith("zh-hant-") || raw.startsWith("zh-tw-") || raw.startsWith("zh-hk-")) {
    return "zh-hant";
  }
  if (raw === "no" || raw === "nb" || raw === "nn") return "no-family";
  if (raw === "tl" || raw === "fil") return "fil";
  if (NATIVE_SUBTITLE_LANG_ALIASES[raw]) return NATIVE_SUBTITLE_LANG_ALIASES[raw];
  const [base, ...rest] = raw.split("-");
  const canonicalBase = NATIVE_SUBTITLE_LANG_ALIASES[base] || base;
  if (canonicalBase === "no-family" || canonicalBase === "fil" || canonicalBase === "zh-hans" || canonicalBase === "zh-hant") {
    return canonicalBase;
  }
  return rest.length ? `${canonicalBase}-${rest.join("-")}` : canonicalBase;
}

function normalizeBaseLang(langCode) {
  const normalized = normalizeLangForSubtitleMatch(langCode);
  if (!normalized) return "";
  if (normalized === "zh-hans" || normalized === "zh-hant" || normalized === "no-family" || normalized === "fil") {
    return normalized;
  }
  return normalized.split(/[-_]/)[0];
}

function langMatchesTarget(trackLang, target) {
  const available = normalizeLangForSubtitleMatch(trackLang);
  const requested = normalizeLangForSubtitleMatch(target);
  if (!available || !requested) return false;
  if (available === requested) return true;
  if (available.startsWith(requested + "-")) return true;
  if (requested.startsWith(available + "-")) return true;
  return normalizeBaseLang(available) === normalizeBaseLang(requested);
}

function getLanguageSearchTokens(value) {
  const tokens = new Set();
  const raw = String(value || "").trim();
  if (!raw) return tokens;
  const resolvedCode = resolveLanguageInput(raw);
  const normalizedCode = normalizeLangForSubtitleMatch(resolvedCode || raw);
  const baseCode = normalizeBaseLang(normalizedCode);
  const displayName = resolvedCode ? getLangLabel(resolvedCode) : "";
  [raw, resolvedCode, normalizedCode, baseCode, displayName].forEach((candidate) => {
    const normalized = String(candidate || "").trim().toLowerCase();
    if (normalized) tokens.add(normalized);
  });
  return tokens;
}

const LANGUAGE_ROUTING_MATRIX = {
  "en": ["de", "nl", "no", "sv", "es", "fr", "da", "en"],
  "es": ["pt", "fr", "it", "en", "gl", "ca", "de"],
  "fr": ["es", "pt", "it", "en", "de", "ca", "ru"],
  "de": ["en", "nl", "no", "da", "sv", "ru", "fr"],
  "it": ["es", "fr", "pt", "en", "de", "ca", "ru"],
  "pt": ["es", "fr", "it", "en", "gl", "ca", "de"],
  "ru": ["uk", "pl", "en", "cs", "de", "es", "fr"],
  "ja": ["en", "de", "zh", "fr", "ko", "es", "ru"],
  "ko": ["en", "ja", "de", "zh", "ru", "es", "fr"],
  "zh": ["en", "de", "es", "ru", "fr", "ja", "pt"],
  "ar": ["he", "en", "es", "fr", "de", "ru", "it"],
  "hi": ["ur", "en", "de", "es", "ru", "fr", "pt"],
  "bn": ["en", "de", "ru", "fr", "es", "hi", "nl"],
  "tr": ["en", "de", "es", "fr", "ja", "ru", "he"],
  "pl": ["ru", "cs", "uk", "en", "de", "es", "fr"],
  "nl": ["de", "en", "no", "sv", "es", "da", "fr"],
  "sv": ["en", "de", "da", "no", "nl", "ru", "es"],
  "da": ["en", "de", "sv", "no", "nl", "ru", "fr"],
  "no": ["en", "de", "da", "sv", "nl", "ru", "es"],
  "fi": ["en", "es", "ru", "de", "fr", "pt", "it"],
  "cs": ["ru", "pl", "en", "uk", "de", "es", "fr"],
  "el": ["en", "es", "de", "ru", "fr", "it", "pt"],
  "he": ["en", "es", "fr", "de", "ru", "pt", "it"],
  "hu": ["fi", "en", "de", "es", "fr", "ru", "pt"],
  "ro": ["es", "fr", "it", "pt", "en", "de", "ru"],
  "th": ["en", "fr", "es", "de", "ru", "he", "pt"],
  "vi": ["en", "fr", "es", "de", "ru", "he", "pt"],
  "id": ["ms", "en", "fr", "es", "de", "ru", "he"],
  "ms": ["id", "en", "fr", "es", "de", "ru", "he"],
  "uk": ["ru", "pl", "en", "de", "cs", "fr", "es"],
  "bg": ["ru", "en", "pl", "uk", "es", "de", "cs"],
  "hr": ["ru", "en", "pl", "uk", "de", "es", "cs"],
  "sr": ["ru", "en", "pl", "uk", "de", "es", "cs"],
  "sk": ["ru", "cs", "pl", "en", "uk", "de", "es"],
  "sl": ["ru", "pl", "en", "uk", "cs", "de", "es"],
  "et": ["fi", "en", "es", "de", "ru", "fr", "pt"],
  "lv": ["ru", "en", "de", "pl", "uk", "fr", "cs"],
  "lt": ["ru", "en", "pl", "cs", "de", "uk", "es"],
  "ka": ["en", "de", "es", "fr", "ru", "nl", "pt"],
  "ur": ["hi", "en", "es", "de", "ru", "fr", "pt"],
  "ta": ["en", "de", "ja", "es", "fr", "ru", "zh"],
  "te": ["en", "de", "ja", "es", "fr", "ru", "zh"],
  "ml": ["en", "ja", "de", "zh", "ru", "fr", "es"],
  "kn": ["en", "ja", "de", "es", "fr", "ru", "zh"],
  "gu": ["hi", "en", "de", "es", "ru", "fr", "it"],
  "mr": ["en", "de", "fr", "hi", "ru", "es", "nl"],
  "pa": ["en", "de", "ru", "es", "fr", "hi", "pl"],
  "af": ["de", "en", "nl", "no", "fr", "sv", "da"],
  "ca": ["es", "pt", "fr", "it", "en", "gl", "de"],
  "eu": ["en", "es", "fr", "de", "ru", "he", "pt"],
  "gl": ["es", "pt", "fr", "it", "en", "ca", "de"],
  "la": ["it", "es", "pt", "fr", "en", "de", "ru"],
  "tl": ["en", "es", "fr", "ru", "ms", "de", "pt"],
  "iw": ["he", "en", "es", "fr", "de", "ru", "pt"],
  "jw": ["ms", "en", "id", "fr", "de", "es", "ru"],
  "lzh": ["zh", "ja", "ko", "en", "de", "es", "ru"],
};
LANGUAGE_ROUTING_MATRIX.grc = ["es", "en", "la", "el", "it", "fr", "de"];

function getTrackLanguageHint(track) {
  const direct = String((track?.lang) || (track?.language) || "").trim();
  if (direct) return direct;
  const title = String((track?.title) || "").trim();
  if (!title) return "";
  const titleTokens = title.toLowerCase().split(/[^a-z\u00c0-\u024f\u0370-\u03ff]+/u).filter(Boolean);
  const titleTokenSet = new Set(titleTokens);
  for (const [code, name] of Object.entries(GOOGLE_TRANSLATE_LANGS)) {
    const normalizedCode = normalizeBaseLang(code);
    const normalizedName = String(name || "").toLowerCase();
    if (titleTokenSet.has(String(code).toLowerCase()) || titleTokenSet.has(normalizedCode) || titleTokenSet.has(normalizedName)) {
      return code;
    }
  }
  return "";
}

function getRoutingTargetCode(targetLanguage) {
  const normalized = normalizeSubtitleComparisonText(targetLanguage);
  if (normalized === "ancient greek" || normalized === "grc") return "grc";
  return normalizeBaseLang(targetLanguage);
}

function getOptimalSourceLang(targetLanguage, availableLangs) {
  if (!availableLangs || availableLangs.length === 0) return { lang: null, reason: "no_captions" };
  if (!targetLanguage) return { lang: availableLangs[0], reason: "no_target" };
  let targetCode = getRoutingTargetCode(targetLanguage);
  const idealSources = (LANGUAGE_ROUTING_MATRIX[targetCode] || ["en"]).slice();
  if (!idealSources.includes(targetCode)) {
    idealSources.unshift(targetCode);
  }
  for (const preferred of idealSources) {
    for (const avail of availableLangs) {
      const baseAvail = normalizeBaseLang(avail);
      if (baseAvail === preferred) {
        let reason = "routing_matrix";
        if (preferred === targetCode) reason = "direct_match";
        else if (preferred === "en") reason = "fallback_english";
        return { lang: avail, reason, preferred };
      }
    }
  }
  const enTrack = availableLangs.find((l) => normalizeBaseLang(l) === "en");
  if (enTrack) return { lang: enTrack, reason: "absolute_fallback_en" };
  return { lang: availableLangs[0], reason: "last_resort" };
}

function pickBestSourceSubtitleTrack(tracks, targetLangOverride, options = {}) {
  if (!Array.isArray(tracks) || !tracks.length) return null;
  const availableLangs = tracks.map(getTrackLanguageHint).filter(Boolean);
  const effectiveTarget = targetLangOverride || getEffectiveTargetLang();
  const routing = availableLangs.length > 1 ? getOptimalSourceLang(effectiveTarget, availableLangs) : null;
  const scored = tracks.map((track) => {
    let score = 0;
    if (options.honorSelected !== false && track.selected) score += 1e4;
    if (track.default) score += 400;
    if (track["external-filename"] || track["external_filename"]) score += 120;
    const title = String(track.title || "").toLowerCase();
    if (title.includes("sdh") || title.includes("hearing") || title.includes("commentary")) {
      score -= 60;
    }
    if (title.includes("sign")) {
      score -= 25;
    }
    if (routing && routing.lang) {
      const trackLang = normalizeBaseLang(getTrackLanguageHint(track));
      const routedLang = normalizeBaseLang(routing.lang);
      if (trackLang && routedLang && trackLang === routedLang) {
        score += 500;
      }
    }
    return { track, score };
  });
  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return Number(a.track.id) - Number(b.track.id);
  });
  if (routing) {
    const winner = scored[0]?.track;
    const winnerLang = winner ? getTrackLanguageHint(winner) || "?" : "?";
    console.log(`POLYSCRIPT: Source language routing: target=${effectiveTarget}, optimal=${routing.lang} (${routing.reason}), selected=${winnerLang}`);
  }
  return (scored[0]?.track) || null;
}

export { getLanguageSearchTokens, langMatchesTarget, normalizeLangForSubtitleMatch, pickBestSourceSubtitleTrack };
