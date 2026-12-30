import { GOOGLE_TRANSLATE_LANGS, resolveLanguageInput } from "../languages.js";
import { preferences } from "./api.js";
import { coerceBoolean, loadSentenceSettingsFromPreferences, normalizeSentenceSettings, safeLoadFromPreferences } from "./preferences.js";
import { secondaryActive } from "./properties.js";

function readPlayerOptions() {
  const flag = (key, fallback = false) => coerceBoolean(preferences.get(key), fallback);
  const language = preferences.get("targetLang");
  return {
    targetLang: GOOGLE_TRANSLATE_LANGS[language] ? language : "en",
    secondaryTargetLang: String(preferences.get("secondaryTargetLang") || "").trim(),
    polyscriptEnabled: flag("polyscriptEnabled", true),
    alwaysShowSecondary: flag("alwaysShowSecondary"),
    autoPickSourceSubtitlesEnabled: flag("autoPickSourceSubtitles", true),
    segmentationEnabledSetting: flag("segmentationEnabled", true),
    hideNativeSubtitleRendering: flag("hideNativeSubtitleRendering", true),
    showSourceSubtitles: flag("showSourceSubtitles"),
    autoLoadSubtitlesEnabled: flag("autoLoadSubtitles"),
    useNativeSubsWhenAvailable: flag("useNativeSubsWhenAvailable", true),
    sentenceMode: flag("sentenceMode"),
    sentenceSettingsCache: safeLoadFromPreferences(loadSentenceSettingsFromPreferences, normalizeSentenceSettings({})),
  };
}

const options = readPlayerOptions();

function getEffectiveTargetLang() {
  return options.targetLang;
}

function normalizeSubtitleTargetLang(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  return resolveLanguageInput(raw) || raw;
}

function getSecondaryTargetLang() {
  return secondaryActive() ? "" : normalizeSubtitleTargetLang(options.secondaryTargetLang);
}

export { getEffectiveTargetLang, getSecondaryTargetLang, normalizeSubtitleTargetLang, options, readPlayerOptions };
