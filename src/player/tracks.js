import { core, mpv } from "./api.js";
import { options } from "./options.js";
import { safeGetString } from "./properties.js";
import { getLanguageSearchTokens, langMatchesTarget } from "./track-languages.js";

let cachedTrackList = null;
let cachedTrackListAt = 0;
const TRACK_LIST_CACHE_MS = 1500;

function invalidateTrackListCache() {
  cachedTrackList = null;
  cachedTrackListAt = 0;
}

function readTrackList() {
  const now = Date.now();
  if (cachedTrackList && now - cachedTrackListAt < TRACK_LIST_CACHE_MS) return cachedTrackList;
  try {
    const tracks = typeof mpv.getNative === "function" ? mpv.getNative("track-list") : null;
    if (Array.isArray(tracks)) {
      cachedTrackList = tracks;
      cachedTrackListAt = now;
      return tracks;
    }
  } catch (_) {
  }
  return cachedTrackList || [];
}

function getSelectedSubTrack() {
  try {
    const tracks = readTrackList();
    if (Array.isArray(tracks)) {
      const sid = typeof (mpv?.getString) === "function" ? String(mpv.getString("sid") || "") : "";
      if (sid === "no") return null;
      const sidNumber = Number(sid);
      if (sidNumber > 0) {
        return tracks.find((t) => t.type === "sub" && Number(t.id) === sidNumber) || null;
      }
      const secondaryId = Number(safeGetString("secondary-sid"));
      return tracks.find(t => t.type === "sub" && t.selected && Number(t.id) !== secondaryId) || null;
    }
  } catch {
  }
  return null;
}

function getSubtitleTrackById(id) {
  try {
    const tracks = readTrackList();
    if (!Array.isArray(tracks)) return null;
    return tracks.find((t) => t && t.type === "sub" && Number(t.id) === Number(id)) || null;
  } catch {
    return null;
  }
}

function isPrimarySubtitleTrackSelected(id) {
  const desiredId = Number(id);
  if (!Number.isFinite(desiredId)) return false;
  try {
    const coreSubtitleId = core?.subtitle?.id;
    if (Number(coreSubtitleId) === desiredId) return true;
  } catch {
  }
  const selected = getSelectedSubTrack();
  if (selected && Number(selected.id) === desiredId) return true;
  try {
    const sid = typeof mpv.getString === "function" ? mpv.getString("sid") : "";
    return String(sid) === String(desiredId);
  } catch {
    return false;
  }
}

function setPrimarySubtitleTrack(id) {
  const desiredId = id == null || id === "no" ? null : Number(id);
  try {
    if ((core?.subtitle) && Number.isFinite(desiredId)) {
      core.subtitle.id = desiredId;
    }
  } catch {
  }
  try {
    if (Number.isFinite(desiredId)) {
      mpv.command("set", ["sid", String(desiredId)]);
    } else {
      mpv.command("set", ["sid", "no"]);
    }
  } catch {
  }
  try {
    if (Number.isFinite(desiredId)) {
      mpv.set("sid", desiredId);
    } else {
      mpv.set("sid", "no");
    }
  } catch {
  }
}

function findSubtitleTrackByExternalPath(path) {
  const target = String(path || "").trim();
  if (!target) return null;
  try {
    const tracks = readTrackList();
    if (!Array.isArray(tracks)) return null;
    return tracks.find((track) => {
      if (!track || track.type !== "sub") return false;
      const externalPath = String(track["external-filename"] || track["external_filename"] || "").trim();
      return externalPath === target;
    }) || null;
  } catch {
    return null;
  }
}

function isAutoSourceSubtitleSelectionEnabled() {
  return options.autoPickSourceSubtitlesEnabled;
}

function listSubtitleTracks() {
  try {
    const tracks = readTrackList();
    if (!Array.isArray(tracks)) return [];
    return tracks.filter((t) => t && t.type === "sub" && typeof t.id === "number").filter((t) => {
      const title = String(t.title || "").toLowerCase();
      const forced = !!t.forced;
      if (forced) return false;
      if (title.includes("forced")) return false;
      return true;
    });
  } catch {
    return [];
  }
}

function primaryTrackCandidates() {
  const secondary = Number(safeGetString("secondary-sid"));
  return listSubtitleTracks().filter(track => track.id !== secondary);
}

function findNativeTargetTrack(target) {
  const tracks = primaryTrackCandidates();
  const targetTokens = getLanguageSearchTokens(target);
  for (const track of tracks) {
    const lang = track.lang || track.language || "";
    if (langMatchesTarget(lang, target)) {
      return track;
    }
    const title = String(track.title || "").toLowerCase().trim();
    if (!title) continue;
    const standaloneLabel = title.replace(/^[\[\(\{\s]+|[\]\)\}\s]+$/g, "").trim();
    if ([...targetTokens].some((token) => token && standaloneLabel === token)) {
      return track;
    }
  }
  return null;
}

function getSubtitleFilePath() {
  try {
    const track = getSelectedSubTrack();
    if (!track) return null;
    return track["external-filename"] || track["external_filename"] || null;
  } catch {
    return null;
  }
}

function getSubtitleFilePathForTrack(track) {
  try {
    if (!track) return null;
    return track["external-filename"] || track["external_filename"] || null;
  } catch {
    return null;
  }
}

function getEmbeddedSubTrackIndexForTrack(track) {
  try {
    if (!track || track.external) return null;
    const tracks = readTrackList();
    if (Array.isArray(tracks)) {
      const embeddedSubs = tracks.filter((t) => t && t.type === "sub" && !t.external).sort((a, b) => Number(a.id) - Number(b.id));
      const position = embeddedSubs.findIndex((t) => Number(t.id) === Number(track.id));
      if (position >= 0) return position;
    }
    const id = Number(track.id);
    return Number.isFinite(id) && id >= 1 ? id - 1 : null;
  } catch {
    return null;
  }
}

function getVideoPath() {
  try {
    const path = mpv.getString("path");
    if (!path || path.startsWith("http://") || path.startsWith("https://")) return null;
    return path;
  } catch {
    return null;
  }
}

function getSelectedSubtitleSourceKey() {
  try {
    const track = getSelectedSubTrack();
    if (!track) return "";
    const externalPath = String(track["external-filename"] || track["external_filename"] || "").trim();
    const ffIndex = track["ff-index"] ?? track["ff_index"] ?? "";
    const trackId = typeof track.id === "number" ? track.id : "";
    const videoPath = String(getVideoPath() || "").trim();
    return JSON.stringify([trackId, externalPath, ffIndex, videoPath]);
  } catch {
    return "";
  }
}

export {
  findNativeTargetTrack,
  findSubtitleTrackByExternalPath,
  getEmbeddedSubTrackIndexForTrack,
  getSelectedSubTrack,
  getSelectedSubtitleSourceKey,
  getSubtitleFilePath,
  getSubtitleFilePathForTrack,
  getSubtitleTrackById,
  getVideoPath,
  invalidateTrackListCache,
  isAutoSourceSubtitleSelectionEnabled,
  isPrimarySubtitleTrackSelected,
  primaryTrackCandidates,
  setPrimarySubtitleTrack,
};
