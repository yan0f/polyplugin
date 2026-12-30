import { applyAppearanceSettings } from "../overlay/appearance.js";
import { ensureOverlayLoaded } from "../overlay/interaction.js";
import { clearSubtitleOverlay } from "../overlay/render.js";
import { overlayState } from "../overlay/state.js";
import { console, core, menu, overlay } from "./api.js";
import { options } from "./options.js";
import { selectionState } from "./selection-state.js";
import { clearSentenceAutoResume } from "./sentence.js";
import { saveMenuSetting } from "./sidebar.js";
import { setPrimarySubtitleTrack } from "./tracks.js";
import { syncNativeSubtitleVisibility } from "./visibility.js";
import { resetCueTracking } from "../subtitles/scene.js";
import { subtitlesState } from "../subtitles/state.js";
import { clearSubtitleEntriesState } from "../subtitles/timeline.js";
import { cancelSubtitleTranslation } from "../translation/cache.js";
import { translateCurrentSubtitleFile } from "../translation/files.js";
import { translationState } from "../translation/state.js";

let menuForceUpdateScheduled = false;

function requestMenuForceUpdate() {
  if (menuForceUpdateScheduled) return;
  menuForceUpdateScheduled = true;
  setTimeout(() => {
    menuForceUpdateScheduled = false;
    try {
      menu.forceUpdate();
    } catch (e) {
      console.log(`POLYSCRIPT-ERROR: menu.forceUpdate failed: ${e.message}`);
    }
  }, 0);
}

function setPolyscriptEnabled(nextEnabled, persist = true) {
  options.polyscriptEnabled = !!nextEnabled;
  if (persist) saveMenuSetting("polyscriptEnabled", options.polyscriptEnabled);
  if (!options.polyscriptEnabled) {
    translationState.usingFullFileTranslation = false;
    clearSubtitleEntriesState();
    subtitlesState.lastSubtitleText = "";
    subtitlesState.lastOriginalText = "";
    subtitlesState.lastRenderedText = "";
    resetCueTracking();
    cancelSubtitleTranslation();
    clearSentenceAutoResume();
    clearSubtitleOverlay();
    try {
      if (selectionState.lastNativeSubId != null) {
        setPrimarySubtitleTrack(selectionState.lastNativeSubId);
      }
    } catch {
    }
    syncNativeSubtitleVisibility();
    try {
      overlay?.setOpacity?.(0);
      overlay?.hide?.();
    } catch {
    }
  } else {
    ensureOverlayLoaded();
    if (overlayState.overlayLoaded) applyAppearanceSettings();
    overlay?.show?.();
    overlay?.setOpacity?.(1);
    syncNativeSubtitleVisibility();
    translateCurrentSubtitleFile({ automatic: true });
  }
  core.osd(`POLYSCRIPT: Subtitles ${options.polyscriptEnabled ? "On" : "Off"}`, 1500);
  buildMenu();
}

function toggleSentenceModeSimple() {
  options.sentenceMode = !options.sentenceMode;
  saveMenuSetting("sentenceMode", options.sentenceMode);
  if (!options.sentenceMode) subtitlesState.sentenceLivePendingAccept = false;
  clearSentenceAutoResume();
  core.osd(`POLYSCRIPT: Sentence Mode ${options.sentenceMode ? "On" : "Off"}`, 1500);
  buildMenu();
}

function buildMenu() {
  menu.removeAllItems();
  menu.addItem(
    menu.item(`Polyscript Subtitles (${options.polyscriptEnabled ? "On" : "Off"})`, () => {
      setPolyscriptEnabled(!options.polyscriptEnabled);
    })
  );
  menu.addItem(
    menu.item(`Sentence Mode (${options.sentenceMode ? "On" : "Off"})`, () => {
      toggleSentenceModeSimple();
    }, { keyBinding: "cmd+shift+s" })
  );
  menu.addItem(
    menu.item("Re-translate Subtitles", () => {
      translateCurrentSubtitleFile();
    }, { keyBinding: "cmd+shift+r" })
  );
  requestMenuForceUpdate();
}

export { buildMenu, setPolyscriptEnabled };
