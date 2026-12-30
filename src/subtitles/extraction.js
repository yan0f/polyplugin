import { console, file, utils } from "../player/api.js";
import { getEmbeddedSubTrackIndexForTrack, getVideoPath } from "../player/tracks.js";

// Share an extraction only within this player and this opening of the video.
const extractedSubtitles = new Map();
const extractionSession = Date.now() + "_" + Math.random().toString(36).slice(2);
let extractionSequence = 0;
const FFMPEG_CANDIDATE_PATHS = [
  "/opt/homebrew/bin/ffmpeg",
  "/usr/local/bin/ffmpeg",
  "/usr/bin/ffmpeg"
];

function resolveFfmpegBinary() {
  for (const candidate of FFMPEG_CANDIDATE_PATHS) {
    try {
      if (file.exists(candidate)) return candidate;
    } catch (_) {
    }
  }
  try {
    if (utils && typeof utils.fileInPath === "function" && utils.fileInPath("ffmpeg")) return "ffmpeg";
  } catch (_) {
  }
  return null;
}
const CONVERTIBLE_SUBTITLE_EXTENSIONS = [".ass", ".ssa", ".vtt", ".sub", ".sbv", ".smi"];

function isConvertibleSubtitlePath(path) {
  const lower = String(path || "").toLowerCase();
  return CONVERTIBLE_SUBTITLE_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

async function extractSrt(source, streamIndex = null) {
  if (!source || typeof utils?.exec !== "function") return null;
  const binary = resolveFfmpegBinary();
  if (!binary) return null;
  const key = JSON.stringify([source, streamIndex]);
  if (extractedSubtitles.has(key)) return extractedSubtitles.get(key);
  const output = `/tmp/polyscript_${extractionSession}_${++extractionSequence}.srt`;
  const args = ["-n", "-i", source];
  if (streamIndex !== null) args.push("-map", `0:s:${streamIndex}`);
  const pending = Promise.resolve().then(async () => {
    try {
      const result = await utils.exec(binary, [...args, output], null, null, null);
      if (result?.status === 0 && file.exists(output)) return output;
    } catch (error) {
      console.log("POLYSCRIPT-WARN: Subtitle extraction failed: " + error);
    }
    if (extractedSubtitles.get(key) === pending) extractedSubtitles.delete(key);
    return null;
  });
  extractedSubtitles.set(key, pending);
  return pending;
}

function extractEmbeddedSubToSrtForTrack(track) {
  const index = getEmbeddedSubTrackIndexForTrack(track);
  return index == null ? null : extractSrt(getVideoPath(), index);
}

function clearExtractedSubtitles() {
  for (const pending of extractedSubtitles.values()) {
    pending.then(path => {
      if (path) file.delete?.(path);
    }).catch(() => {});
  }
  extractedSubtitles.clear();
}

export { extractEmbeddedSubToSrtForTrack, extractSrt, clearExtractedSubtitles, isConvertibleSubtitlePath };
