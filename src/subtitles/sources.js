import { file } from "../player/api.js";
import { getSecondaryTargetLang, options } from "../player/options.js";
import { safeGetString, secondaryActive } from "../player/properties.js";
import { selectionState } from "../player/selection-state.js";
import { pickBestSourceSubtitleTrack } from "../player/track-languages.js";
import {
  getEmbeddedSubTrackIndexForTrack,
  getSelectedSubTrack,
  getSelectedSubtitleSourceKey,
  getSubtitleFilePath,
  getSubtitleFilePathForTrack,
  getSubtitleTrackById,
  getVideoPath,
  primaryTrackCandidates,
} from "../player/tracks.js";
import { extractEmbeddedSubToSrtForTrack, extractSrt, isConvertibleSubtitlePath } from "./extraction.js";
import { requestSubtitlePoll } from "./poller.js";
import { parseSrt } from "./srt.js";
import { subtitlesState } from "./state.js";
import { clearSubtitleEntriesState, hasExactSubtitleTimeline } from "./timeline.js";
import { translationState } from "../translation/state.js";

function pickSecondarySourceTrack(excludedTrackId = null) {
  const tracks = primaryTrackCandidates().filter((track) => track.id !== excludedTrackId);
  const candidate = pickBestSourceSubtitleTrack(tracks, void 0, { honorSelected: false });
  return candidate && typeof candidate.id === "number" ? candidate : null;
}

function syncSourceSubtitleTrack() {
  // IINA owns secondary-sid. Its decoder must stay selected for secondary-sub-text.
  if (secondaryActive() || !hasExactSubtitleTimeline() || !options.showSourceSubtitles || getSecondaryTargetLang()) {
    subtitlesState.sourceSubtitleEntries = null;
    subtitlesState.sourceSubtitleEntriesSourceKey = "";
    subtitlesState.lastSourceSubtitleIndex = -1;
    subtitlesState.lastSourceOverlayText = "";
    return;
  }
  void ensureSourceSubtitleEntries().then(ok => {
    if (ok && subtitlesState.lastRenderedText) requestSubtitlePoll();
  }).catch(() => {});
}

async function ensureSentenceEntries() {
  const currentSourceKey = getSelectedSubtitleSourceKey();
  const media = subtitlesState.mediaGeneration;
  if (!currentSourceKey) return false;
  if (subtitlesState.subtitleEntries && subtitlesState.subtitleEntries.length && subtitlesState.subtitleEntriesSourceKey === currentSourceKey) {
    subtitlesState.sentenceLivePendingAccept = false;
    return true;
  }
  clearSubtitleEntriesState();
  subtitlesState.subtitleEntriesSourceKey = currentSourceKey;
  let path = getSubtitleFilePath();
  if (path && !path.toLowerCase().endsWith(".srt")) {
    path = isConvertibleSubtitlePath(path) ? await extractSrt(path) : null;
  }
  if (!path) {
    path = await extractEmbeddedSubToSrtForTrack(getSelectedSubTrack());
  }
  if (!options.polyscriptEnabled || media !== subtitlesState.mediaGeneration || currentSourceKey !== getSelectedSubtitleSourceKey()) return null;
  if (!path) return false;
  try {
    const raw = file.read(path);
    if (!raw) return false;
    subtitlesState.subtitleEntries = parseSrt(raw);
    subtitlesState.subtitleEntriesSourceKey = currentSourceKey || path;
    subtitlesState.sentenceLivePendingAccept = false;
    return !!subtitlesState.subtitleEntries.length;
  } catch {
    clearSubtitleEntriesState();
    return false;
  }
}

async function ensureSourceSubtitleEntries() {
  if (!options.showSourceSubtitles && !getSecondaryTargetLang() || !hasExactSubtitleTimeline()) {
    subtitlesState.sourceSubtitleEntries = null;
    subtitlesState.sourceSubtitleEntriesSourceKey = "";
    subtitlesState.lastSourceSubtitleIndex = -1;
    subtitlesState.lastSourceOverlayText = "";
    return false;
  }
  if (translationState.usingFullFileTranslation && Array.isArray(subtitlesState.subtitleEntries) && subtitlesState.subtitleEntries.length) {
    const sourceKey2 = `translated:${subtitlesState.subtitleEntriesSourceKey}`;
    if (subtitlesState.sourceSubtitleEntriesSourceKey === sourceKey2 && (subtitlesState.sourceSubtitleEntries?.length)) {
      return true;
    }
    subtitlesState.sourceSubtitleEntries = subtitlesState.subtitleEntries.map((entry) => ({
      index: entry.index,
      time: entry.time,
      content: String(entry.sourceContent || "").trim(),
      startMs: entry.startMs,
      endMs: entry.endMs, maxEndMs: entry.maxEndMs
    }));
    subtitlesState.sourceSubtitleEntriesSourceKey = sourceKey2;
    subtitlesState.lastSourceSubtitleIndex = -1;
    return subtitlesState.sourceSubtitleEntries.length > 0;
  }
  if (!subtitlesState.usingNativeTargetSubs) {
    subtitlesState.sourceSubtitleEntries = null;
    subtitlesState.sourceSubtitleEntriesSourceKey = "";
    subtitlesState.lastSourceSubtitleIndex = -1;
    subtitlesState.lastSourceOverlayText = "";
    return false;
  }
  const selectedTrack = getSelectedSubTrack();
  const selectedId = selectedTrack && typeof selectedTrack.id === "number" ? selectedTrack.id : null;
  const secondaryId = Number(safeGetString("secondary-sid"));
  const sourceTrack = selectionState.lastSourceSubId != null && selectionState.lastSourceSubId !== selectedId && selectionState.lastSourceSubId !== secondaryId ? getSubtitleTrackById(selectionState.lastSourceSubId) : pickSecondarySourceTrack(selectedId);
  if (!sourceTrack || typeof sourceTrack.id !== "number") {
    subtitlesState.sourceSubtitleEntries = null;
    subtitlesState.sourceSubtitleEntriesSourceKey = "";
    subtitlesState.lastSourceSubtitleIndex = -1;
    subtitlesState.lastSourceOverlayText = "";
    return false;
  }
  selectionState.lastSourceSubId = sourceTrack.id;
  const sourceKey = JSON.stringify([sourceTrack.id, getSubtitleFilePathForTrack(sourceTrack) || "", getEmbeddedSubTrackIndexForTrack(sourceTrack) ?? "", String(getVideoPath() || "").trim()]);
  if (subtitlesState.sourceSubtitleEntriesSourceKey === sourceKey && (subtitlesState.sourceSubtitleEntries?.length)) {
    return true;
  }
  const media = subtitlesState.mediaGeneration;
  let path = getSubtitleFilePathForTrack(sourceTrack);
  if (path && !path.toLowerCase().endsWith(".srt")) {
    path = isConvertibleSubtitlePath(path) ? await extractSrt(path) : null;
  }
  if (!path) {
    path = await extractEmbeddedSubToSrtForTrack(sourceTrack);
  }
  if (secondaryActive() || media !== subtitlesState.mediaGeneration || !options.polyscriptEnabled || selectedId !== getSelectedSubTrack()?.id || selectionState.lastSourceSubId !== sourceTrack.id) return false;
  if (!path) {
    subtitlesState.sourceSubtitleEntries = null;
    subtitlesState.sourceSubtitleEntriesSourceKey = "";
    subtitlesState.lastSourceSubtitleIndex = -1;
    subtitlesState.lastSourceOverlayText = "";
    return false;
  }
  try {
    const raw = file.read(path);
    if (!raw) return false;
    subtitlesState.sourceSubtitleEntries = parseSrt(raw);
    subtitlesState.sourceSubtitleEntriesSourceKey = sourceKey;
    subtitlesState.lastSourceSubtitleIndex = -1;
    return !!subtitlesState.sourceSubtitleEntries.length;
  } catch {
    subtitlesState.sourceSubtitleEntries = null;
    subtitlesState.sourceSubtitleEntriesSourceKey = "";
    subtitlesState.lastSourceSubtitleIndex = -1;
    subtitlesState.lastSourceOverlayText = "";
    return false;
  }
}

export { ensureSentenceEntries, pickSecondarySourceTrack, syncSourceSubtitleTrack };
