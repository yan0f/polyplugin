import { overlayState, schedulerState } from "./state.js";
import { subtitlesState } from "../subtitles/state.js";
import { hasExactSubtitleTimeline } from "../subtitles/timeline.js";

function scheduleRender(text, options = {}) {
  if (!text) return;
  const textString = String(text || "");
  overlayState.pendingRenderText = text;
  overlayState.pendingRenderSourceText = typeof options.sourceText === "string" ? options.sourceText : textString === subtitlesState.lastRenderedText ? subtitlesState.lastRenderedSourceText : "";
  overlayState.pendingRenderCueToken = typeof options.cueToken === "string" ? options.cueToken : textString === subtitlesState.lastRenderedText ? subtitlesState.lastRenderedCueToken : "";
  if (overlayState.renderScheduled) return;
  overlayState.renderScheduled = true;
  const delayMs = hasExactSubtitleTimeline() ? 0 : 80;
  schedulerState.pumpRenderDueAt = Date.now() + delayMs;
}

function scheduleDictionaryOverlayRefresh() {
  if (!subtitlesState.lastRenderedText) return;
  const now = Date.now();
  const elapsed = now - overlayState.lastOverlayInteractionAt;
  if (elapsed >= 320) {
    scheduleRender(subtitlesState.lastRenderedText);
    return;
  }
  schedulerState.pumpDictRefreshDueAt = now + (340 - elapsed);
}

export { scheduleDictionaryOverlayRefresh, scheduleRender };
