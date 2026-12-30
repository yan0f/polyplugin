import { dictCache, translitCache, translitCharCache, translitPending, translitTokenUpgradeAttempted } from "./state.js";
import { indexTranslitTokens } from "./tokens.js";
import { schedulerState } from "../overlay/state.js";
import { console, file } from "../player/api.js";
import { getEffectiveTargetLang } from "../player/options.js";
import { normalizeLangForSubtitleMatch } from "../player/track-languages.js";

const translitTokensCache = new Map();
const TRANSLIT_CACHE_FILE = "@data/translit-cache-v2.json";
let translitCacheLang = null;
const TRANSLIT_CACHE_LIMITS = { translit: 5e3, tokens: 3e3, dict: 500 };

function trimMapToLimit(map, limit) {
  while (map.size > limit) {
    const oldest = map.keys().next().value;
    map.delete(oldest);
  }
}

function loadPersistedTranslitCaches() {
  try {
    if (!file || typeof file.read !== "function") return;
    if (typeof file.exists === "function" && !file.exists(TRANSLIT_CACHE_FILE)) return;
    const raw = file.read(TRANSLIT_CACHE_FILE);
    if (!raw) return;
    const data = JSON.parse(raw);
    translitCacheLang = typeof data.lang === "string" ? data.lang : null;
    if (translitCacheLang !== readingSourceLang()) return;
    for (const [k, v] of Object.entries(data.translit || {})) {
      if (typeof v === "string" && v) translitCache.set(k, v);
    }
    for (const [k, v] of Object.entries(data.tokens || {})) {
      if (Array.isArray(v) && v.length) {
        translitTokensCache.set(k, v);
        indexTranslitTokens(v);
      }
    }
    for (const [k, v] of Object.entries(data.dict || {})) {
      if (v && typeof v === "object" && !dictCache.has(k)) dictCache.set(k, v);
    }
    console.log(`POLYSCRIPT: Loaded persisted caches (translit=${translitCache.size} tokens=${translitTokensCache.size} dict=${dictCache.size})`);
  } catch (error) {
    console.log(`POLYSCRIPT-WARN: Failed to load persisted translit caches: ${String((error?.message) || error)}`);
  }
}

function saveTranslitCachesNow() {
  try {
    if (!file || typeof file.write !== "function") return;
    trimMapToLimit(translitCache, TRANSLIT_CACHE_LIMITS.translit);
    trimMapToLimit(translitTokensCache, TRANSLIT_CACHE_LIMITS.tokens);
    trimMapToLimit(dictCache, TRANSLIT_CACHE_LIMITS.dict);
    const data = { lang: String(translitCacheLang || ""), translit: {}, tokens: {}, dict: {} };
    for (const [k, v] of translitCache) {
      if (typeof v === "string" && v) data.translit[k] = v;
    }
    for (const [k, v] of translitTokensCache) {
      if (Array.isArray(v) && v.length) data.tokens[k] = v;
    }
    for (const [k, v] of dictCache) {
      if (v && (v.translation || v.translit || Array.isArray(v.dictionary) && v.dictionary.length)) {
        data.dict[k] = v;
      }
    }
    file.write(TRANSLIT_CACHE_FILE, JSON.stringify(data));
  } catch (error) {
    console.log(`POLYSCRIPT-WARN: Failed to save translit caches: ${String((error?.message) || error)}`);
  }
}

function scheduleTranslitCacheSave() {
  schedulerState.pumpTranslitSaveDueAt = Date.now() + 3e3;
}

function readingSourceLang() {
  return normalizeLangForSubtitleMatch(getEffectiveTargetLang() || "");
}

function ensureTranslitCacheMatchesLanguage() {
  const lang = String(readingSourceLang() || "");
  if (translitCacheLang === lang) return;
  if (translitCacheLang !== null) {
    console.log(`POLYSCRIPT: Reading language changed (${translitCacheLang} -> ${lang}); clearing cached readings.`);
    translitCache.clear();
    translitTokensCache.clear();
    translitPending.clear();
    translitTokenUpgradeAttempted.clear();
    translitCharCache.clear();
  }
  translitCacheLang = lang;
}

export {
  ensureTranslitCacheMatchesLanguage,
  loadPersistedTranslitCaches,
  readingSourceLang,
  saveTranslitCachesNow,
  scheduleTranslitCacheSave,
  translitTokensCache,
};
