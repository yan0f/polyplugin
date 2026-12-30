import { interactionState, overlayState } from "./state.js";
import { overlay } from "../player/api.js";
import { getSecondaryTargetLang, options } from "../player/options.js";
import { secondaryActive } from "../player/properties.js";
import { nativeSecondaryText } from "../player/visibility.js";
import { formattedSubtitleToHtml, getDistinctSecondarySubtitleText, parseInlineSubtitleFormatting } from "../subtitles/formatting.js";
import { subtitlesState } from "../subtitles/state.js";

function refreshDefinitionSubtitle(translation) {
  if (!interactionState.definitionOpen || !overlayState.overlayLoaded || !options.polyscriptEnabled) return;
  // mpv already applies secondary-sub-delay, including during paused playback.
  const native = secondaryActive();
  const raw = native ? nativeSecondaryText() : translation;
  const formatted = parseInlineSubtitleFormatting(String(raw || "").replace(/\\n|\\N/g, "\n"));
  const distinct = getDistinctSecondarySubtitleText(formatted.text, subtitlesState.lastRenderedText);
  overlay.postMessage("ps:definitionSubtitle", {
    replaceLine: native || !!getSecondaryTargetLang(), html: distinct ? formattedSubtitleToHtml(formatted) : ""
  });
}

export { refreshDefinitionSubtitle };
