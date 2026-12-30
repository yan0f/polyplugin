import { mpv } from "../player/api.js";
import { safeGetNumber } from "../player/properties.js";
import { subtitlesState } from "./state.js";

const BASE_MIN_SUB_DISPLAY_MS = 800;
const PER_CHAR_MS = 30;
const MAX_MIN_SUB_DISPLAY_MS = 3500;
const FILE_TIMELINE_SUBTITLE_POLL_MS = 8;
const FILE_TIMELINE_SENTENCE_PAUSE_LEAD_MS = 120;
const LIVE_SUBTITLE_POLL_MS = 100;

function contentAwareMinDisplay(text) {
  const len = (text || "").length;
  return Math.min(BASE_MIN_SUB_DISPLAY_MS + len * PER_CHAR_MS, MAX_MIN_SUB_DISPLAY_MS);
}

function hasTimedSubtitleEntry(entry) {
  return !!entry && Number.isFinite(entry.startMs) && Number.isFinite(entry.endMs);
}

function hasExactSubtitleTimeline() {
  return Array.isArray(subtitlesState.subtitleEntries) && subtitlesState.subtitleEntries.length > 0 && subtitlesState.subtitleEntries.some((entry) => hasTimedSubtitleEntry(entry));
}

function clearSubtitleEntriesState() {
  subtitlesState.subtitleEntries = null;
  subtitlesState.sourceSubtitleEntries = null;
  subtitlesState.subtitleEntriesSourceKey = "";
  subtitlesState.sourceSubtitleEntriesSourceKey = "";
  subtitlesState.lastActiveSubtitleIndex = -1;
  subtitlesState.lastSourceSubtitleIndex = -1;
  subtitlesState.lastPausedSentenceIndex = -1;
  subtitlesState.sentenceLivePendingAccept = false;
  subtitlesState.lastSourceOverlayText = "";
}

function getSubtitlePollIntervalMs() {
  return hasExactSubtitleTimeline() ? FILE_TIMELINE_SUBTITLE_POLL_MS : LIVE_SUBTITLE_POLL_MS;
}

function subtitleTimeMs(timePos, delayProperty = "sub-delay") {
  if (!Number.isFinite(timePos)) return null;
  const delay = safeGetNumber(delayProperty);
  return Math.round((timePos - (Number.isFinite(delay) ? delay : 0)) * 1e3);
}

function getLiveSubtitleText() {
  if (typeof mpv.getString !== "function") return "";
  return mpv.getString("sub-text") || "";
}

function findEntryAtTime(entries, tMs, lastIndex) {
  if (!entries || !entries.length || !Number.isFinite(tMs)) return { entry: null, index: -1 };
  const previous = entries[lastIndex];
  const next = entries[lastIndex + 1];
  if (hasTimedSubtitleEntry(previous) && tMs >= previous.startMs && tMs < previous.endMs &&
      (!hasTimedSubtitleEntry(next) || tMs < next.startMs)) {
    return { entry: previous, index: lastIndex };
  }
  // Upper bound gives the next cue in a gap and the latest start in an overlap.
  let low = 0;
  let high = entries.length;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    const entry = entries[mid];
    if (hasTimedSubtitleEntry(entry) && entry.startMs <= tMs) low = mid + 1;
    else high = mid;
  }
  for (let i = low - 1; i >= 0; i--) {
    if (entries[i].maxEndMs <= tMs) break;
    if (tMs < entries[i].endMs) return { entry: entries[i], index: i };
  }
  return { entry: null, index: hasTimedSubtitleEntry(entries[low]) ? low : -1 };
}

export {
  FILE_TIMELINE_SENTENCE_PAUSE_LEAD_MS,
  clearSubtitleEntriesState,
  contentAwareMinDisplay,
  findEntryAtTime,
  getLiveSubtitleText,
  getSubtitlePollIntervalMs,
  hasExactSubtitleTimeline,
  hasTimedSubtitleEntry,
  subtitleTimeMs,
};
