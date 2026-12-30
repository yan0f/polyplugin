const overlayState = {
  overlayLoaded: false,
  iinaWindowLoaded: false,
  showTransliteration: true,
  lastAnimatedCueToken: "",
  pendingRenderText: null,
  pendingRenderSourceText: "",
  pendingRenderCueToken: "",
  renderScheduled: false,
  lastClickedWord: "",
  lastOverlayInteractionAt: 0
};

const nativeScales = new Map();

const interactionState = {
  definitionOpen: false,
  deferredDefinitionRender: null
};

const schedulerState = {
  pumpTranslitSaveDueAt: 0,
  pumpRenderDueAt: 0,
  pumpDictRefreshDueAt: 0
};

export { interactionState, nativeScales, overlayState, schedulerState };
