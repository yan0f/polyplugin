const translationState = {
  translatingFile: false,
  lineTranslationActive: 0,
  lineTranslationGeneration: 0,
  exactTimelineWindowGeneration: 0,
  exactTimelineWindowAnchorIndex: -1,
  exactTimelineWindowActive: false,
  exactTimelineFullFileTranslationRequestKey: "",
  usingFullFileTranslation: false,
  showedLineTranslateOsd: false,
  currentTranslateJobId: 0
};

const lineTranslationCache = new Map();
const lineTranslationPending = new Set();
const lineTranslationQueue = [];
const lineTranslationQueued = new Set();

const secondaryTranslationCache = new Map();
const secondaryTranslationPending = new Set();

const EXACT_TIMELINE_WINDOW_LOOKAHEAD = 40;

export {
  EXACT_TIMELINE_WINDOW_LOOKAHEAD,
  lineTranslationCache,
  lineTranslationPending,
  lineTranslationQueue,
  lineTranslationQueued,
  secondaryTranslationCache,
  secondaryTranslationPending,
  translationState,
};
