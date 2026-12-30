import { core, http } from "../player/api.js";

const GOOGLE_TRANSLATE_CLIENT = "dict-chrome-ex";

let googleTranslationCooldownUntil = 0;
const GOOGLE_TRANSLATION_COOLDOWN_MS = 2 * 60 * 1e3;

function isSafeHttpRequestUrl(raw) {
  const value = String(raw || "").trim();
  if (!value || /\s/.test(value)) return false;
  return /^(https?):\/\/[^\/\s?#]+(?:[\/?#]|$)/i.test(value);
}

function safeHttpGet(url, options) {
  const normalized = String(url || "").trim();
  if (!http || !isSafeHttpRequestUrl(normalized)) {
    throw new Error(`Invalid HTTP GET URL: ${normalized}`);
  }
  return http.get(normalized, options);
}

function parseJsonPayload(raw) {
  if (!raw) return null;
  if (typeof raw === "object") return raw;
  try {
    return JSON.parse(String(raw));
  } catch {
    return null;
  }
}

function describeTranslationError(error) {
  if (!error) return "unknown error";
  if (typeof error === "string") return error;
  const fields = ["message", "localizedDescription", "description", "code", "statusCode", "status"];
  const details = fields.map((field) => {
    return `${field}=${String(error[field] ?? "").trim()}`;
  }).filter((field) => !field.endsWith("="));
  if (details.length) return details.join(", ");
  try {
    const encoded = JSON.stringify(error);
    if (encoded && encoded !== "{}") return encoded;
  } catch (_) {
  }
  return String(error);
}

async function translateTextGoogle(text, target, source = "auto", isCurrent = () => true) {
  const remainingCooldown = googleTranslationCooldownUntil - Date.now();
  if (remainingCooldown > 0) {
    throw new Error(`Google Translate is temporarily rate-limited; retry in ${Math.ceil(remainingCooldown / 1e3)}s`);
  }
  const url = `https://translate.googleapis.com/translate_a/single?client=${GOOGLE_TRANSLATE_CLIENT}&sl=${encodeURIComponent(source || "auto")}&tl=${encodeURIComponent(target)}&dt=t&q=${encodeURIComponent(text)}`;
  let lastError = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    if (!isCurrent()) return "";
    try {
      const resp = await safeHttpGet(url);
      const status = Number(resp?.statusCode);
      if (Number.isFinite(status) && status >= 400) {
        throw new Error(`Google Translate returned HTTP ${status}`);
      }
      const data = typeof (resp?.data) === "string" ? parseJsonPayload(resp.data) : (resp?.data) || parseJsonPayload(resp?.text);
      let translation = "";
      if (Array.isArray(data == null ? void 0 : data[0])) {
        data[0].forEach((seg) => {
          if (seg == null ? void 0 : seg[0]) translation += seg[0];
        });
      }
      if (translation.trim()) return translation;
      throw new Error("Google Translate returned no translated text");
    } catch (error) {
      lastError = error;
      if (/\b429\b/.test(describeTranslationError(error))) break;
      if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 350 * (attempt + 1)));
    }
  }
  if (/\b429\b/.test(describeTranslationError(lastError))) {
    googleTranslationCooldownUntil = Date.now() + GOOGLE_TRANSLATION_COOLDOWN_MS;
    notifyTranslationFallback("POLYSCRIPT: Google is temporarily rate-limited; showing original subtitles.");
  }
  throw lastError;
}

const shownTranslationFallbacks = new Set();

function notifyTranslationFallback(message) {
  if (shownTranslationFallbacks.has(message)) return;
  shownTranslationFallbacks.add(message);
  core.osd(message, 2500);
}

async function translateText(text, target, isCurrent) {
  return translateTextGoogle(text, target, "auto", isCurrent);
}

export { GOOGLE_TRANSLATE_CLIENT, describeTranslationError, safeHttpGet, translateText, translateTextGoogle };
