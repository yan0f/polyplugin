import { buildLookupLinksHtml, hasExpandedLookupDetails, truncateLookupCopy } from "../dictionary/lookup.js";
import { dictCache } from "../dictionary/state.js";
import { normalizeReadingCasing } from "../dictionary/tokens.js";
import { escapeHtml } from "../subtitles/formatting.js";

// Keep the entire button as the hit target for IINA, including the SVG paths.
const speakerButton = `<button type="button" class="ps-speaker" data-clickable
  title="Listen to pronunciation" aria-label="Listen to pronunciation"
  onclick="event.stopPropagation(); const word = this.closest('.ps-word-container').querySelector('.ps-word'); window.iina.postMessage('ps:pronounce',{text:word.getAttribute('data-word')});">
  <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
    <path d="M3 9h4l6-5v16l-6-5H3z"/>
    <path d="M16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
  </svg></button>`;

function buildWordRubyHtml(word, tokens) {
  const list = Array.isArray(tokens) ? tokens : [];
  const concat = list.map((t) => String((t?.t) || "")).join("");
  if (!concat || concat.replace(/\s+/g, "") !== String(word).replace(/\s+/g, "")) return "";
  let html = "";
  for (const tok of list) {
    const bare = String((tok?.t) || "");
    if (!bare) continue;
    const readingRaw = String((tok?.r) || "").trim();
    const reading = normalizeReadingCasing(readingRaw, bare);
    html += reading ? `<ruby>${escapeHtml(bare)}<rt>${escapeHtml(reading)}</rt></ruby>` : escapeHtml(bare);
  }
  const end = html.lastIndexOf("</rt>");
  return end < 0 ? html : html.slice(0, end) + speakerButton + html.slice(end);
}

function buildTooltipHtml(wordKey, displayWord) {
  const info = dictCache.get(wordKey);
  if (!info) return "";
  const parts = [];
  const headerWord = String(displayWord || wordKey || "").trim();
  if (headerWord) {
    parts.push(`<div class="ps-dict-word">${escapeHtml(headerWord)}</div>`);
  }
  if (info.translit) {
    parts.push(`<div class="ps-dict-translit">${escapeHtml(normalizeReadingCasing(info.translit, displayWord))}${speakerButton}</div>`);
  }
  if (info.translation) {
    parts.push(`<div class="ps-dict-translation">${escapeHtml(info.translation)}</div>`);
  }
  if (info.dictionary && info.dictionary.length) {
    const section = [];
    info.dictionary.slice(0, 1).forEach((pos) => {
      section.push(`<div class="ps-dict-pos">${escapeHtml(pos.pos)}</div>`);
      pos.definitions.slice(0, 1).forEach((def) => {
        section.push(`<div class="ps-dict-def">- ${escapeHtml(truncateLookupCopy(def.def, 220))}</div>`);
      });
    });
    if (section.length) {
      parts.push(`<div class="ps-dict-section">${section.join("")}</div>`);
    }
  }
  if (hasExpandedLookupDetails(info)) {
    const expandedSection = [];
    if (Array.isArray(info.dictionary) && info.dictionary.length) {
      const dictionaryRows = [];
      info.dictionary.forEach((pos) => {
        dictionaryRows.push(`<div class="ps-dict-pos">${escapeHtml(pos.pos)}</div>`);
        pos.definitions.forEach((def) => {
          dictionaryRows.push(`<div class="ps-dict-def">- ${escapeHtml(def.def)}</div>`);
          if (def.example) {
            dictionaryRows.push(`<div class="ps-dict-example">e.g. "${escapeHtml(def.example)}"</div>`);
          }
        });
      });
      if (dictionaryRows.length) {
        expandedSection.push(`<div class="ps-dict-section">${dictionaryRows.join("")}</div>`);
      }
    }
    if (expandedSection.length) {
      parts.push(`<div class="ps-dict-details-body">${expandedSection.join("")}</div>`);
    }
  }
  parts.push(buildLookupLinksHtml(displayWord || wordKey, info));
  return parts.join("");
}

export { buildTooltipHtml, buildWordRubyHtml, speakerButton };
