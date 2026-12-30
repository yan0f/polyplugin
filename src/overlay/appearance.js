import { nativeScales, overlayState } from "./state.js";
import { subtitleStyles } from "./styles.js";
import { overlay, preferences } from "../player/api.js";
import { coerceBoolean } from "../player/preferences.js";
import { safeGetBoolean, safeGetNumber, safeGetString } from "../player/properties.js";

function subtitleColor(property, fallback) {
  const value = safeGetString(property);
  if (!value) return fallback;
  if (/^#[0-9a-f]{8}$/i.test(value)) return "#" + value.slice(3) + value.slice(1, 3);
  if (/^#[0-9a-f]{6}$/i.test(value)) return value;
  const channels = value.split("/").map(Number);
  if ((channels.length === 3 || channels.length === 4) &&
      channels.every(n => Number.isFinite(n) && n >= 0 && n <= 1)) {
    const rgb = channels.slice(0, 3).map(n => Math.round(n * 255));
    return 'rgba(' + rgb.join(', ') + ', ' + (channels.length === 4 ? channels[3] : 1) + ')';
  }
  return fallback;
}

function subtitleFontFamily() {
  const family = safeGetString("sub-font");
  const fallback = '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  if (!family || /[`$\\\x00-\x1f]/.test(family)) return fallback;
  if (/^(sans-serif|serif|monospace|system-ui)$/i.test(family)) return family;
  return '"' + family.replace(/"/g, "") + '", ' + fallback;
}

function readPlayerAppearance() {
  const size = safeGetNumber("sub-font-size");
  const scale = nativeScales.get("sub-scale") ?? safeGetNumber("sub-scale");
  const fontSize = size * (scale > 0 ? scale : 1);
  // mpv's scaled pixels are relative to a 720-pixel-high window.
  const fixed = safeGetBoolean("sub-scale-by-window") === false;
  const length = n => fixed ? n + "px" : Number((n / 7.2).toFixed(5)) + "vh";
  const style = safeGetString("sub-border-style");
  const outline = subtitleColor("sub-outline-color", "#000000");
  const back = subtitleColor("sub-back-color", "transparent");
  const shadow = subtitleColor("sub-shadow-color", back);
  const offset = safeGetNumber("sub-shadow-offset") || 0;
  const width = Math.max(0, safeGetNumber("sub-outline-size") || 0);
  const box = style === "opaque-box" || style === "background-box";
  const position = safeGetNumber("sub-pos");
  const margin = length(safeGetNumber("sub-margin-y") || 0);
  const align = safeGetString("sub-align-y");
  let placement = "";
  if (Number.isFinite(position)) {
    const shift = Number((100 - position).toFixed(4));
    if (align === "top") placement = `top:max(0px, calc(${margin} - ${shift}vh));bottom:auto;`;
    else if (align === "center") placement = `top:${50 - shift}vh;bottom:auto;transform:translateY(-50%);`;
    else placement = `bottom:calc(${shift}vh + ${margin});top:auto;`;
  }
  const horizontal = safeGetString("sub-align-x");
  // mpv defaults the secondary track to 0. Keep the paired overlay layout
  // there, and honor a custom vertical position from IINA.
  const second = safeGetNumber("secondary-sub-pos");
  const secondaryPlacement = second > 0 && second <= 100
    ? `position:fixed; top:${second}vh; transform:translateY(-${second}%); max-width:100%;`
    : "";
  return {
    primary: size > 0 ? length(fontSize) : "inherit", translit: size > 0 ? length(fontSize * 0.4) : "0.4em",
    family: subtitleFontFamily(),
    weight: safeGetBoolean("sub-bold") ? 700 : 400,
    italic: safeGetBoolean("sub-italic") ? "italic" : "normal",
    color: subtitleColor("sub-color", "#ffffff"),
    background: box ? back : "transparent",
    stroke: style === "opaque-box" ? "0 transparent" : length(width * 2) + " " + outline,
    shadow: offset ? `${length(offset)} ${length(offset)} 0 ${shadow}` : "none",
    placement, secondaryPlacement,
    align: horizontal === "left" || horizontal === "right" ? horizontal : "center",
    marginX: length(safeGetNumber("sub-margin-x") || 0)
  };
}

function applyAppearanceSettings() {
  overlayState.showTransliteration = coerceBoolean(preferences.get("showTransliteration"), true);
  const playerStyle = readPlayerAppearance();
  overlay.setStyle(subtitleStyles(playerStyle));
}

export { applyAppearanceSettings };
