import { ensureTranslitCacheMatchesLanguage, loadPersistedTranslitCaches } from "./dictionary/cache.js";
import { applyAppearanceSettings } from "./overlay/appearance.js";
import { dismissDictionaryCard, ensureOverlayLoaded } from "./overlay/interaction.js";
import { clearSubtitleOverlay } from "./overlay/render.js";
import { MAIN_PUMP_INTERVAL_MS, runMainPump } from "./overlay/scheduler.js";
import { interactionState, overlayState } from "./overlay/state.js";
import { console, event, input } from "./player/api.js";
import { buildMenu } from "./player/menu.js";
import { options } from "./player/options.js";
import { safeGetBoolean, secondaryActive } from "./player/properties.js";
import { resetTrackSelection, maybeAutoSelectSourceSubtitleTrack, setTrackReadyHandler } from "./player/selection.js";
import { clearSentenceAutoResume } from "./player/sentence.js";
import { refreshPluginSettings, setupSettingsSidebar } from "./player/settings.js";
import { invalidateTrackListCache } from "./player/tracks.js";
import { syncNativeScales, syncNativeSubtitleVisibility } from "./player/visibility.js";
import { clearExtractedSubtitles } from "./subtitles/extraction.js";
import { initializeSubtitleSystem, pollForSubtitleChanges, refreshSubtitleDisplay } from "./subtitles/playback.js";
import { setSubtitlePollHandler } from "./subtitles/poller.js";
import { resetCueTracking } from "./subtitles/scene.js";
import { syncSourceSubtitleTrack } from "./subtitles/sources.js";
import { subtitlesState } from "./subtitles/state.js";
import { clearSubtitleEntriesState } from "./subtitles/timeline.js";
import { cancelSubtitleTranslation } from "./translation/cache.js";
import { maybeStartExactTimelineFullFileTranslation } from "./translation/files.js";
import { linesState } from "./translation/lines.js";
import { translationState } from "./translation/state.js";

setSubtitlePollHandler(pollForSubtitleChanges);
setTrackReadyHandler(maybeStartExactTimelineFullFileTranslation);
loadPersistedTranslitCaches();
ensureTranslitCacheMatchesLanguage();

setInterval(runMainPump, MAIN_PUMP_INTERVAL_MS);

setInterval(refreshPluginSettings, 500);

// Video clicks bypass the overlay DOM. Observe before IINA handles the click.
if (input && typeof input.onMouseDown === "function") {
  input.onMouseDown(input.MOUSE, () => {
    dismissDictionaryCard(true);
    return false;
  }, input.PRIORITY_HIGH);
}
const appearanceProperties = [
  "sub-font", "sub-font-size", "sub-scale-by-window",
  "sub-bold", "sub-italic", "sub-color", "sub-outline-size", "sub-outline-color",
  "sub-border-style", "sub-back-color", "sub-shadow-color", "sub-shadow-offset",
  "sub-pos", "secondary-sub-pos", "sub-margin-x", "sub-margin-y", "sub-align-x", "sub-align-y"
];
for (const key of ["sub-scale", "secondary-sub-scale"]) {
  event.on("mpv." + key + ".changed", () => {
    syncNativeScales();
    refreshPlayerAppearance();
  });
}

function refreshPlayerAppearance() {
  if (overlayState.overlayLoaded && options.polyscriptEnabled) applyAppearanceSettings();
}
for (const property of appearanceProperties) {
  event.on("mpv." + property + ".changed", refreshPlayerAppearance);
}

event.on("mpv.pause.changed", () => {
  if (safeGetBoolean("pause") === false) dismissDictionaryCard();
  if (secondaryActive() || interactionState.definitionOpen) refreshSubtitleDisplay();
});
event.on("mpv.sub-visibility.changed", refreshSubtitleDisplay);
for (const key of ["secondary-sid", "secondary-sub-visibility"]) {
  event.on("mpv." + key + ".changed", () => {
    if (!options.polyscriptEnabled) return;
    syncSourceSubtitleTrack();
    refreshSubtitleDisplay();
  });
}
event.on("mpv.secondary-sub-delay.changed", () => {
  if (secondaryActive()) refreshSubtitleDisplay();
  else if (options.showSourceSubtitles) pollForSubtitleChanges();
});
event.on("mpv.secondary-sub-text.changed", () => {
  if (secondaryActive() && (options.alwaysShowSecondary || safeGetBoolean("pause"))) refreshSubtitleDisplay();
});
event.on("iina.file-loaded", () => {
  interactionState.definitionOpen = false;
  interactionState.deferredDefinitionRender = null;
  refreshPlayerAppearance();
  invalidateTrackListCache();
  translationState.usingFullFileTranslation = false;
  subtitlesState.usingNativeTargetSubs = false;
  clearSubtitleEntriesState();
  subtitlesState.lastTimePos = null;
  resetTrackSelection();
  clearSentenceAutoResume();
  subtitlesState.mediaGeneration++;
  subtitlesState.lastSubtitleText = "";
  if (overlayState.overlayLoaded && options.polyscriptEnabled) clearSubtitleOverlay();
  clearExtractedSubtitles();
  cancelSubtitleTranslation();
  resetCueTracking();
  linesState.lastLookaheadIndex = -1;
  syncNativeSubtitleVisibility();
  setTimeout(() => maybeAutoSelectSourceSubtitleTrack("file-loaded"), 450);
  setTimeout(initializeSubtitleSystem, 1500);
});

event.on("iina.window-loaded", () => {
  overlayState.iinaWindowLoaded = true;
  try {
    setupSettingsSidebar();
  } catch (error) {
    console.log("Polyscript sidebar unavailable: " + error.message);
  }
  refreshPluginSettings();
  buildMenu();
  ensureOverlayLoaded();
  syncNativeSubtitleVisibility();
});
