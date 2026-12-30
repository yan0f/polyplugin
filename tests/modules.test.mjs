import test from "node:test";
import assert from "node:assert/strict";
import { parseSrt, buildSrt } from "../src/subtitles/srt.js";
import { parseInlineSubtitleFormatting, formattedSubtitleToHtml } from "../src/subtitles/formatting.js";
import { chunkTextsForGoogle, splitBulkTranslationByMarkers, GOOGLE_TRANSLATE_SEPARATOR } from "../src/translation/chunks.js";
import { resolveLanguageInput } from "../src/languages.js";
import { romanize } from "../src/dictionary/koroman.js";

test("SRT round trip preserves short and overlapping cue times without a player", () => {
  const raw = "1\n00:00:00,000 --> 00:00:00,400\nOne\n\n2\n00:00:00,100 --> 00:00:00,250\nTwo\n";
  assert.equal(buildSrt(parseSrt(raw)), raw);
});

test("subtitle markup keeps italics and escapes plain text", () => {
  const formatted = parseInlineSubtitleFormatting("<i>One</i> & Two");
  assert.equal(formattedSubtitleToHtml(formatted), "<i>One</i> &amp; Two");
});

test("translation chunks preserve cue order and boundaries", () => {
  const texts = ["One", "Two", "Three", "Four"];
  const chunks = chunkTextsForGoogle(texts, GOOGLE_TRANSLATE_SEPARATOR.length + 7);
  assert.ok(chunks.length > 1);
  assert.deepEqual(chunks.flatMap(chunk =>
    splitBulkTranslationByMarkers(chunk.combined, GOOGLE_TRANSLATE_SEPARATOR, chunk.texts.length)
  ), texts);
});

test("player language resolution and Korean readings work without IINA", () => {
  assert.equal(resolveLanguageInput("Korean"), "ko");
  assert.equal(romanize("한국"), "hanguk");
});
