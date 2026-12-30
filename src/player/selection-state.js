const selectionState = {
  lastNativeSubId: null,
  sourceTrackAutoSelectedForFile: false,
  sourceTrackSelectionAttempts: 0,
  lastSourceTrackSelectionAttemptAt: 0,
  sourceTrackAutoSelectRetryTimer: null,
  primarySubtitleSelectionVerificationTimer: null,
  sourceTrackAutoProbeRetryTimer: null,
  sourceTrackAutoRejectedIds: new Set(),
  sourceTrackAutoProbePendingId: null,
  lastSourceSubId: null
};

export { selectionState };
