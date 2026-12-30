import { console, preferences } from "./api.js";

function coerceBoolean(raw, fallback = false) {
  if (typeof raw === "boolean") return raw;
  if (typeof raw === "number") {
    if (raw === 1) return true;
    if (raw === 0) return false;
  }
  if (typeof raw === "string") {
    const normalized = raw.trim().toLowerCase();
    if (!normalized) return false;
    if (normalized === "true" || normalized === "1" || normalized === "yes" || normalized === "on") return true;
    if (normalized === "false" || normalized === "0" || normalized === "no" || normalized === "off") return false;
  }
  return fallback;
}

function normalizeSentenceSettings(raw = {}) {
  const delay = Number(raw.delay);
  return {
    autoResume: coerceBoolean(raw.autoResume, false),
    delay: Number.isFinite(delay) ? Math.max(0, Math.min(15, delay)) : 2,
  };
}

function loadSentenceSettingsFromPreferences() {
  return normalizeSentenceSettings({
    autoResume: preferences.get("sentenceAutoResume"),
    delay: preferences.get("sentenceAutoResumeDelay"),
  });
}

function safeLoadFromPreferences(loader, fallback) {
  try {
    const value = loader();
    return value == null ? fallback : value;
  } catch (e) {
    console.log(`POLYSCRIPT-ERROR: Failed to load settings from preferences: ${e.message}`);
    return fallback;
  }
}

export { coerceBoolean, loadSentenceSettingsFromPreferences, normalizeSentenceSettings, safeLoadFromPreferences };
