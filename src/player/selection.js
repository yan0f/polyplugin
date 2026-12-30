import { prefetchUpcomingTransliterations } from "../dictionary/readings.js";
import { console, core } from "./api.js";
import { sanitizeSubtitleTrackForDebug, writeSubtitleDebugSnapshot } from "./diagnostics.js";
import { getEffectiveTargetLang, options } from "./options.js";
import { selectionState } from "./selection-state.js";
import { pickBestSourceSubtitleTrack } from "./track-languages.js";
import {
  findNativeTargetTrack,
  getSelectedSubTrack,
  isAutoSourceSubtitleSelectionEnabled,
  isPrimarySubtitleTrackSelected,
  primaryTrackCandidates,
  setPrimarySubtitleTrack,
} from "./tracks.js";
import { syncNativeSubtitleVisibility } from "./visibility.js";
import { restartSubtitlePoller } from "../subtitles/poller.js";
import { ensureSentenceEntries, pickSecondarySourceTrack } from "../subtitles/sources.js";
import { subtitlesState } from "../subtitles/state.js";
import { clearSubtitleEntriesState } from "../subtitles/timeline.js";
import { translationState } from "../translation/state.js";

let onTrackReady;

function setTrackReadyHandler(handler) {
  onTrackReady = handler;
}

function primeSubtitleEntriesForSelectedTrack(reason = "selected-track", options = {}) {
  clearSubtitleEntriesState();
  void ensureSentenceEntries().then((ok) => {
    if (ok === null) return;
    if (!ok) {
      console.log(`POLYSCRIPT: No parsed subtitle entries available for ${reason}.`);
      syncNativeSubtitleVisibility();
      if (options.autoSourceTrackId != null) {
        handleAutoSourceTrackProbeFailure(options.autoSourceTrackId, reason);
      }
      return;
    }
    if (options.autoSourceTrackId != null) {
      confirmAutoSourceTrack(options.autoSourceTrackId);
    }
    onTrackReady(reason);
    restartSubtitlePoller();
    syncNativeSubtitleVisibility();
    prefetchUpcomingTransliterations();
  }).catch((error) => {
    console.log(`POLYSCRIPT-ERROR: Failed to prepare subtitle entries for ${reason}: ${String((error?.message) || error)}`);
    syncNativeSubtitleVisibility();
    if (options.autoSourceTrackId != null) {
      handleAutoSourceTrackProbeFailure(options.autoSourceTrackId, reason);
    }
  });
}

function tryUseNativeTargetSubtitles() {
  if (!options.useNativeSubsWhenAvailable || !options.polyscriptEnabled) {
    writeSubtitleDebugSnapshot("try-native-target-disabled", {
      useNativeSubsWhenAvailable: options.useNativeSubsWhenAvailable,
      polyscriptEnabled: options.polyscriptEnabled
    });
    return false;
  }
  const effectiveTarget = getEffectiveTargetLang();
  if (!effectiveTarget) {
    writeSubtitleDebugSnapshot("try-native-target-no-target");
    return false;
  }
  writeSubtitleDebugSnapshot("try-native-target-start", {
    effectiveTarget
  });
  let nativeTrack = null;
  try {
    nativeTrack = findNativeTargetTrack(effectiveTarget);
  } catch (error) {
    writeSubtitleDebugSnapshot("try-native-target-error", {
      effectiveTarget,
      error: String((error?.message) || error)
    });
    console.log(`POLYSCRIPT-WARN: Native target subtitle probe failed for ${effectiveTarget}: ${String((error?.message) || error)}`);
    return false;
  }
  writeSubtitleDebugSnapshot("try-native-target", {
    effectiveTarget,
    nativeCandidate: sanitizeSubtitleTrackForDebug(nativeTrack)
  });
  if (!nativeTrack || typeof nativeTrack.id !== "number") return false;
  const current = getSelectedSubTrack();
  if (current && current.id === nativeTrack.id && subtitlesState.usingNativeTargetSubs) return true;
  return requestPrimarySubtitleTrackSelection(
    nativeTrack,
    "native-target",
    () => {
      selectionState.lastNativeSubId = nativeTrack.id;
      translationState.usingFullFileTranslation = false;
      subtitlesState.usingNativeTargetSubs = true;
      selectionState.sourceTrackAutoSelectedForFile = true;
      const sourceCandidate = pickSecondarySourceTrack(nativeTrack.id);
      selectionState.lastSourceSubId = sourceCandidate?.id ?? null;
      primeSubtitleEntriesForSelectedTrack("native-target");
      const label = String(nativeTrack.title || nativeTrack.lang || nativeTrack.language || nativeTrack.id);
      core.osd(`POLYSCRIPT: Using native ${label} subtitles`, 2e3);
      console.log(`POLYSCRIPT: Switched to native target-language subtitle track id=${nativeTrack.id} lang=${label}`);
    },
    () => {
      console.log(`POLYSCRIPT-ERROR: Failed to verify native target subtitle selection id=${nativeTrack.id}`);
      scheduleAutoSelectSourceSubtitleRetry("native-target-verify-failed");
    }
  );
}

const AUTO_SOURCE_TRACK_MAX_ATTEMPTS = 36;
const AUTO_SOURCE_TRACK_RETRY_MS = 900;

function clearAutoSelectSourceSubtitleRetry() {
  if (selectionState.sourceTrackAutoSelectRetryTimer) {
    clearTimeout(selectionState.sourceTrackAutoSelectRetryTimer);
    selectionState.sourceTrackAutoSelectRetryTimer = null;
  }
}

function clearPrimarySubtitleSelectionVerification() {
  if (selectionState.primarySubtitleSelectionVerificationTimer) {
    clearTimeout(selectionState.primarySubtitleSelectionVerificationTimer);
    selectionState.primarySubtitleSelectionVerificationTimer = null;
  }
}

function clearAutoSourceProbeRetry() {
  if (selectionState.sourceTrackAutoProbeRetryTimer) {
    clearTimeout(selectionState.sourceTrackAutoProbeRetryTimer);
    selectionState.sourceTrackAutoProbeRetryTimer = null;
  }
}

function scheduleAutoSelectSourceSubtitleRetry(reason = "retry", delayMs = AUTO_SOURCE_TRACK_RETRY_MS) {
  if (selectionState.sourceTrackAutoSelectRetryTimer) return;
  if (selectionState.primarySubtitleSelectionVerificationTimer) return;
  if (!options.polyscriptEnabled || !isAutoSourceSubtitleSelectionEnabled()) return;
  if (getSelectedSubTrack()) return;
  if (selectionState.sourceTrackAutoSelectedForFile) return;
  if (selectionState.sourceTrackSelectionAttempts >= AUTO_SOURCE_TRACK_MAX_ATTEMPTS) return;
  selectionState.sourceTrackAutoSelectRetryTimer = setTimeout(() => {
    selectionState.sourceTrackAutoSelectRetryTimer = null;
    if (!getSelectedSubTrack()) {
      maybeAutoSelectSourceSubtitleTrack(reason);
    }
  }, delayMs);
}

function getAutoSelectableSourceTracks() {
  return primaryTrackCandidates().filter(track => !selectionState.sourceTrackAutoRejectedIds.has(track.id));
}

function confirmAutoSourceTrack(trackId) {
  if (typeof trackId === "number") {
    selectionState.lastNativeSubId = trackId;
    selectionState.lastSourceSubId = trackId;
  }
  selectionState.sourceTrackAutoProbePendingId = null;
  clearAutoSelectSourceSubtitleRetry();
  clearAutoSourceProbeRetry();
  selectionState.sourceTrackAutoSelectedForFile = true;
}

function handleAutoSourceTrackProbeFailure(trackId, reason = "auto-source") {
  if (typeof trackId === "number") {
    selectionState.sourceTrackAutoRejectedIds.add(trackId);
  }
  selectionState.sourceTrackAutoProbePendingId = null;
  clearSubtitleEntriesState();
  selectionState.sourceTrackAutoSelectedForFile = false;
  const remaining = getAutoSelectableSourceTracks();
  if (!remaining.length) {
    selectionState.sourceTrackAutoSelectedForFile = true;
    console.log(`POLYSCRIPT-WARN: No usable subtitle source track found after trying ${selectionState.sourceTrackAutoRejectedIds.size} tracks.`);
    core.osd("POLYSCRIPT: No usable subtitle track found", 2200);
    return;
  }
  setPrimarySubtitleTrack("no");
  selectionState.sourceTrackAutoProbeRetryTimer = setTimeout(() => {
    selectionState.sourceTrackAutoProbeRetryTimer = null;
    maybeAutoSelectSourceSubtitleTrack(`${reason}-next-track`);
  }, 250);
}

function requestPrimarySubtitleTrackSelection(track, reason, onConfirmed, onRejected) {
  if (!track || typeof track.id !== "number") return false;
  clearPrimarySubtitleSelectionVerification();
  try {
    writeSubtitleDebugSnapshot(`${reason}-set-before`, {
      candidate: sanitizeSubtitleTrackForDebug(track)
    });
    setPrimarySubtitleTrack(track.id);
    const immediateSelected = isPrimarySubtitleTrackSelected(track.id);
    writeSubtitleDebugSnapshot(`${reason}-set-immediate`, {
      candidate: sanitizeSubtitleTrackForDebug(track),
      immediateSelected
    });
    if (immediateSelected) {
      onConfirmed == null ? void 0 : onConfirmed(track, "immediate");
      return true;
    }
    selectionState.primarySubtitleSelectionVerificationTimer = setTimeout(() => {
      selectionState.primarySubtitleSelectionVerificationTimer = null;
      const confirmed = isPrimarySubtitleTrackSelected(track.id);
      writeSubtitleDebugSnapshot(`${reason}-set-verified`, {
        candidate: sanitizeSubtitleTrackForDebug(track),
        confirmed
      });
      if (confirmed) {
        onConfirmed == null ? void 0 : onConfirmed(track, "verified");
      } else {
        onRejected == null ? void 0 : onRejected(track);
      }
    }, 300);
    return true;
  } catch (error) {
    writeSubtitleDebugSnapshot(`${reason}-set-error`, {
      candidate: sanitizeSubtitleTrackForDebug(track),
      error: String((error?.message) || error)
    });
    onRejected == null ? void 0 : onRejected(track);
    return false;
  }
}

function maybeAutoSelectSourceSubtitleTrack(reason = "unknown") {
  try {
    return maybeAutoSelectSourceSubtitleTrackUnsafe(reason);
  } catch (error) {
    writeSubtitleDebugSnapshot(`auto-select-fatal:${reason}`, {
      error: String((error?.message) || error),
      stack: String((error?.stack) || "")
    });
    console.log(`POLYSCRIPT-ERROR: Auto-select subtitle track crashed: ${String((error?.message) || error)}`);
    scheduleAutoSelectSourceSubtitleRetry(`${reason}-fatal`);
    return false;
  }
}

function maybeAutoSelectSourceSubtitleTrackUnsafe(reason = "unknown") {
  if (!options.polyscriptEnabled) {
    writeSubtitleDebugSnapshot(`auto-select-disabled:${reason}`, { polyscriptEnabled: options.polyscriptEnabled });
    return false;
  }
  if (!isAutoSourceSubtitleSelectionEnabled()) {
    writeSubtitleDebugSnapshot(`auto-select-disabled:${reason}`, { autoPickSourceSubtitlesEnabled: options.autoPickSourceSubtitlesEnabled });
    return false;
  }
  writeSubtitleDebugSnapshot(`auto-select-start:${reason}`);
  try {
    if (tryUseNativeTargetSubtitles()) return true;
  } catch (error) {
    writeSubtitleDebugSnapshot(`auto-select-native-error:${reason}`, {
      error: String((error?.message) || error)
    });
    console.log(`POLYSCRIPT-WARN: Native subtitle probing failed; falling back to source auto-select: ${String((error?.message) || error)}`);
  }
  writeSubtitleDebugSnapshot(`auto-select-after-native:${reason}`);
  const selected = getSelectedSubTrack();
  if (selected && typeof selected.id === "number") {
    if (selectionState.sourceTrackAutoProbePendingId === selected.id) {
      writeSubtitleDebugSnapshot(`auto-select-probe-pending:${reason}`, {
        selected: sanitizeSubtitleTrackForDebug(selected)
      });
      return false;
    }
    const preferredTrack = pickBestSourceSubtitleTrack(getAutoSelectableSourceTracks(), void 0, { honorSelected: false });
    if (preferredTrack && preferredTrack.id !== selected.id) {
      console.log(`POLYSCRIPT: Switching source subtitle from track ${selected.id} to preferred track ${preferredTrack.id}.`);
    } else {
      writeSubtitleDebugSnapshot(`auto-select-existing:${reason}`, {
        selected: sanitizeSubtitleTrackForDebug(selected)
      });
      clearAutoSelectSourceSubtitleRetry();
      selectionState.lastNativeSubId = selected.id;
      selectionState.lastSourceSubId = selected.id;
      selectionState.sourceTrackAutoSelectedForFile = true;
      if (!(Array.isArray(subtitlesState.subtitleEntries) && subtitlesState.subtitleEntries.length)) {
        primeSubtitleEntriesForSelectedTrack("auto-source-existing", { autoSourceTrackId: selected.id });
      }
      return false;
    }
  }
  if (selectionState.sourceTrackAutoSelectedForFile) {
    writeSubtitleDebugSnapshot(`auto-select-already-done:${reason}`);
    return false;
  }
  if (selectionState.sourceTrackSelectionAttempts >= AUTO_SOURCE_TRACK_MAX_ATTEMPTS) {
    writeSubtitleDebugSnapshot(`auto-select-max-attempts:${reason}`);
    return false;
  }
  const now = Date.now();
  writeSubtitleDebugSnapshot(`auto-select-before-attempt:${reason}`, {
    lastSourceTrackSelectionAttemptAt: selectionState.lastSourceTrackSelectionAttemptAt,
    sinceLastAttemptMs: now - selectionState.lastSourceTrackSelectionAttemptAt
  });
  if (now - selectionState.lastSourceTrackSelectionAttemptAt < AUTO_SOURCE_TRACK_RETRY_MS) {
    writeSubtitleDebugSnapshot(`auto-select-cooldown:${reason}`, {
      lastSourceTrackSelectionAttemptAt: selectionState.lastSourceTrackSelectionAttemptAt,
      sinceLastAttemptMs: now - selectionState.lastSourceTrackSelectionAttemptAt
    });
    scheduleAutoSelectSourceSubtitleRetry(`${reason}-cooldown`);
    return false;
  }
  selectionState.lastSourceTrackSelectionAttemptAt = now;
  selectionState.sourceTrackSelectionAttempts += 1;
  const tracks = getAutoSelectableSourceTracks();
  if (!tracks.length) {
    writeSubtitleDebugSnapshot(`auto-select-no-tracks:${reason}`);
    if (selectionState.sourceTrackAutoRejectedIds.size > 0) {
      selectionState.sourceTrackAutoSelectedForFile = true;
      core.osd("POLYSCRIPT: No usable subtitle track found", 2200);
    } else {
      scheduleAutoSelectSourceSubtitleRetry(`${reason}-tracks-pending`);
    }
    return false;
  }
  const candidate = pickBestSourceSubtitleTrack(tracks, void 0, { honorSelected: false });
  if (!candidate || typeof candidate.id !== "number") {
    writeSubtitleDebugSnapshot(`auto-select-no-candidate:${reason}`, {
      filteredTracks: tracks.map(sanitizeSubtitleTrackForDebug)
    });
    scheduleAutoSelectSourceSubtitleRetry(`${reason}-no-candidate`);
    return false;
  }
  try {
    writeSubtitleDebugSnapshot(`auto-select-candidate:${reason}`, {
      candidate: sanitizeSubtitleTrackForDebug(candidate),
      filteredTracks: tracks.map(sanitizeSubtitleTrackForDebug)
    });
    return requestPrimarySubtitleTrackSelection(
      candidate,
      `auto-select:${reason}`,
      (confirmedTrack, confirmationMode) => {
        clearAutoSelectSourceSubtitleRetry();
        selectionState.lastNativeSubId = confirmedTrack.id;
        selectionState.lastSourceSubId = confirmedTrack.id;
        selectionState.sourceTrackAutoProbePendingId = confirmedTrack.id;
        const label = String(confirmedTrack.title || confirmedTrack.lang || confirmedTrack.language || confirmedTrack.id);
        core.osd(`POLYSCRIPT: Trying subtitles (${label})`, 1200);
        console.log(`POLYSCRIPT: Trying source subtitle track id=${confirmedTrack.id} reason=${reason} mode=${confirmationMode}`);
        writeSubtitleDebugSnapshot(`auto-select-applied:${reason}`, {
          candidate: sanitizeSubtitleTrackForDebug(confirmedTrack),
          confirmationMode
        });
        primeSubtitleEntriesForSelectedTrack("auto-source", { autoSourceTrackId: confirmedTrack.id });
      },
      (rejectedTrack) => {
        console.log(`POLYSCRIPT-WARN: Auto-select subtitle track did not stick id=${rejectedTrack.id} reason=${reason}`);
        writeSubtitleDebugSnapshot(`auto-select-rejected:${reason}`, {
          candidate: sanitizeSubtitleTrackForDebug(rejectedTrack)
        });
        scheduleAutoSelectSourceSubtitleRetry(`${reason}-verify-failed`);
      }
    );
  } catch (e) {
    console.log(`POLYSCRIPT-ERROR: Auto-select subtitle track failed: ${e.message}`);
    scheduleAutoSelectSourceSubtitleRetry(`${reason}-set-failed`);
    return false;
  }
}

function resetTrackSelection() {
  selectionState.sourceTrackAutoSelectedForFile = false;
  selectionState.sourceTrackSelectionAttempts = 0;
  selectionState.lastSourceTrackSelectionAttemptAt = 0;
  selectionState.sourceTrackAutoRejectedIds = new Set();
  selectionState.sourceTrackAutoProbePendingId = null;
  clearAutoSelectSourceSubtitleRetry();
  clearPrimarySubtitleSelectionVerification();
  clearAutoSourceProbeRetry();
  selectionState.lastNativeSubId = null;
  selectionState.lastSourceSubId = null;
}

export {
  resetTrackSelection,
  maybeAutoSelectSourceSubtitleTrack,
  primeSubtitleEntriesForSelectedTrack,
  setTrackReadyHandler,
  tryUseNativeTargetSubtitles,
};
