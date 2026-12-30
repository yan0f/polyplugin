import { translitCharCache } from "./state.js";

function normalizeReadingCasing(reading, baseText) {
  const value = String(reading || "");
  return value && /[\u3400-\u9FFF\uF900-\uFAFF\u{20000}-\u{2FA1F}]/u.test(String(baseText || "")) ? value.toLocaleLowerCase("en-US") : value;
}

function syntheticTokensFromFlatUnits(segText, flatReading) {
  const chars = Array.from(String(segText || ""));
  const hanRe = /[\u3400-\u9FFF\uF900-\uFAFF\u{20000}-\u{2FA1F}]/u;
  const hanCount = chars.filter((ch) => hanRe.test(ch)).length;
  if (!hanCount) return null;
  const syllables = String(flatReading || "").trim().split(/\s+/).filter(Boolean);
  if (syllables.length !== hanCount) return null;
  let i = 0;
  return chars.map((ch) => hanRe.test(ch) ? { t: ch, r: normalizeReadingCasing(syllables[i++], ch) } : { t: ch, r: "" });
}

function indexTranslitTokens(tokens) {
  const hanRe = /[\u3400-\u9FFF\uF900-\uFAFF\u{20000}-\u{2FA1F}]/u;
  for (const tok of tokens || []) {
    const t = String((tok?.t) || "");
    const r = String((tok?.r) || "").trim();
    if (!r || Array.from(t).length !== 1 || !hanRe.test(t)) continue;
    if (!translitCharCache.has(t)) translitCharCache.set(t, normalizeReadingCasing(r, t));
  }
}

function tokensFromCharCache(segText) {
  const hanRe = /[\u3400-\u9FFF\uF900-\uFAFF\u{20000}-\u{2FA1F}]/u;
  const chars = Array.from(String(segText || ""));
  if (!chars.length || !chars.some((ch) => hanRe.test(ch))) return null;
  if (!chars.every((ch) => !hanRe.test(ch) || translitCharCache.has(ch))) return null;
  return chars.map((ch) => hanRe.test(ch) ? { t: ch, r: translitCharCache.get(ch) } : { t: ch, r: "" });
}

export { indexTranslitTokens, normalizeReadingCasing, syntheticTokensFromFlatUnits, tokensFromCharCache };
