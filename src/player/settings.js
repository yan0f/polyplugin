import { ensureTranslitCacheMatchesLanguage } from "../dictionary/cache.js";
import { applyAppearanceSettings } from "../overlay/appearance.js";
import { overlayState } from "../overlay/state.js";
import { preferences } from "./api.js";
import { buildMenu, setPolyscriptEnabled } from "./menu.js";
import { options, readPlayerOptions } from "./options.js";
import { maybeAutoSelectSourceSubtitleTrack } from "./selection.js";
import { clearSentenceAutoResume } from "./sentence.js";
import { connectSidebar, markSettingsApplied, settingsRevision } from "./sidebar.js";
import { syncNativeSubtitleVisibility } from "./visibility.js";
import { refreshSubtitleDisplay } from "../subtitles/playback.js";
import { restartSubtitlePoller } from "../subtitles/poller.js";
import { resetCueTracking } from "../subtitles/scene.js";
import { subtitlesState } from "../subtitles/state.js";
import { clearSubtitleEntriesState } from "../subtitles/timeline.js";
import { cancelSubtitleTranslation, clearTranslationCaches } from "../translation/cache.js";
import { translateCurrentSubtitleFile } from "../translation/files.js";
import { translationState } from "../translation/state.js";

function refreshPluginSettings() {
  if (!overlayState.iinaWindowLoaded) return;
  const revision = preferences.get("settingsRevision");
  if (revision === settingsRevision) return;
  const { polyscriptEnabled: enabled, ...next } = readPlayerOptions();
  const retranslate = next.targetLang !== options.targetLang ||
    next.useNativeSubsWhenAvailable !== options.useNativeSubsWhenAvailable;
  const enableAutoPick = next.autoPickSourceSubtitlesEnabled && !options.autoPickSourceSubtitlesEnabled;
  if (!next.autoLoadSubtitlesEnabled && options.autoLoadSubtitlesEnabled &&
      translationState.exactTimelineFullFileTranslationRequestKey) {
    cancelSubtitleTranslation();
  }
  Object.assign(options, next);
  ensureTranslitCacheMatchesLanguage();
  if (!options.sentenceMode || !options.sentenceSettingsCache.autoResume) clearSentenceAutoResume();
  if (!options.sentenceMode) subtitlesState.sentenceLivePendingAccept = false;
  markSettingsApplied(revision);
  if (retranslate) {
    cancelSubtitleTranslation();
    clearTranslationCaches();
    translationState.usingFullFileTranslation = false;
    subtitlesState.usingNativeTargetSubs = false;
    clearSubtitleEntriesState();
    resetCueTracking();
    restartSubtitlePoller();
  }
  if (enabled && enableAutoPick) maybeAutoSelectSourceSubtitleTrack("settings");
  if (enabled !== options.polyscriptEnabled) {
    setPolyscriptEnabled(enabled, false);
    return;
  }
  if (enabled) {
    syncNativeSubtitleVisibility();
    if (overlayState.overlayLoaded) applyAppearanceSettings();
    subtitlesState.lastRenderedCueToken = "";
    if (retranslate) translateCurrentSubtitleFile({ automatic: true });
    else refreshSubtitleDisplay();
  }
  buildMenu();
}

function setupSettingsSidebar() {
  connectSidebar(refreshPluginSettings);
}

export { refreshPluginSettings, setupSettingsSidebar };
