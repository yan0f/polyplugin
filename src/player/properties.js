import { mpv } from "./api.js";
import { coerceBoolean } from "./preferences.js";

function safeGetNumber(prop) {
  try {
    if (typeof mpv.getNumber === "function") {
      const val = mpv.getNumber(prop);
      return typeof val === "number" ? val : null;
    }
  } catch {
  }
  return null;
}

function safeGetBoolean(prop) {
  try {
    if (typeof mpv.getFlag === "function") {
      const val = mpv.getFlag(prop);
      if (typeof val === "boolean") return val;
    }
  } catch {
  }
  try {
    if (typeof mpv.getString === "function") {
      const raw = mpv.getString(prop);
      if (typeof raw === "string" && raw.trim()) {
        return coerceBoolean(raw, null);
      }
    }
  } catch {
  }
  return null;
}

function safeGetString(prop) {
  try {
    if (typeof mpv.getString === "function") {
      const raw = mpv.getString(prop);
      return typeof raw === "string" && raw.length ? raw : null;
    }
  } catch {
  }
  return null;
}

function primaryVisible() {
  return safeGetBoolean("sub-visibility") !== false;
}

function secondaryActive() {
  return Number(safeGetString("secondary-sid")) > 0 &&
    safeGetBoolean("secondary-sub-visibility") !== false;
}

export { primaryVisible, safeGetBoolean, safeGetNumber, safeGetString, secondaryActive };
