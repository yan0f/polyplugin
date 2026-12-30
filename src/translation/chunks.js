const GOOGLE_TRANSLATE_SEPARATOR = "\n\u27EA\xA7\xA7\xA7PS99991\xA7\xA7\xA7\u27EB\n";
const GOOGLE_TRANSLATE_URL_CAP = 1800;

function sanitizeTranslatedText(text) {
  return String(text || "").replace(/<\s*[|!/iIlL]?\s*polyscript-[^>\n]{0,120}>?/gi, " ").replace(/\|\s*polyscript-[^\s<>{}[\]]+/gi, " ").replace(/[⟪《【\[]?\s*(?:§\s*)*P\s*S\s*9\s*9\s*9\s*9\s*1\s*(?:§\s*)*[⟫》】\]]?/gi, " ").replace(/\s{2,}/g, " ").trim();
}

function whitespaceTolerantMarker(marker) {
  const pattern = String(marker || "").trim().split("").map((character) => character.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("\\s*");
  return pattern ? new RegExp(pattern, "g") : null;
}

function splitBulkTranslationByMarkers(combinedTranslation, separator, expectedCount) {
  const source = String(combinedTranslation || "");
  if (!source) return [];
  const exactSplit = source.split(separator).map((part) => sanitizeTranslatedText(part));
  if (exactSplit.length === expectedCount) return exactSplit;
  const spaced = whitespaceTolerantMarker(separator);
  const markerNormalized = source.replace(spaced || /$^/g, separator).replace(/<\s*[|!/iIlL]?\s*polyscript-[^>\n]{0,120}>?/gi, separator).replace(/\|\s*polyscript-[^\s<>{}[\]]+/gi, separator);
  const markerSplit = markerNormalized.split(separator).map((part) => sanitizeTranslatedText(part)).filter((part) => part.length > 0);
  if (markerSplit.length === expectedCount) return markerSplit;
  return exactSplit;
}

function chunkTextsForGoogle(texts, urlCap = GOOGLE_TRANSLATE_URL_CAP) {
  const list = Array.isArray(texts) ? texts : [];
  const chunks = [];
  let current = [];
  let currentLen = 0;
  for (const text of list) {
    const encodedLength = encodeURIComponent(String(text || "")).length;
    if (current.length && currentLen + encodedLength + GOOGLE_TRANSLATE_SEPARATOR.length > urlCap) {
      chunks.push({ texts: current, combined: current.join(GOOGLE_TRANSLATE_SEPARATOR) });
      current = [];
      currentLen = 0;
    }
    current.push(text);
    currentLen += encodedLength + GOOGLE_TRANSLATE_SEPARATOR.length;
  }
  if (current.length) {
    chunks.push({ texts: current, combined: current.join(GOOGLE_TRANSLATE_SEPARATOR) });
  }
  return chunks;
}

export { GOOGLE_TRANSLATE_SEPARATOR, chunkTextsForGoogle, splitBulkTranslationByMarkers };
