import subtitleLanguages from "./settings/languages.js";

function trim(value) {
  return String(value == null ? "" : value).trim();
}

function getLangLabel(code) {
  const raw = trim(code);
  if (!raw) return "";
  if (Object.prototype.hasOwnProperty.call(subtitleLanguages, raw)) return subtitleLanguages[raw];
  const lower = raw.toLowerCase();
  const entry = Object.entries(subtitleLanguages).find(([c]) => c.toLowerCase() === lower);
  return entry ? entry[1] : raw;
}

function resolveLanguageInput(input) {
  const raw = trim(input);
  if (!raw) return null;
  const lower = raw.toLowerCase();
  if (Object.prototype.hasOwnProperty.call(subtitleLanguages, raw)) return raw;
  const exact = Object.entries(subtitleLanguages).find(
    ([code, name]) => code.toLowerCase() === lower || String(name).toLowerCase() === lower
  );
  if (exact) return exact[0];
  const partial = Object.entries(subtitleLanguages).find(
    ([, name]) => String(name).toLowerCase().includes(lower)
  );
  return partial ? partial[0] : null;
}

const GOOGLE_TRANSLATE_LANGS = subtitleLanguages;

export { GOOGLE_TRANSLATE_LANGS, getLangLabel, resolveLanguageInput };
