import { ensureOverlayLoaded, updateDefinitionSubtitle } from "../overlay/interaction.js";
import { clearSubtitleOverlay, renderSecondaryOnly, renderSubtitleOverlay } from "../overlay/render.js";
import { interactionState, overlayState } from "../overlay/state.js";
import { console, core, mpv } from "../player/api.js";
import { getSecondaryTargetLang, options } from "../player/options.js";
import { primaryVisible } from "../player/properties.js";
import { maybeAutoSelectSourceSubtitleTrack, primeSubtitleEntriesForSelectedTrack } from "../player/selection.js";
import { clearSentenceAutoResume, handleSentencePause } from "../player/sentence.js";
import { getSelectedSubtitleSourceKey } from "../player/tracks.js";
import { syncNativeSubtitleVisibility } from "../player/visibility.js";
import { restartSubtitlePoller } from "./poller.js";
import { composeSubtitleScene, resetCueTracking } from "./scene.js";
import { ensureSentenceEntries } from "./sources.js";
import { subtitlesState } from "./state.js";
import {
  FILE_TIMELINE_SENTENCE_PAUSE_LEAD_MS,
  clearSubtitleEntriesState,
  contentAwareMinDisplay,
  findEntryAtTime,
  getLiveSubtitleText,
  hasExactSubtitleTimeline,
  subtitleTimeMs,
} from "./timeline.js";
import { cancelSubtitleTranslation } from "../translation/cache.js";
import { maybeStartExactTimelineFullFileTranslation } from "../translation/files.js";
import { prefetchExactTimelineTranslations, prefetchFirstLines, prefetchUpcomingTranslations } from "../translation/lines.js";
import { translateLine } from "../translation/queue.js";
import { ensureSecondarySubtitleTranslation, getSecondarySubtitleState } from "../translation/secondary.js";
import { lineTranslationCache, translationState } from "../translation/state.js";

function pollForSubtitleChanges() {
  try {
    if (typeof mpv.getString !== "function" || !options.polyscriptEnabled) {
      return;
    }
    if (!primaryVisible()) {
      if (subtitlesState.lastSubtitleText || subtitlesState.sentenceResumeTimer) {
        clearSentenceAutoResume();
        resetCueTracking();
        subtitlesState.lastSubtitleText = "";
      }
      renderSecondaryOnly();
      return;
    }
    const currentSourceKey = getSelectedSubtitleSourceKey();
    if (!currentSourceKey) {
      if (subtitlesState.subtitleEntriesSourceKey || subtitlesState.subtitleEntries || subtitlesState.lastSubtitleText || translationState.translatingFile) {
        cancelSubtitleTranslation();
        clearSentenceAutoResume();
        clearSubtitleEntriesState();
        translationState.usingFullFileTranslation = subtitlesState.usingNativeTargetSubs = false;
        subtitlesState.lastSubtitleText = "";
        resetCueTracking();
        if (overlayState.overlayLoaded) clearSubtitleOverlay();
      }
      renderSecondaryOnly();
      maybeAutoSelectSourceSubtitleTrack("poll");
      return;
    }
    if (!subtitlesState.subtitleEntriesSourceKey && !subtitlesState.subtitleEntries && !subtitlesState.usingNativeTargetSubs && !translationState.usingFullFileTranslation) {
      primeSubtitleEntriesForSelectedTrack("track-selected");
    }
    if (!subtitlesState.subtitleEntriesSourceKey) subtitlesState.subtitleEntriesSourceKey = currentSourceKey;
    if (subtitlesState.subtitleEntriesSourceKey !== currentSourceKey) {
      cancelSubtitleTranslation();
      clearSentenceAutoResume();
      translationState.usingFullFileTranslation = subtitlesState.usingNativeTargetSubs = false;
      subtitlesState.lastSubtitleText = "";
      resetCueTracking();
      if (overlayState.overlayLoaded) clearSubtitleOverlay();
      primeSubtitleEntriesForSelectedTrack("track-change");
      return;
    }
    const exactTimelineMode = hasExactSubtitleTimeline();
    const rawCurrentText = exactTimelineMode ? "" : getLiveSubtitleText();
    // A gap separates identical live cues even while the old line is held on screen.
    const liveActive = !!rawCurrentText.trim();
    const wasLiveActive = subtitlesState.liveCueActive;
    if (liveActive && !subtitlesState.liveCueActive) subtitlesState.liveCueSequence++;
    subtitlesState.liveCueActive = liveActive;
    const timePos = typeof mpv.getNumber === "function" ? mpv.getNumber("time-pos") : null;
    const isPaused = typeof mpv.getFlag === "function" ? mpv.getFlag("pause") : false;
    const tMs = subtitleTimeMs(timePos);
    const activeEntry = subtitlesState.subtitleEntries && tMs != null ? findEntryAtTime(subtitlesState.subtitleEntries, tMs, subtitlesState.lastActiveSubtitleIndex) : { entry: null, index: -1 };
    if (typeof (activeEntry?.index) === "number") {
      if (activeEntry.entry) {
        subtitlesState.lastActiveSubtitleIndex = activeEntry.index;
      } else if (activeEntry.index >= 0) {
        subtitlesState.lastActiveSubtitleIndex = Math.max(0, activeEntry.index - 1);
      }
    } else if (!(activeEntry?.entry)) {
      subtitlesState.lastActiveSubtitleIndex = -1;
    }
    if (exactTimelineMode && (activeEntry?.entry)) {
      prefetchExactTimelineTranslations(activeEntry, "poll");
    }
    const subtitleScene = composeSubtitleScene({
      activeEntry,
      rawCurrentText,
      timePos,
      exactTimelineMode
    });
    const currentText = subtitleScene.currentText;
    const sourceChanged = exactTimelineMode && options.showSourceSubtitles &&
      !getSecondaryTargetLang() && subtitleScene.sourceText !== subtitlesState.lastSourceOverlayText;
    subtitlesState.lastSourceOverlayText = subtitleScene.sourceText;
    // A queued dictionary refresh can still contain the previous secondary cue.
    if (sourceChanged && overlayState.pendingRenderCueToken === subtitleScene.cueToken) {
      overlayState.pendingRenderSourceText = subtitlesState.lastSourceOverlayText;
    }
    const cueToken = subtitleScene.cueToken;
    if (typeof timePos === "number") {
      if (subtitlesState.lastTimePos != null && timePos < subtitlesState.lastTimePos - 0.5) {
        subtitlesState.lastPausedSentenceIndex = -1;
      }
      subtitlesState.lastTimePos = timePos;
    }
    if (options.sentenceMode && (activeEntry?.entry) && tMs != null) {
      const { entry, index } = activeEntry;
      if (entry && entry.endMs != null) {
        const pauseLeadMs = exactTimelineMode ? FILE_TIMELINE_SENTENCE_PAUSE_LEAD_MS : 250;
        if (tMs >= entry.endMs - pauseLeadMs && !isPaused) {
          handleSentencePause(index);
        }
      }
    }
    if (options.sentenceMode && !exactTimelineMode && subtitlesState.lastSubtitleText &&
        (subtitlesState.sentenceLivePendingAccept || (wasLiveActive && currentText !== subtitlesState.lastSubtitleText))) {
      if (subtitlesState.sentenceLivePendingAccept && !isPaused) {
        subtitlesState.sentenceLivePendingAccept = false;
      } else if (!isPaused) {
        subtitlesState.sentenceLiveIndex += 1;
        subtitlesState.sentenceLivePendingAccept = true;
        handleSentencePause(subtitlesState.sentenceLiveIndex);
        return;
      } else {
        return;
      }
    }
    const now = Date.now();
    const trimmedText = currentText.trim();
    const hasRenderableCue = subtitleScene.hasRenderableCue;
    const elapsed = subtitlesState.subFirstShownAt ? now - subtitlesState.subFirstShownAt : Infinity;
    const needsMinHold = !!subtitlesState.subLastDisplayedSub && elapsed < contentAwareMinDisplay(subtitlesState.subLastDisplayedText);
    const useDisplaySmoothing = !exactTimelineMode;
    if (!exactTimelineMode && !translationState.usingFullFileTranslation && !subtitlesState.usingNativeTargetSubs && trimmedText) {
      translateLine(currentText);
      ensureSecondarySubtitleTranslation(currentText, cueToken);
      prefetchUpcomingTranslations(currentText);
    }
    if (hasRenderableCue) {
      const changed = cueToken !== subtitlesState.subLastDisplayedCueToken;
      if (changed) {
        subtitlesState.subFirstShownAt = now;
        subtitlesState.subLastDisplayedText = currentText;
        subtitlesState.subLastDisplayedCueToken = cueToken;
        subtitlesState.lastSubtitleText = currentText;
        subtitlesState.lastOriginalText = currentText;
        subtitlesState.lastOriginalCueToken = cueToken;
        subtitlesState.lastOriginalSourceText = subtitlesState.lastSourceOverlayText;
        subtitlesState.lastCueSecondarySourceText = subtitleScene.secondarySourceText || "";
        console.log(`POLYSCRIPT: New subtitle: ${currentText}`);
      }
      if (overlayState.overlayLoaded && (changed || sourceChanged || subtitlesState.lastRenderedCueToken !== cueToken)) {
        if (translationState.usingFullFileTranslation || subtitlesState.usingNativeTargetSubs || exactTimelineMode) {
          renderSubtitleOverlay(currentText, subtitlesState.lastSourceOverlayText);
          if (exactTimelineMode && !translationState.usingFullFileTranslation && !subtitlesState.usingNativeTargetSubs) {
            maybeStartExactTimelineFullFileTranslation("playback");
          }
        } else {
          const cached = lineTranslationCache.get(currentText);
          if (cached) {
            const secondary = getSecondarySubtitleState(currentText, cached);
            renderSubtitleOverlay(cached, secondary.text);
          } else {
            renderSecondaryOnly();
          }
        }
      }
    } else {
      if (useDisplaySmoothing && needsMinHold) {
        return;
      }
      subtitlesState.subLastDisplayedText = "";
      subtitlesState.subLastDisplayedCueToken = "";
      subtitlesState.lastCueSecondarySourceText = "";
      subtitlesState.subFirstShownAt = 0;
      subtitlesState.subLastDisplayedSub = null;
      if (subtitlesState.lastSubtitleText) {
        subtitlesState.lastSubtitleText = "";
        subtitlesState.lastOriginalText = "";
        subtitlesState.lastOriginalCueToken = "";
        subtitlesState.lastOriginalSourceText = "";
        clearSubtitleOverlay();
      }
      renderSecondaryOnly();
    }
  } catch (e) {
    console.log(`POLYSCRIPT-ERROR: Polling failed: ${e.message}`);
  }
}

function initializeSubtitleSystem() {
  core.osd("Polyscript is active.", 5e3);
  if (options.polyscriptEnabled) {
    ensureOverlayLoaded();
    syncNativeSubtitleVisibility();
    maybeAutoSelectSourceSubtitleTrack("initialize");
    ensureSentenceEntries().then((ok) => {
      if (ok) {
        maybeStartExactTimelineFullFileTranslation("initialize");
        prefetchFirstLines();
        restartSubtitlePoller();
      }
    }).catch(() => {
    });
  }
  restartSubtitlePoller();
}

function refreshSubtitleDisplay() {
  if (!options.polyscriptEnabled || !overlayState.overlayLoaded) return;
  if (interactionState.definitionOpen && primaryVisible()) {
    ensureSecondarySubtitleTranslation(subtitlesState.lastCueSecondarySourceText);
    updateDefinitionSubtitle();
    return;
  }
  subtitlesState.lastRenderedCueToken = "";
  overlayState.pendingRenderText = null;
  pollForSubtitleChanges();
}

export { initializeSubtitleSystem, pollForSubtitleChanges, refreshSubtitleDisplay };
