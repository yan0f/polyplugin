import { overlayState } from "./state.js";

function subtitleStyles(playerStyle) {
  const { align } = playerStyle;
  return `
    .ps-container {
      position: fixed;
      ${playerStyle.placement || "bottom:0;"}
      left: ${playerStyle.marginX};
      right: ${playerStyle.marginX};
      display: flex;
      flex-direction: column;
      align-items: ${align === "left" ? "flex-start" : align === "right" ? "flex-end" : "center"};
      gap: 2px;
      text-align: ${align};
      font-size: ${playerStyle.primary};
      font-family: ${playerStyle.family};
      font-weight: ${playerStyle.weight};
      font-style: ${playerStyle.italic};
      color: ${playerStyle.color};
      text-shadow: ${playerStyle.shadow};
      -webkit-text-stroke: ${playerStyle.stroke};
      paint-order: stroke fill;
      /* Avoid WebKit miter spikes on sharp glyphs such as w and и. */
      stroke-linejoin: round;
      stroke-miterlimit: 1;
      pointer-events: none;
      user-select: text;
    }
    /* One shared backdrop for the whole cue stack (primary + secondary lines) instead of
       a separate pill per line: stable edges within a cue, softer presence over picture. */
    .ps-backdrop {
      background: ${playerStyle.background};
      display: flex;
      flex-direction: column;
      align-items: ${align === "left" ? "flex-start" : align === "right" ? "flex-end" : "center"};
      gap: 6px;
      max-width: 100%;
      pointer-events: auto;
    }
    @keyframes ps-cue-in {
      from { opacity: 0; transform: translateY(4px); }
      to { opacity: 1; transform: translateY(0); }
    }
    .ps-backdrop.ps-enter {
      animation: ps-cue-in 140ms ease-out;
    }
    @media (prefers-reduced-motion: reduce) {
      .ps-backdrop.ps-enter { animation: none; }
    }
    .ps-line {
      display: block;
      width: fit-content;
      background: transparent;
      padding: 0;
      margin: 0;
      border-radius: 6px;
      pointer-events: auto;
      cursor: default;
    }
    .ps-native-secondary, .ps-definition-subtitle { ${playerStyle.secondaryPlacement} }
    .ps-line-source {
      white-space: pre-line;
      font-size: 0.82em;
      opacity: 0.88;
    }
    .ps-word-container {
      display: inline-flex;
      flex-direction: column;
      align-items: center;
      margin: 0 2px;
      vertical-align: bottom;
      position: relative;
      pointer-events: auto;
    }
    /* Segmentation OFF: word containers remain for click/dictionary interaction, but all
       visual grouping is removed so the line reads as natural, unbroken subtitles. */
    .ps-container[data-segmentation="off"] .ps-word-container {
      margin: 0;
    }
    .ps-container[data-segmentation="off"] .ps-word {
      padding: 0;
    }
    .ps-word-container[data-open="true"]::before {
      content: "";
      position: absolute;
      left: -18px;
      right: -18px;
      bottom: 100%;
      height: 18px;
      pointer-events: auto;
    }
    .ps-transliteration {
      font-size: ${playerStyle.translit};
      color: #fcd34d;
      /* Match ruby rt line-height exactly: flat words and ruby words sit in the same line,
         and differing line boxes made their readings jump up/down relative to each other.
         Fixed height reserves the reading row even when empty/hidden, so a late-arriving
         reading fills in place instead of shifting the base text. */
      line-height: 1.15;
      height: 1.15em;
      overflow: hidden;
      /* No bottom margin: pill readings must share ruby rt's exact baseline, or
         flat-only words (e.g. \u6211\u4EEC -> w\u01D2men) visibly float above their neighbours. */
      margin-bottom: 0;
      font-weight: 500;
      opacity: 0.9;
      display: ${overlayState.showTransliteration ? "block" : "none"};
    }
    /* Per-character ruby: reading sits directly above each character,
       matching the amber transliteration color the plugin has always used. */
    .ps-speaker {
      appearance: none; display: inline-flex; vertical-align: middle;
      width: max(14px, 1.15em); height: max(14px, 1.15em);
      margin: 0 0 0 0.22em; padding: 0; border: 0;
      color: inherit; background: transparent; font: inherit;
      cursor: pointer; pointer-events: auto;
    }
    .ps-tooltip .ps-speaker *, .ps-speaker * { pointer-events: none; }
    .ps-speaker svg { width: 100%; height: 100%; }
    .ps-word ruby { ruby-align: center; }
    .ps-word ruby rt {
      font-size: ${playerStyle.translit};
      color: #fcd34d;
      /* The subtitle's own emphasis wraps the whole word, ruby included. The reading is ours,
         not the author's, and italic romanisation at this size is hard to scan \u2014 opt it out. */
      font-style: normal;
      font-weight: 500;
      opacity: 0.9;
      line-height: 1.15;
      display: ${overlayState.showTransliteration ? "ruby-text" : "none"};
    }
    .ps-word {
      cursor: pointer;
      padding: 0 2px;
      border-radius: 2px;
      position: relative;
      display: inline-block;
    }
    .ps-tooltip {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      font-style: normal;
      font-weight: 500;
      text-shadow: none;
      -webkit-text-stroke: 0;
      position: absolute;
      bottom: 110%;
      left: 50%;
      transform: translateX(-50%);
      background: rgba(15, 15, 15, 0.95);
      color: #f8fafc;
      padding: 10px 12px;
      border-radius: 8px;
      font-size: 12px;
      line-height: 1.3;
      min-width: 180px;
      max-width: 320px;
      max-height: min(62vh, 520px);
      opacity: 0;
      visibility: hidden;
      pointer-events: none;
      overflow: auto;
      transition: opacity 0.14s ease, visibility 0.14s ease;
      z-index: 9999;
      text-align: left;
      border: 1px solid rgba(148, 163, 184, 0.35);
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.35);
      overscroll-behavior: contain;
    }
    .ps-tooltip * {
      pointer-events: auto;
    }
    .ps-word-container[data-open="true"] .ps-tooltip {
      opacity: 1;
      visibility: visible;
      pointer-events: auto;
    }
    .ps-word-container[data-open="true"] .ps-word {
      background: rgba(255,255,255,0.2);
      color: #4ade80;
    }
    .ps-dict-word {
      font-size: 14px;
      font-weight: 700;
      color: #f8fafc;
    }
    .ps-dict-translit {
      font-size: 12px;
      font-style: italic;
      color: #fcd34d;
      margin-top: 2px;
    }
    .ps-dict-section {
      margin-top: 8px;
      padding-top: 8px;
      border-top: 1px solid rgba(148, 163, 184, 0.2);
    }
    .ps-dict-pos {
      font-size: 10px;
      font-weight: 700;
      color: #9ca3af;
      text-transform: uppercase;
      margin-top: 6px;
      margin-bottom: 2px;
    }
    .ps-dict-def {
      font-size: 12px;
      color: #e5e7eb;
      margin-top: 2px;
    }
    .ps-dict-example {
      font-size: 11px;
      font-style: italic;
      color: #94a3b8;
      margin-top: 2px;
      margin-left: 8px;
      border-left: 2px solid rgba(148, 163, 184, 0.3);
      padding-left: 6px;
    }
    .ps-dict-translation {
      font-size: 12px;
      color: #93c5fd;
      font-weight: 600;
      margin-top: 4px;
    }
    .ps-dict-details-body {
      margin-top: 8px;
    }
    .ps-dict-links {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 10px;
    }
    .ps-dict-link {
      display: inline-flex;
      align-items: center;
      padding: 4px 8px;
      border-radius: 999px;
      background: rgba(255,255,255,0.08);
      border: 1px solid rgba(148, 163, 184, 0.24);
      color: #e2e8f0;
      font-size: 10px;
      font-weight: 700;
      text-decoration: none;
      white-space: nowrap;
    }
    .ps-dict-link:hover {
      background: rgba(99, 102, 241, 0.18);
      border-color: rgba(129, 140, 248, 0.42);
      color: #ffffff;
    }
    .ps-muted { color: #aaa; }
  `;
}

export { subtitleStyles };
