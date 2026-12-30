import { cleanWord } from "./segmentation.js";
import { core, file, http, utils } from "../player/api.js";
import { getEffectiveTargetLang, options } from "../player/options.js";

let pronunciationRequest = 0;
let pronunciationPlayback = Promise.resolve();

async function pronounceReading(word) {
  const text = getSpeakableText(word);
  const language = getEffectiveTargetLang();
  if (!text || !options.polyscriptEnabled) return;
  const id = ++pronunciationRequest;
  const current = () => id === pronunciationRequest && options.polyscriptEnabled &&
    language === getEffectiveTargetLang();
  const path = `@tmp/reading-${Date.now()}-${Math.random().toString(36).slice(2)}.mp3`;
  const url = "https://translate.googleapis.com/translate_tts?ie=UTF-8&client=gtx&tl=" +
    encodeURIComponent(language) + "&q=" + encodeURIComponent(text);
  try {
    await http.download(url, path, {});
    pronunciationPlayback = pronunciationPlayback.catch(() => {}).then(async () => {
      if (!current()) return;
      const result = await utils.exec("/usr/bin/afplay", [utils.resolvePath(path)]);
      if (result.status !== 0) throw Error("Audio playback failed");
    });
    await pronunciationPlayback;
  } catch {
    if (current()) core.osd("Pronunciation unavailable", 1800);
  } finally {
    if (file.exists(path)) file.delete(path);
  }
}

function getSpeakableText(text) {
  const raw = String(text || "");
  try {
    const trimmed = raw.replace(/^[\s\p{P}]+|[\s\p{P}]+$/gu, "").trim();
    return trimmed || raw.trim();
  } catch {
    return cleanWord(raw) || raw.trim();
  }
}

export { pronounceReading };
