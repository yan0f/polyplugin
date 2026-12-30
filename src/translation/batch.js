import { options } from "../player/options.js";
import { GOOGLE_TRANSLATE_SEPARATOR, chunkTextsForGoogle, splitBulkTranslationByMarkers } from "./chunks.js";
import { translateText } from "./google.js";
import { translationState } from "./state.js";

const PS_LINE_PLACEHOLDER = "<|ps_line|>";
const PS_LINE_PLACEHOLDER_PATTERN = new RegExp(
  "\\s*" + PS_LINE_PLACEHOLDER.split("").map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("\\s*") + "\\s*",
  "gi"
);

function restoreLineBreaks(text) {
  return String(text || "").replace(PS_LINE_PLACEHOLDER_PATTERN, "\n");
}

async function translateBatch(texts, targetLanguage, isCurrent) {
  const generation = translationState.currentTranslateJobId;
  if (!isCurrent) isCurrent = () => generation === translationState.currentTranslateJobId && options.polyscriptEnabled;
  const chunks = chunkTextsForGoogle(texts);
  const results = [];
  for (const [index, chunk] of chunks.entries()) {
    if (!isCurrent()) break;
    const translated = await translateText(chunk.combined, targetLanguage, isCurrent);
    if (!isCurrent()) break;
    const lines = splitBulkTranslationByMarkers(translated, GOOGLE_TRANSLATE_SEPARATOR, chunk.texts.length);
    results.push(...chunk.texts.map((source, i) => lines[i] || source));
    if (index + 1 < chunks.length) await new Promise(resolve => setTimeout(resolve, 1100));
  }
  return results;
}

export { restoreLineBreaks, translateBatch };
