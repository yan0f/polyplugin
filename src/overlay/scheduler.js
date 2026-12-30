import { saveTranslitCachesNow } from "../dictionary/cache.js";
import { scheduleRender } from "./queue.js";
import { renderSubtitleOverlay } from "./render.js";
import { overlayState, schedulerState } from "./state.js";
import { console } from "../player/api.js";
import { subtitlesState } from "../subtitles/state.js";

const MAIN_PUMP_INTERVAL_MS = 16;

function runMainPump() {
  const now = Date.now();
  if (schedulerState.pumpRenderDueAt && now >= schedulerState.pumpRenderDueAt) {
    schedulerState.pumpRenderDueAt = 0;
    try {
      runPendingRender();
    } catch (error) {
      console.log(`POLYSCRIPT-WARN: pump render failed: ${String((error?.message) || error)}`);
    }
  }
  if (schedulerState.pumpDictRefreshDueAt && now >= schedulerState.pumpDictRefreshDueAt) {
    schedulerState.pumpDictRefreshDueAt = 0;
    try {
      if (subtitlesState.lastRenderedText && Date.now() - overlayState.lastOverlayInteractionAt >= 320) {
        scheduleRender(subtitlesState.lastRenderedText);
      }
    } catch (_) {
    }
  }
  if (schedulerState.pumpTranslitSaveDueAt && now >= schedulerState.pumpTranslitSaveDueAt) {
    schedulerState.pumpTranslitSaveDueAt = 0;
    try {
      saveTranslitCachesNow();
    } catch (_) {
    }
  }
}

function runPendingRender() {
  overlayState.renderScheduled = false;
  const toRender = overlayState.pendingRenderText;
  const sourceText = overlayState.pendingRenderSourceText;
  const cueToken = overlayState.pendingRenderCueToken;
  overlayState.pendingRenderText = null;
  overlayState.pendingRenderSourceText = "";
  overlayState.pendingRenderCueToken = "";
  if (cueToken && cueToken !== subtitlesState.subLastDisplayedCueToken) return;
  if (toRender) renderSubtitleOverlay(toRender, sourceText);
}

export { MAIN_PUMP_INTERVAL_MS, runMainPump };
