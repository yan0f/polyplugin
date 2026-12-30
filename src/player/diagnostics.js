import { console, file } from "./api.js";
import { getEffectiveTargetLang, options } from "./options.js";
import { subtitlesState } from "../subtitles/state.js";
import { translationState } from "../translation/state.js";

const SUBTITLE_DEBUG_PREFIX = "/tmp/psdebug_";
const SUBTITLE_DEBUG_MAX_LINES = 240;
const SUBTITLE_DEBUG_ENABLED = false;
const subtitleDebugLines = [];
let subtitleDebugSequence = 0;

function sanitizeSubtitleTrackForDebug(track) {
  if (!track || typeof track !== "object") return null;
  return {
    id: track.id,
    type: track.type,
    selected: !!track.selected,
    default: !!track.default,
    forced: !!track.forced,
    title: String(track.title || ""),
    lang: String(track.lang || track.language || ""),
    external: !!(track["external-filename"] || track["external_filename"]),
    codec: String(track.codec || ""),
    dependent: !!track.dependent,
    image: !!track.image
  };
}

function writeSubtitleDebugSnapshot(reason, extra = {}) {
  if (!SUBTITLE_DEBUG_ENABLED) return;
  try {
    const snapshot = {
      at: (new Date()).toISOString(),
      reason: String(reason || ""),
      // What the reader asked for.
      targetLang: getEffectiveTargetLang(),
      // How the plugin decided to answer, which is where the bugs live.
      usingNativeTargetSubs: subtitlesState.usingNativeTargetSubs,
      usingFullFileTranslation: translationState.usingFullFileTranslation,
      translatingFile: translationState.translatingFile,
      polyscriptEnabled: options.polyscriptEnabled,
      useNativeSubsWhenAvailable: options.useNativeSubsWhenAvailable,
      entries: Array.isArray(subtitlesState.subtitleEntries) ? subtitlesState.subtitleEntries.length : 0,
      ...extra
    };
    const line = JSON.stringify(snapshot);
    subtitleDebugLines.push(line);
    while (subtitleDebugLines.length > SUBTITLE_DEBUG_MAX_LINES) {
      subtitleDebugLines.shift();
    }
    subtitleDebugSequence += 1;
    file.write(`${SUBTITLE_DEBUG_PREFIX}${String(subtitleDebugSequence).padStart(4, "0")}.json`, `${line}
`);
  } catch (error) {
    console.log(`POLYSCRIPT-WARN: Subtitle debug snapshot failed: ${String((error?.message) || error)}`);
  }
}

export { sanitizeSubtitleTrackForDebug, writeSubtitleDebugSnapshot };
