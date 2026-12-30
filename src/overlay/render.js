import { translitTokensCache } from "../dictionary/cache.js";
import { enqueueWordInfo } from "../dictionary/lookup.js";
import { fetchTransliterationBatch, prefetchUpcomingTransliterations, shouldTransliterate } from "../dictionary/readings.js";
import { detectSegmentationLangForText, getSegmentationLang, normalizeWord, segmentText, shouldLookup } from "../dictionary/segmentation.js";
import { DICT_PREFETCH_LIMIT, dictCache, translitCache, translitTokenUpgradeAttempted } from "../dictionary/state.js";
import { normalizeReadingCasing, syntheticTokensFromFlatUnits, tokensFromCharCache } from "../dictionary/tokens.js";
import { interactionState, overlayState } from "./state.js";
import { buildTooltipHtml, buildWordRubyHtml, speakerButton } from "./words.js";
import { overlay } from "../player/api.js";
import { options } from "../player/options.js";
import { primaryVisible, secondaryActive } from "../player/properties.js";
import { nativeSecondaryText } from "../player/visibility.js";
import {
  escapeHtml,
  formattedSubtitleToHtml,
  getDistinctSecondarySubtitleText,
  parseInlineSubtitleFormatting,
  splitFormattedSubtitleLines,
  stripSubtitleFormatting,
  subtitleStyleMaskForRange,
  wrapSubtitleStyleMask,
} from "../subtitles/formatting.js";
import { subtitlesState } from "../subtitles/state.js";

function shouldJoinSubtitleLines(lineTexts) {
  return Array.isArray(lineTexts) && lineTexts.length > 1 && !lineTexts.some((t) => /^\s*-/.test(String(t || "")));
}

function subtitleLineJoiner(prevText, nextText) {
  const prev = String(prevText || "").trimEnd();
  const next = String(nextText || "").trimStart();
  if (!prev || !next) return "";
  const cjk = /[\u3400-\u9FFF\uF900-\uFAFF\u{20000}-\u{2FA1F}\u3000-\u303F\u3040-\u30FF\uAC00-\uD7A3]/u;
  return cjk.test(prev[prev.length - 1]) && cjk.test(next[0]) ? "" : " ";
}

function renderSubtitleOverlay(rawText, sourceText = subtitlesState.lastSourceOverlayText) {
  if (!options.polyscriptEnabled || !primaryVisible()) return;
  const native = secondaryActive();
  // Replacing the document while a lookup is open would destroy the card.
  if (interactionState.definitionOpen && subtitlesState.lastRenderedCueToken === subtitlesState.subLastDisplayedCueToken &&
      stripSubtitleFormatting(rawText) === subtitlesState.lastRenderedText) {
    interactionState.deferredDefinitionRender = { text: rawText, sourceText, cueToken: subtitlesState.lastRenderedCueToken };
    return;
  }
  interactionState.definitionOpen = false;
  interactionState.deferredDefinitionRender = null;
  const formatted = parseInlineSubtitleFormatting((rawText || "").replace(/\\n|\\N/g, "\n"));
  const text = formatted.text;
  if (native) sourceText = nativeSecondaryText();
  const sourceFormatted = parseInlineSubtitleFormatting(String(sourceText || "").replace(/\\n|\\N/g, "\n"));
  const sourceLineText = getDistinctSecondarySubtitleText(sourceFormatted.text, text);
  // A synchronous poll can beat the queued translation to the same frame.
  if (overlayState.pendingRenderCueToken === subtitlesState.subLastDisplayedCueToken && overlayState.pendingRenderText === rawText &&
      overlayState.pendingRenderSourceText === sourceText) {
    overlayState.pendingRenderText = null;
  }
  standaloneSecondary = "";
  subtitlesState.subLastDisplayedSub = text;
  subtitlesState.lastRenderedText = text;
  subtitlesState.lastRenderedSourceText = sourceLineText;
  subtitlesState.lastRenderedCueToken = subtitlesState.subLastDisplayedCueToken || "";
  const sourceLineHtml = sourceLineText ? `<div class="ps-line ps-line-source${native ? " ps-native-secondary" : ""}">${sourceLineText === sourceFormatted.text ? formattedSubtitleToHtml(sourceFormatted) : escapeHtml(sourceLineText)}</div>` : "";
  // The overlay is a separate document. Keep one close handler per open card.
  const toggleCardJs = `
    const card = this.closest('.ps-word-container');
    const doc = card.ownerDocument;
    const wasOpen = card.hasAttribute('data-open');
    if (doc._psCloseCard) doc._psCloseCard(wasOpen);
    if (wasOpen) return;
    const tooltip = card.querySelector('.ps-tooltip');
    if (tooltip) {
      // IINA checks only the element directly under the pointer.
      tooltip.querySelectorAll('*').forEach(el => el.setAttribute('data-clickable', ''));
      const bridge = window.iina;
      const backdrop = card.closest('.ps-backdrop');
      const normalLine = backdrop.querySelector('.ps-line-source');
      const extra = doc.createElement('div');
      extra.className = 'ps-line ps-line-source ps-definition-subtitle';
      function showSecondary(data) {
        if (normalLine) {
          const hide = data && (data.replaceLine || normalLine.classList.contains('ps-native-secondary'));
          normalLine.style.display = hide ? 'none' : '';
        }
        if (data && data.html) {
          extra.innerHTML = data.html;
          if (!extra.isConnected) backdrop.appendChild(extra);
        } else extra.remove();
      }
      if (bridge && bridge.onMessage) bridge.onMessage('ps:definitionSubtitle', showSecondary);
      // A new line can move the word away from a stationary pointer.
      // Wait for actual pointer movement before starting the leave timer.
      const afterShift = () => {
        doc.removeEventListener('mousemove', afterShift);
        if (!card.matches(':hover') && !card.querySelector(':hover')) card._psLeave();
      };
      card._psLeave = () => {
        clearTimeout(card._psCloseTimer);
        card._psCloseTimer = setTimeout(closeCard, 900);
      };
      card._psPointerLeft = () => {
        if (extra.isConnected) doc.addEventListener('mousemove', afterShift);
        else card._psLeave();
      };
      const outside = e => { if (!card.contains(e.target)) closeCard(); };
      const escape = e => { if (e.key === 'Escape') closeCard(); };
      const removed = new MutationObserver(() => { if (!card.isConnected) closeCard(); });
      function closeCard(resume = false) {
        removed.disconnect();
        showSecondary(null);
        if (bridge && bridge.onMessage) bridge.onMessage('ps:definitionSubtitle', null);
        if (bridge && bridge.postMessage) bridge.postMessage('ps:definitionClosed', {resume: resume === true});
        if (bridge && bridge.onMessage) bridge.onMessage('ps:closeCard', null);
        clearTimeout(card._psCloseTimer);
        card.removeAttribute('data-open');
        doc.removeEventListener('click', outside, true);
        doc.removeEventListener('keydown', escape, true);
        window.removeEventListener('blur', closeCard);
        delete doc._psCloseCard;
        doc.removeEventListener('mousemove', afterShift);
        delete card._psLeave;
        delete card._psPointerLeft;
      }
      doc._psCloseCard = closeCard;
      if (bridge && bridge.onMessage) bridge.onMessage('ps:closeCard', data => {
        if (data && data.videoClick && (card.matches(':hover') || card.querySelector(':hover'))) return;
        closeCard();
      });
      removed.observe(doc.body, { childList: true, subtree: true });
      doc.addEventListener('click', outside, true);
      doc.addEventListener('keydown', escape, true);
      window.addEventListener('blur', closeCard);
      card.setAttribute('data-open', 'true');
    }
  `;
  const scheduleCloseJs = "if (this._psPointerLeft) this._psPointerLeft();";
  const formattedLines = splitFormattedSubtitleLines(formatted);
  const wordsToTranslit = new Set();
  const segmentsToTranslit = new Set();
  const lineInners = formattedLines.map(({ text: line, masks: lineMasks }) => {
    let styleOffset = 0;
    const detectedSegLang = detectSegmentationLangForText(line);
    const segments = segmentText(
      line,
      detectedSegLang || getSegmentationLang(),
      Boolean(detectedSegLang)
    );
    const words = segments.map((seg) => {
      const segText = seg.text || "";
      const segStart = styleOffset;
      styleOffset += segText.length;
      if (!segText) return "";
      const segMask = subtitleStyleMaskForRange(lineMasks, segStart, styleOffset);
      if (!seg.isWord || /^\s+$/.test(segText)) {
        return wrapSubtitleStyleMask(escapeHtml(segText), segMask);
      }
      const key = normalizeWord(segText);
      const cachedTranslit = translitCache.get(key);
      const segmentationOn = options.segmentationEnabledSetting;
      if (shouldLookup(key) && !dictCache.has(key)) {
        wordsToTranslit.add(key);
      }
      const segHasHanEarly = /[\u3400-\u9FFF\uF900-\uFAFF\u{20000}-\u{2FA1F}]/u.test(segText);
      const flatSynthOk = !segmentationOn && segHasHanEarly && cachedTranslit && syntheticTokensFromFlatUnits(segText, cachedTranslit);
      const wantsTokenUpgrade = !segmentationOn && segHasHanEarly && cachedTranslit && !flatSynthOk && !translitTokenUpgradeAttempted.has(segText);
      if (overlayState.showTransliteration && (shouldTransliterate(segText) || !segmentationOn && segText.trim()) && !translitTokensCache.has(segText) && (!translitCache.has(key) || wantsTokenUpgrade)) {
        if (translitCache.has(key)) translitTokenUpgradeAttempted.add(segText);
        segmentsToTranslit.add(segText);
      }
      const cachedTokens = translitTokensCache.get(key) || translitTokensCache.get(segText);
      const segHasHan = /[\u3400-\u9FFF\uF900-\uFAFF\u{20000}-\u{2FA1F}]/u.test(segText);
      const segIsHanWord = segHasHan && Array.from(segText).every((ch) => /[\u3400-\u9FFF\uF900-\uFAFF\u{20000}-\u{2FA1F}]/u.test(ch));
      const effectiveTokens = cachedTokens || (segHasHan ? tokensFromCharCache(segText) : null);
      let wordRubyHtml = "";
      if (overlayState.showTransliteration && effectiveTokens) {
        if (segmentationOn && segIsHanWord) {
          const joined = effectiveTokens.map((t) => normalizeReadingCasing((t?.r) || "", (t?.t) || segText)).filter(Boolean).join("");
          if (joined) {
            wordRubyHtml = `<ruby>${escapeHtml(segText)}<rt>${escapeHtml(joined)}${speakerButton}</rt></ruby>`;
          }
        } else {
          wordRubyHtml = buildWordRubyHtml(segText, effectiveTokens);
        }
      }
      if (!wordRubyHtml && overlayState.showTransliteration && cachedTranslit) {
        const synthTokens = !segmentationOn && segHasHan ? syntheticTokensFromFlatUnits(segText, cachedTranslit) : null;
        if (synthTokens) {
          wordRubyHtml = buildWordRubyHtml(segText, synthTokens);
        } else {
          const flatReading = normalizeReadingCasing(cachedTranslit, segText);
          const joinedFlat = segmentationOn && segIsHanWord ? flatReading.split(/\s+/).join("") : flatReading;
          wordRubyHtml = `<ruby>${escapeHtml(segText)}<rt>${escapeHtml(joinedFlat)}${speakerButton}</rt></ruby>`;
        }
      }
      if (!wordRubyHtml && overlayState.showTransliteration && shouldTransliterate(segText)) {
        wordRubyHtml = `<ruby>${escapeHtml(segText)}<rt style="visibility:hidden"> </rt></ruby>`;
      }
      const translitHtml = `<span class="ps-transliteration" style="display:none"></span>`;
      const tooltipHtml = buildTooltipHtml(key, segText);
      const tooltip = tooltipHtml ? `<div class="ps-tooltip" data-clickable onclick="event.stopPropagation();" onmousedown="event.stopPropagation();" onmouseup="event.stopPropagation();" onwheel="event.stopPropagation();">${tooltipHtml}</div>` : "";
      const wordAttrs = `data-clickable data-word="${escapeHtml(segText)}" onclick="event.stopPropagation(); ${toggleCardJs} if (window.iina && window.iina.postMessage){window.iina.postMessage('ps:select',{kind:'word',text:this.getAttribute('data-word'),hasCard:!!tooltip});} else if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.iina){window.webkit.messageHandlers.iina.postMessage({name:'ps:select',data:{kind:'word',text:this.getAttribute('data-word'),hasCard:!!tooltip}});} "`;
      const wordInnerHtml = wrapSubtitleStyleMask(wordRubyHtml || escapeHtml(segText), segMask);
      return `<span class="ps-word-container" onmouseenter="clearTimeout(this._psCloseTimer);" onmouseleave="${scheduleCloseJs}">${translitHtml}<span class="ps-word" ${wordAttrs}>${wordInnerHtml}</span>${tooltip}</span>`;
    }).join("");
    return words;
  });
  const lineTexts = formattedLines.map((entry) => entry.text);
  let htmlLines = "";
  if (shouldJoinSubtitleLines(lineTexts)) {
    let joined = "";
    lineInners.forEach((inner, idx) => {
      if (idx > 0) joined += subtitleLineJoiner(lineTexts[idx - 1], lineTexts[idx]);
      joined += inner;
    });
    htmlLines = `<div class="ps-line">${joined}</div>`;
  } else {
    htmlLines = lineInners.map(inner => `<div class="ps-line">${inner}</div>`).join("");
  }
  const cueAnimKey = `${text}|${sourceLineText}`;
  const backdropEnterClass = cueAnimKey !== overlayState.lastAnimatedCueToken ? " ps-enter" : "";
  overlayState.lastAnimatedCueToken = cueAnimKey;
  overlay.setContent(`
  <div class="ps-container" data-segmentation="${options.segmentationEnabledSetting ? "on" : "off"}">
    <div class="ps-backdrop${backdropEnterClass}">
      ${htmlLines || '<div class="ps-line ps-muted">Listening for subtitles...</div>'}
      ${sourceLineHtml}
    </div>
  </div>
`);
  if (wordsToTranslit.size > 0) {
    let count = 0;
    wordsToTranslit.forEach((w) => {
      if (count >= DICT_PREFETCH_LIMIT) return;
      enqueueWordInfo(w);
      count += 1;
    });
  }
  if (segmentsToTranslit.size > 0) {
    void fetchTransliterationBatch(Array.from(segmentsToTranslit));
  }
  prefetchUpcomingTransliterations();
  return true;
}
let standaloneSecondary = "";

function renderSecondaryOnly() {
  if (!overlayState.overlayLoaded) return;
  const raw = nativeSecondaryText();
  if (raw === standaloneSecondary && !subtitlesState.lastRenderedText) return;
  clearSubtitleOverlay();
  if (!raw) return;
  standaloneSecondary = raw;
  const html = formattedSubtitleToHtml(parseInlineSubtitleFormatting(raw.replace(/\n|\N/g, "\n")));
  overlay.setContent(`<div class="ps-container"><div class="ps-backdrop"><div class="ps-line ps-line-source ps-native-secondary">${html}</div></div></div>`);
}

function clearSubtitleOverlay() {
  standaloneSecondary = "";
  interactionState.definitionOpen = false;
  interactionState.deferredDefinitionRender = null;
  subtitlesState.subLastDisplayedSub = null;
  subtitlesState.lastRenderedText = "";
  subtitlesState.lastRenderedSourceText = "";
  subtitlesState.lastRenderedCueToken = "";
  overlayState.pendingRenderText = null;
  overlayState.pendingRenderSourceText = "";
  overlayState.pendingRenderCueToken = "";
  overlay.setContent(`<div class="ps-container"></div>`);
}

export { clearSubtitleOverlay, renderSecondaryOnly, renderSubtitleOverlay };
