function stripUnrenderedSubtitleTags(value) {
  return String(value || "").replace(/<\/?font\b[^>]*>/gi, "").replace(/[ \t]{2,}/g, " ");
}

function stripAssOverrideTags(value) {
  return String(value || "").replace(/\{\\[^}]*\}/g, "").replace(/\{an\d\}/gi, "").replace(/[ \t]{2,}/g, " ");
}
const PS_STYLE_ITALIC = 1;
const PS_STYLE_BOLD = 2;
const PS_STYLE_UNDERLINE = 4;
const PS_STYLE_BITS = [PS_STYLE_ITALIC, PS_STYLE_BOLD, PS_STYLE_UNDERLINE];

function subtitleStyleBitFor(name) {
  const key = String(name || "").toLowerCase();
  if (key === "i" || key === "em") return PS_STYLE_ITALIC;
  if (key === "b" || key === "strong") return PS_STYLE_BOLD;
  if (key === "u") return PS_STYLE_UNDERLINE;
  return 0;
}
const PS_SUBTITLE_TAG_RE = /\{\\([ibu])([01])\}|<\s*(\/?)\s*(i|b|u|em|strong|font)\b[^>]*>|<\s*br\s*\/?\s*>|\{\\[^}]*\}|\{an\d\}/gi;

function parseInlineSubtitleFormatting(value) {
  const raw = String(value || "");
  let text = "";
  const masks = [];
  let mask = 0;
  const depth = new Map(PS_STYLE_BITS.map((bit) => [bit, 0]));
  const applyDepth = () => {
    mask = 0;
    for (const bit of PS_STYLE_BITS) {
      if (depth.get(bit) > 0) mask |= bit;
    }
  };
  const push = (chunk) => {
    for (let i = 0; i < chunk.length; i += 1) {
      text += chunk[i];
      masks.push(mask);
    }
  };
  let cursor = 0;
  let match;
  PS_SUBTITLE_TAG_RE.lastIndex = 0;
  while (match = PS_SUBTITLE_TAG_RE.exec(raw)) {
    push(raw.slice(cursor, match.index));
    cursor = match.index + match[0].length;
    if (match[1]) {
      const bit = subtitleStyleBitFor(match[1]);
      if (bit) {
        depth.set(bit, match[2] === "1" ? depth.get(bit) + 1 : 0);
        applyDepth();
      }
      continue;
    }
    if (match[4]) {
      const bit = subtitleStyleBitFor(match[4]);
      if (!bit) continue;
      depth.set(bit, match[3] ? Math.max(0, depth.get(bit) - 1) : depth.get(bit) + 1);
      applyDepth();
      continue;
    }
    if (/^<\s*br/i.test(match[0])) {
      push("\n");
      continue;
    }
  }
  push(raw.slice(cursor));
  for (let i = text.length - 1; i > 0; i -= 1) {
    if (/[ \t]/.test(text[i]) && /[ \t]/.test(text[i - 1])) {
      text = text.slice(0, i) + text.slice(i + 1);
      masks.splice(i, 1);
    }
  }
  return { text, masks };
}

function stripSubtitleFormatting(value) {
  return parseInlineSubtitleFormatting(value).text;
}

function splitFormattedSubtitleLines(formatted) {
  const text = String((formatted?.text) || "");
  const masks = Array.isArray(formatted?.masks) ? formatted.masks : [];
  const lines = [];
  let start = 0;
  for (let i = 0; i <= text.length; i += 1) {
    if (i === text.length || text[i] === "\n") {
      lines.push({ text: text.slice(start, i), masks: masks.slice(start, i) });
      start = i + 1;
    }
  }
  return lines;
}

function wrapSubtitleStyleMask(html, mask) {
  let out = String(html || "");
  if (mask & PS_STYLE_UNDERLINE) out = `<u>${out}</u>`;
  if (mask & PS_STYLE_BOLD) out = `<b>${out}</b>`;
  if (mask & PS_STYLE_ITALIC) out = `<i>${out}</i>`;
  return out;
}

function formattedSubtitleToHtml(formatted) {
  const text = String((formatted?.text) || "");
  const masks = Array.isArray(formatted?.masks) ? formatted.masks : [];
  let html = "";
  let runStart = 0;
  const maskAt = (index) => Number(masks[index]) || 0;
  for (let i = 1; i <= text.length; i += 1) {
    if (i === text.length || maskAt(i) !== maskAt(runStart)) {
      html += wrapSubtitleStyleMask(escapeHtml(text.slice(runStart, i)), maskAt(runStart));
      runStart = i;
    }
  }
  return html;
}

function subtitleStyleMaskForRange(masks, start, end) {
  for (let i = start; i < end && i < masks.length; i += 1) {
    const mask = Number(masks[i]) || 0;
    if (mask) return mask;
  }
  return 0;
}

function escapeHtml(text) {
  return String(text != null ? text : "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\"/g, "&quot;").replace(/'/g, "&#039;");
}

function normalizeSubtitleComparisonText(text) {
  return String(text || "").replace(/\\n|\\N/g, "\n").replace(/\s+/g, " ").trim().toLowerCase();
}

function getDistinctSecondarySubtitleText(sourceText, targetText) {
  const source = String(sourceText || "").trim();
  if (!source) return "";
  return normalizeSubtitleComparisonText(source) !== normalizeSubtitleComparisonText(targetText) ? source : "";
}

export {
  escapeHtml,
  formattedSubtitleToHtml,
  getDistinctSecondarySubtitleText,
  normalizeSubtitleComparisonText,
  parseInlineSubtitleFormatting,
  splitFormattedSubtitleLines,
  stripAssOverrideTags,
  stripSubtitleFormatting,
  stripUnrenderedSubtitleTags,
  subtitleStyleMaskForRange,
  wrapSubtitleStyleMask,
};
