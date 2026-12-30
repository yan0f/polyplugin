import { stripAssOverrideTags, stripUnrenderedSubtitleTags } from "./formatting.js";

function parseSrt(text) {
  const blocks = text.replace(/\r/g, "").split(/\n\n+/);
  const entries = [];
  for (const block of blocks) {
    const lines = block.split("\n").filter(Boolean);
    if (lines.length < 2) continue;
    const index = lines[0].trim();
    const time = lines[1].trim();
    const timeMatch = time.match(
      /(\d{2}):(\d{2}):(\d{2}),(\d{3})\s*-->\s*(\d{2}):(\d{2}):(\d{2}),(\d{3})/
    );
    let startMs = null;
    let endMs = null;
    if (timeMatch) {
      const toMs = (h, m, s, ms) => (Number(h) * 3600 + Number(m) * 60 + Number(s)) * 1e3 + Number(ms);
      startMs = toMs(timeMatch[1], timeMatch[2], timeMatch[3], timeMatch[4]);
      endMs = toMs(timeMatch[5], timeMatch[6], timeMatch[7], timeMatch[8]);
    }
    const content = stripUnrenderedSubtitleTags(
      stripAssOverrideTags(lines.slice(2).join("\n"))
    ).trim();
    entries.push({ index, time, content, startMs, endMs });
  }
  // Binary lookup requires chronological order. Keep untimed rows for translation.
  entries.sort((a, b) => (a.startMs == null ? Infinity : a.startMs) - (b.startMs == null ? Infinity : b.startMs));
  let maxEnd = 0;
  for (const entry of entries) {
    maxEnd = Math.max(maxEnd, entry.endMs || 0);
    entry.maxEndMs = maxEnd;
  }
  return entries;
}

function buildSrt(entries) {
  return entries.map((e) => `${e.index}
${e.time}
${e.content}
`).join("\n");
}

export { buildSrt, parseSrt };
