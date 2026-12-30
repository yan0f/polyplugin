import { buildLookupLinks, openUrlExternal } from "../dictionary/lookup.js";
import { pronounceReading } from "../dictionary/pronunciation.js";
import { normalizeWord } from "../dictionary/segmentation.js";
import { dictCache } from "../dictionary/state.js";
import { applyAppearanceSettings } from "./appearance.js";
import { refreshDefinitionSubtitle } from "./definition.js";
import { scheduleRender } from "./queue.js";
import { interactionState, overlayState } from "./state.js";
import { console, core, overlay } from "../player/api.js";
import { getSecondaryTargetLang, options } from "../player/options.js";
import { safeGetBoolean, secondaryActive } from "../player/properties.js";
import { clearSentenceAutoResume } from "../player/sentence.js";
import { syncNativeSubtitleVisibility } from "../player/visibility.js";
import { subtitlesState } from "../subtitles/state.js";
import { getSecondarySubtitleState } from "../translation/secondary.js";

function updateDefinitionSubtitle() {
  const fallback = secondaryActive() ? "" : getSecondarySubtitleState(subtitlesState.lastCueSecondarySourceText, subtitlesState.lastRenderedText).text;
  refreshDefinitionSubtitle(fallback);
}

function finishDefinition(payload) {
  const resume = interactionState.definitionOpen && payload?.resume === true;
  interactionState.definitionOpen = false;
  if (resume && options.polyscriptEnabled) core.resume();
  const pending = interactionState.deferredDefinitionRender;
  interactionState.deferredDefinitionRender = null;
  if (pending && pending.cueToken === subtitlesState.subLastDisplayedCueToken) {
    scheduleRender(pending.text, pending);
  } else if (subtitlesState.lastRenderedText && (secondaryActive() || getSecondaryTargetLang() || subtitlesState.lastRenderedSourceText)) {
    const fallback = getSecondarySubtitleState(subtitlesState.lastCueSecondarySourceText, subtitlesState.lastRenderedText);
    scheduleRender(subtitlesState.lastRenderedText, { sourceText: fallback.required ? fallback.text : subtitlesState.lastSourceOverlayText });
  }
}

function ensureOverlayLoaded() {
  if (overlayState.overlayLoaded || !options.polyscriptEnabled || !overlayState.iinaWindowLoaded) return;
  try {
    overlay.simpleMode();
    applyAppearanceSettings();
    if (typeof overlay.setClickable === "function") {
      overlay.setClickable(true);
    }
    if (typeof overlay.onMessage === "function") {
      overlay.onMessage("ps:lookup", (payload) => {
        if (!overlayState.lastClickedWord || !payload) return;
        // Resolve the destination locally instead of accepting URLs from the web view.
        const info = dictCache.get(normalizeWord(overlayState.lastClickedWord));
        const link = buildLookupLinks(overlayState.lastClickedWord, info).find(item => item.label === payload.label);
        if (link) void openUrlExternal(link.href);
      });
      overlay.onMessage("ps:pronounce", (payload) => {
        if (!payload || typeof payload.text !== "string") return;
        overlayState.lastOverlayInteractionAt = Date.now();
        void pronounceReading(payload.text);
      });
      overlay.onMessage("ps:definitionClosed", finishDefinition);
      overlay.onMessage("ps:select", (payload) => {
        if (!payload || typeof payload !== "object") return;
        overlayState.lastOverlayInteractionAt = Date.now();
        if (payload.kind === "word") {
          overlayState.lastClickedWord = payload.text || "";
          clearSentenceAutoResume();
          if (safeGetBoolean("pause") !== true) core.pause();
          interactionState.definitionOpen = !!payload.hasCard;
          updateDefinitionSubtitle();
        }
      });
    }
    overlay.show();
    overlay.setOpacity(1);
    overlayState.overlayLoaded = true;
    syncNativeSubtitleVisibility();
  } catch (e) {
    console.log(`POLYSCRIPT-ERROR: Failed to load overlay: ${e.message}`);
  }
}

function dismissDictionaryCard(videoClick = false) {
  if (options.polyscriptEnabled && overlayState.overlayLoaded && typeof overlay.postMessage === "function") {
    overlay.postMessage("ps:closeCard", { videoClick });
  }
}

export { dismissDictionaryCard, ensureOverlayLoaded, updateDefinitionSubtitle };
