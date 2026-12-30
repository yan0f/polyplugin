const dictionaryState = {
  translitPrefetchRunning: false,
  wordInfoActive: 0
};

const translitCache = new Map();
const translitPending = new Set();
const translitTokenUpgradeAttempted = new Set();
const translitCharCache = new Map();

const dictCache = new Map();
const dictPending = new Set();
const wordInfoQueue = [];

const WORD_INFO_CONCURRENCY = 1;
const DICT_PREFETCH_LIMIT = 4;

const DICT_LANG = "en";

export {
  DICT_LANG,
  DICT_PREFETCH_LIMIT,
  WORD_INFO_CONCURRENCY,
  dictCache,
  dictPending,
  dictionaryState,
  translitCache,
  translitCharCache,
  translitPending,
  translitTokenUpgradeAttempted,
  wordInfoQueue,
};
