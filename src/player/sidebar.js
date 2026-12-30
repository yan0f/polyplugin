import { console, preferences, sidebar } from "./api.js";

// Expose only form fields to the sidebar, never arbitrary stored preferences.
const sidebarKeys = [
  "polyscriptEnabled", "targetLang", "secondaryTargetLang", "alwaysShowSecondary",
  "showSourceSubtitles", "useNativeSubsWhenAvailable", "autoPickSourceSubtitles",
  "autoLoadSubtitles", "hideNativeSubtitleRendering", "showTransliteration",
  "segmentationEnabled", "sentenceMode", "sentenceAutoResume",
  "sentenceAutoResumeDelay"
];
let sidebarReady = false;

function sendSidebarSettings() {
  if (!sidebarReady) return;
  const values = {};
  for (const key of sidebarKeys) values[key] = preferences.get(key);
  try {
    sidebar.postMessage("ps:settings", values);
  } catch (error) {
    console.log("Polyscript sidebar update failed: " + error.message);
  }
}

function saveSetting(key, value) {
  preferences.set(key, value);
  const revision = Math.max(Date.now(), Number(preferences.get("settingsRevision") || 0) + 1);
  preferences.set("settingsRevision", revision);
  preferences.sync();
  return revision;
}

function saveMenuSetting(key, value) {
  markSettingsApplied(saveSetting(key, value));
}

function markSettingsApplied(revision) {
  settingsRevision = revision;
  sendSidebarSettings();
}

// The settings webview shares preferences with each player but has no change event.
let settingsRevision = preferences.get("settingsRevision");

function connectSidebar(onChange) {
  if (!sidebar) return;
  sidebarReady = false;
  // IINA clears all sidebar listeners inside loadFile. Register after navigation starts.
  sidebar.loadFile("dist/settings/index.html");
  sidebar.onMessage("ps:getSettings", () => {
    sidebarReady = true;
    sendSidebarSettings();
  });
  sidebar.onMessage("ps:setSetting", payload => {
    if (!payload || !sidebarKeys.includes(payload.key)) return;
    saveSetting(payload.key, payload.value);
    onChange();
  });
}

export { connectSidebar, markSettingsApplied, saveMenuSetting, settingsRevision };
