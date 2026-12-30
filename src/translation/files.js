import { console, core, file, mpv } from "../player/api.js";
import { writeSubtitleDebugSnapshot } from "../player/diagnostics.js";
import { getEffectiveTargetLang, options } from "../player/options.js";
import { primaryVisible } from "../player/properties.js";
import { primeSubtitleEntriesForSelectedTrack, tryUseNativeTargetSubtitles } from "../player/selection.js";
import { selectionState } from "../player/selection-state.js";
import {
  findSubtitleTrackByExternalPath,
  getSelectedSubTrack,
  getSelectedSubtitleSourceKey,
  getSubtitleFilePath,
  getVideoPath,
  invalidateTrackListCache,
  setPrimarySubtitleTrack,
} from "../player/tracks.js";
import { syncNativeSubtitleVisibility } from "../player/visibility.js";
import { extractEmbeddedSubToSrtForTrack, extractSrt, isConvertibleSubtitlePath } from "../subtitles/extraction.js";
import { normalizeSubtitleComparisonText } from "../subtitles/formatting.js";
import { restartSubtitlePoller } from "../subtitles/poller.js";
import { buildSrt, parseSrt } from "../subtitles/srt.js";
import { subtitlesState } from "../subtitles/state.js";
import { hasExactSubtitleTimeline, hasTimedSubtitleEntry } from "../subtitles/timeline.js";
import { restoreLineBreaks, translateBatch } from "./batch.js";
import {
  buildPreparedSubtitleCachePath,
  hashString,
  preparedTranslationIsUntranslated,
  preparedTranslationLooksCorrupt,
} from "./cache.js";
import { describeTranslationError } from "./google.js";
import { translationState } from "./state.js";

function getExactTimelineFullFileTranslationRequestKey() {
  if (!options.polyscriptEnabled || translationState.usingFullFileTranslation || subtitlesState.usingNativeTargetSubs) return "";
  if (!subtitlesState.subtitleEntriesSourceKey) return "";
  if (!hasExactSubtitleTimeline()) return "";
  return JSON.stringify([
    subtitlesState.subtitleEntriesSourceKey,
    getEffectiveTargetLang(),
    "google",
    "full-file"
  ]);
}

function maybeStartExactTimelineFullFileTranslation(reason = "exact-timeline") {
  if (!primaryVisible() || !options.autoLoadSubtitlesEnabled) return false;
  const requestKey = getExactTimelineFullFileTranslationRequestKey();
  if (!requestKey) return false;
  if (translationState.translatingFile) return false;
  if (translationState.exactTimelineFullFileTranslationRequestKey === requestKey) return false;
  translationState.exactTimelineFullFileTranslationRequestKey = requestKey;
  console.log(`POLYSCRIPT: Starting full-file translation for exact timeline (${reason}).`);
  void translateCurrentSubtitleFile({ automatic: true });
  return true;
}

async function translatePreparedSubtitleEntries(entries, targetLanguage, isCurrent) {
  const texts = entries.map((entry) => String((entry?.content) || "").replace(/\n/g, " <|ps_line|> "));
  if (!texts.length) return [];
  return translateBatch(texts, targetLanguage, isCurrent);
}

function getPreparedSubtitleTranslationKey(sourcePath, targetLanguage, raw) {
  return JSON.stringify([
    hashString(raw),
    String(sourcePath || "").trim(),
    String(getVideoPath() || "").trim(),
    String(targetLanguage || "").trim(),
    "google",
  ]);
}

async function activatePreparedSubtitleTrack(outPath, entries, jobId) {
  let selectedTrack = findSubtitleTrackByExternalPath(outPath);
  if (!selectedTrack) {
    mpv.command("sub-add", [outPath, "select"]);
    await new Promise((resolve) => setTimeout(resolve, 300));
    if (jobId !== translationState.currentTranslateJobId || !options.polyscriptEnabled) return;
    selectedTrack = findSubtitleTrackByExternalPath(outPath);
    if (selectedTrack?.id !== getSelectedSubTrack()?.id) return;
  }
  if (!selectedTrack || typeof selectedTrack.id !== "number") {
    throw new Error("Prepared translated subtitle track was not added to mpv.");
  }
  setPrimarySubtitleTrack(selectedTrack.id);
  translationState.usingFullFileTranslation = true;
  subtitlesState.usingNativeTargetSubs = false;
  subtitlesState.subtitleEntries = entries;
  subtitlesState.subtitleEntriesSourceKey = JSON.stringify([selectedTrack.id, outPath, "", String(getVideoPath() || "").trim()]);
  translationState.exactTimelineFullFileTranslationRequestKey = "";
  restartSubtitlePoller();
  syncNativeSubtitleVisibility();
}

function activatePreparedSubtitleTimeline(entries, sourceKey) {
  translationState.usingFullFileTranslation = true;
  subtitlesState.usingNativeTargetSubs = false;
  subtitlesState.subtitleEntries = entries;
  subtitlesState.subtitleEntriesSourceKey = String(sourceKey || getSelectedSubtitleSourceKey() || "").trim();
  subtitlesState.sourceSubtitleEntries = entries.map((entry) => ({
    index: entry.index,
    time: entry.time,
    content: String(entry.sourceContent || "").trim(),
    startMs: entry.startMs,
    endMs: entry.endMs
  }));
  subtitlesState.sourceSubtitleEntriesSourceKey = `prepared:${subtitlesState.subtitleEntriesSourceKey}`;
  subtitlesState.lastSourceSubtitleIndex = -1;
  translationState.exactTimelineFullFileTranslationRequestKey = "";
  restartSubtitlePoller();
  syncNativeSubtitleVisibility();
}

async function translateCurrentSubtitleFile({ automatic = false } = {}) {
  console.log(`POLYSCRIPT: Translation requested (enabled=${options.polyscriptEnabled}, active=${translationState.translatingFile}).`);
  if (!options.polyscriptEnabled) return;
  invalidateTrackListCache();
  if (translationState.translatingFile) return;
  if (automatic && !primaryVisible()) return;
  if (tryUseNativeTargetSubtitles()) return;
  if (automatic && !options.autoLoadSubtitlesEnabled) {
    primeSubtitleEntriesForSelectedTrack("settings");
    return;
  }
  translationState.exactTimelineWindowGeneration++;
  translationState.exactTimelineWindowActive = false;
  const jobId = ++translationState.currentTranslateJobId;
  const sourceSelectionKey = getSelectedSubtitleSourceKey();
  if (!sourceSelectionKey) return;
  if (!subtitlesState.subtitleEntriesSourceKey) subtitlesState.subtitleEntriesSourceKey = sourceSelectionKey;
  const isCurrent = () => jobId === translationState.currentTranslateJobId && options.polyscriptEnabled &&
    sourceSelectionKey === getSelectedSubtitleSourceKey();
  translationState.translatingFile = true;
  let path;
  try {
    path = getSubtitleFilePath();
    if (path && !path.toLowerCase().endsWith(".srt")) {
      path = isConvertibleSubtitlePath(path) ? await extractSrt(path) : null;
    } else if (!path) {
      path = await extractEmbeddedSubToSrtForTrack(getSelectedSubTrack());
    }
    if (!path || !isCurrent()) return;
    writeSubtitleDebugSnapshot("translate-start", { path });
    core.osd("POLYSCRIPT: Translating subtitles...", 3e3);
    const raw = file.read(path);
    if (!raw) throw new Error("Could not read subtitle file.");
    const entries = parseSrt(raw);

    const usePreparedOverlayTimeline = entries.some((entry) => hasTimedSubtitleEntry(entry));
    const effectiveTarget = getEffectiveTargetLang();
    const cachePath = buildPreparedSubtitleCachePath(getPreparedSubtitleTranslationKey(sourceSelectionKey, effectiveTarget, raw));
    if (file.exists(cachePath)) {
      const cachedRaw = file.read(cachePath);
      writeSubtitleDebugSnapshot("translate-cache-hit", { cachePath });
      if (cachedRaw && preparedTranslationLooksCorrupt(cachedRaw)) {
        console.log("POLYSCRIPT: Prepared translation contains our own markers; discarding it and translating again.");
        try {
          file.delete?.call(file, cachePath);
        } catch (_) {
        }
      } else if (cachedRaw) {
        const cachedEntries = parseSrt(cachedRaw).map((entry, index) => {
          var _a6;
          return {
            ...entry,
            sourceContent: String((entries[index]?.content) || "")
          };
        });
        if (!isCurrent()) return;
        if (preparedTranslationIsUntranslated(cachedEntries, entries)) {
          console.log(
            "POLYSCRIPT: Prepared translation is the source text; discarding it and translating again."
          );
          writeSubtitleDebugSnapshot("translate-cache-untranslated", { cachePath });
          try {
            file.delete?.call(file, cachePath);
          } catch (_) {
          }
        } else if (usePreparedOverlayTimeline) {
          activatePreparedSubtitleTimeline(cachedEntries, sourceSelectionKey);
          core.osd("POLYSCRIPT: Loaded prepared translated timeline.", 2500);
          return;
        } else {
          await activatePreparedSubtitleTrack(cachePath, cachedEntries, jobId);
          core.osd("POLYSCRIPT: Loaded prepared translated subtitles.", 2500);
          return;
        }
      }
    }
    const translations = await translatePreparedSubtitleEntries(entries, effectiveTarget, isCurrent);
    if (!isCurrent()) return;
    translations.forEach((t, i) => {
      entries[i].sourceContent = entries[i].content;
      const restored = restoreLineBreaks(t).trim();
      entries[i].content = restored || entries[i].content;
    });
    const untranslated = preparedTranslationIsUntranslated(
      entries.map((entry) => ({ content: entry.content })),
      entries.map((entry) => ({ content: entry.sourceContent }))
    );
    if (untranslated) {
      console.log(
        `POLYSCRIPT-WARN: Translation into ${effectiveTarget} came back as the source text; not caching it.`
      );
      writeSubtitleDebugSnapshot("translate-result-untranslated", { target: effectiveTarget });
      core.osd(`POLYSCRIPT: ${effectiveTarget} translation failed \u2014 showing the original.`, 4e3);
    }
    const translatedSrt = buildSrt(entries);
    const outPath = cachePath;
    if (!untranslated) file.write(outPath, translatedSrt);
    const prevTrack = getSelectedSubTrack();
    const prevId = prevTrack && typeof prevTrack.id === "number" ? prevTrack.id : null;
    if (prevId != null) {
      selectionState.lastNativeSubId = prevId;
      selectionState.lastSourceSubId = prevId;
    }
    if (usePreparedOverlayTimeline) {
      activatePreparedSubtitleTimeline(entries, sourceSelectionKey);
      core.osd("POLYSCRIPT: Translated timeline ready.", 3e3);
    } else if (!untranslated) {
      await activatePreparedSubtitleTrack(outPath, entries, jobId);
      core.osd("POLYSCRIPT: Translated subtitles loaded.", 3e3);
    }
    writeSubtitleDebugSnapshot("translate-complete", {
      path,
      target: effectiveTarget,
      translatedLines: entries.filter(
        (entry) => normalizeSubtitleComparisonText(entry.content) !== normalizeSubtitleComparisonText(entry.sourceContent)
      ).length
    });
  } catch (e) {
    if (!isCurrent()) return;
    translationState.exactTimelineFullFileTranslationRequestKey = "";
    const error = describeTranslationError(e);
    console.log(`POLYSCRIPT-ERROR: Subtitle translation failed: ${error}`);
    writeSubtitleDebugSnapshot("translate-failed", { path, error });
    core.osd(
      /temporarily rate-limited/.test(error) ? "POLYSCRIPT: Google is temporarily rate-limited; showing original subtitles." : "POLYSCRIPT: Subtitle translation failed.",
      3e3
    );
  } finally {
    if (jobId === translationState.currentTranslateJobId) translationState.translatingFile = false;
  }
}

export { maybeStartExactTimelineFullFileTranslation, translateCurrentSubtitleFile };
