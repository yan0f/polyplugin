import { nativeScales, overlayState } from "../overlay/state.js";
import { mpv } from "./api.js";
import { options } from "./options.js";
import { safeGetBoolean, safeGetNumber, safeGetString, secondaryActive } from "./properties.js";
import { syncSourceSubtitleTrack } from "../subtitles/sources.js";

function nativeSecondaryText() {
  if (!secondaryActive() || (!options.alwaysShowSecondary && safeGetBoolean("pause") !== true)) return "";
  return safeGetString("secondary-sub-text") || "";
}

// Leave both IINA switches untouched. Older mpv uses one scale for both tracks.
function syncNativeScales() {
  const suppress = options.polyscriptEnabled && overlayState.overlayLoaded && options.hideNativeSubtitleRendering;
  for (const key of ["sub-scale", "secondary-sub-scale"]) {
    const current = safeGetNumber(key);
    if (current == null || !Number.isFinite(current)) continue;
    if (suppress && current > 0) {
      nativeScales.set(key, current);
      mpv.set(key, 0);
    } else if (!suppress && nativeScales.has(key)) {
      const previous = nativeScales.get(key);
      nativeScales.delete(key);
      if (current === 0) mpv.set(key, previous);
    }
  }
}

function syncNativeSubtitleVisibility() {
  syncNativeScales();
  if (options.polyscriptEnabled) syncSourceSubtitleTrack();
}

export { nativeSecondaryText, syncNativeScales, syncNativeSubtitleVisibility };
