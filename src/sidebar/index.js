import React, { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";

function sendMessage(name, data) {
  var _a, _b, _c;
  if ((_a = window.iina) == null ? void 0 : _a.postMessage) {
    window.iina.postMessage(name, data);
  } else if ((_c = (_b = window.webkit) == null ? void 0 : _b.messageHandlers) == null ? void 0 : _c.iina) {
    window.webkit.messageHandlers.iina.postMessage({ name, data });
  }
}
function ToggleRow({ title, subtitle, enabled, onToggle, hint }) {
  return React.createElement(
    "button",
    {
      className: `ps-toggle-row ${enabled ? "is-on" : "is-off"}`,
      type: "button",
      onClick: onToggle,
      "aria-pressed": enabled
    },
    React.createElement("span", { className: "ps-toggle-switch", "aria-hidden": "true" }, React.createElement("span", { className: "ps-toggle-thumb" })),
    React.createElement("div", { className: "ps-toggle-copy" }, React.createElement("div", { className: "ps-toggle-title" }, title, hint ? React.createElement("span", { className: "ps-key-hint" }, hint) : null), subtitle ? React.createElement("div", { className: "ps-toggle-subtitle" }, subtitle) : null)
  );
}
function formatTime(ms) {
  if (ms == null || ms < 0) return "0:00";
  const totalSec = Math.floor(ms / 1e3);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}
function findActiveTranscriptIndex(entries, timeMs) {
  if (!Array.isArray(entries) || !entries.length || !Number.isFinite(Number(timeMs))) return -1;
  const currentTime = Number(timeMs);
  for (let i = entries.length - 1; i >= 0; i -= 1) {
    const entry = entries[i];
    const start = Number(entry == null ? void 0 : entry.s);
    const end = Number(entry == null ? void 0 : entry.e);
    if (!Number.isFinite(start)) continue;
    if (Number.isFinite(end)) {
      if (currentTime >= start && currentTime < end) return i;
      continue;
    }
    if (currentTime >= start) return i;
  }
  return -1;
}
function transcriptEntriesHaveSecondary(entries) {
  if (!Array.isArray(entries)) return false;
  return entries.some((entry) => {
    const src = String((entry == null ? void 0 : entry.src) || "").trim();
    const translated = String((entry == null ? void 0 : entry.t) || "").trim();
    return src && translated && src !== translated;
  });
}
function TranscriptPanel({ entries, timeMs, search, onSearchChange, activeRef, hasSecondary, showOriginal, onToggleOriginal }) {
  const query = (search || "").trim().toLowerCase();
  const canShowSecondary = !!hasSecondary;
  const showSecondary = showOriginal && canShowSecondary;
  const filtered = query ? entries.filter((e) => {
    const translated = String((e == null ? void 0 : e.t) || "").toLowerCase();
    const original = showSecondary ? String((e == null ? void 0 : e.src) || "").toLowerCase() : "";
    return translated.includes(query) || original.includes(query);
  }) : entries;
  const activeIdx = query ? -1 : findActiveTranscriptIndex(filtered, timeMs);
  return React.createElement("section", { className: "ps-card ps-transcript-card" }, React.createElement("div", { className: "ps-transcript-header" }, React.createElement("h3", null, "Transcript"), React.createElement("div", { className: "ps-transcript-header-right" }, React.createElement("span", { className: "ps-transcript-count" }, filtered.length, query ? ` / ${entries.length}` : "", " lines"), entries.length > 0 ? React.createElement(
    "button",
    {
      className: "ps-btn",
      type: "button",
      onClick: () => sendMessage("ps:exportTranscript", {}),
      title: "Export transcript"
    },
    "Export"
  ) : null)), React.createElement("div", { className: "ps-transcript-search" }, React.createElement(
    "input",
    {
      className: "ps-input",
      type: "text",
      placeholder: "Search transcript...",
      value: search,
      onChange: (e) => onSearchChange(e.target.value)
    }
  )), canShowSecondary ? React.createElement("div", { className: "ps-transcript-display-row", role: "group", "aria-label": "Transcript display controls" }, React.createElement("span", { className: "ps-transcript-display-label" }, "Transcript"), React.createElement(
    "button",
    {
      className: `ps-transcript-switch ${showSecondary ? "active" : ""}`,
      type: "button",
      onClick: onToggleOriginal,
      "aria-pressed": showSecondary,
      "aria-label": showSecondary ? "Show primary and secondary transcript lines" : "Show primary transcript lines only"
    },
    React.createElement("span", { className: "ps-transcript-switch-control", "aria-hidden": "true" }, React.createElement("span", { className: "ps-transcript-switch-track" }, React.createElement("span", { className: "ps-transcript-switch-thumb" }))),
    React.createElement("span", { className: "ps-transcript-switch-label" }, "Show Secondary")
  )) : null, query && filtered.length < entries.length ? React.createElement("div", { className: "ps-transcript-filter-info" }, React.createElement("span", null, "Showing ", filtered.length, " matches"), React.createElement("button", { className: "ps-transcript-clear-btn", type: "button", onClick: () => onSearchChange("") }, "Clear")) : null, React.createElement("div", { className: "ps-transcript-list" }, filtered.length === 0 ? React.createElement("div", { className: "ps-transcript-empty" }, React.createElement("div", { className: "ps-transcript-empty-title" }, entries.length === 0 ? "No transcript yet" : "No matches"), React.createElement("div", { className: "ps-transcript-empty-body" }, entries.length === 0 ? "Play a video with subtitles to see the transcript here." : "Try a different search term.")) : filtered.map((entry, i) => {
    const isActive = i === activeIdx;
    return React.createElement(
      "div",
      {
        key: entry.i,
        ref: isActive ? activeRef : null,
        "data-entry-id": String(entry.i),
        className: `ps-transcript-line${isActive ? " is-active" : ""}`
      },
      React.createElement(
        "button",
        {
          className: "ps-transcript-time",
          type: "button",
          onClick: () => sendMessage("ps:transcriptSeek", { time: entry.s })
        },
        formatTime(entry.s)
      ),
      React.createElement("span", { className: "ps-transcript-copy", onClick: () => sendMessage("ps:transcriptSeek", { time: entry.s }) }, React.createElement("span", { className: "ps-transcript-text" }, entry.t), showSecondary && entry.src && entry.src !== entry.t ? React.createElement("span", { className: "ps-transcript-original" }, entry.src) : null)
    );
  })));
}
function findMatchingTargetOption(options, rawValue) {
  const query = String(rawValue || "").trim().toLowerCase();
  if (!query) return null;
  return options.find((item) => String(item.code || "").toLowerCase() === query) || options.find((item) => String(item.rawLabel || "").toLowerCase() === query) || options.find((item) => String(item.label || "").toLowerCase() === query) || null;
}
function getSelectedTargetDisplay(settings, options) {
  const customTarget = String((settings == null ? void 0 : settings.llmCustomTarget) || "").trim();
  if (customTarget) return customTarget;
  const code = String((settings == null ? void 0 : settings.targetLang) || "").trim();
  const option = options.find((item) => item.kind === "google" && item.code === code);
  return (option == null ? void 0 : option.rawLabel) || code;
}
function getLanguageDisplay(value, options) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  const option = options.find((item) => item.kind === "google" && item.code === raw);
  return (option == null ? void 0 : option.rawLabel) || raw;
}
var SENTENCE_RESUME_OPTIONS = [
  { value: "0", label: "Off" },
  { value: "2", label: "2 seconds" },
  { value: "3", label: "3 seconds" },
  { value: "5", label: "5 seconds" }
];
var App = () => {
  var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k, _l, _m, _n, _o, _p, _q;
  const [settings, setSettings] = useState(null);
  const [loginEmailDraft, setLoginEmailDraft] = useState("");
  const [targetInput, setTargetInput] = useState("");
  const [secondaryTargetInput, setSecondaryTargetInput] = useState("");
  const [targetMenuOpen, setTargetMenuOpen] = useState(false);
  const [targetActiveIndex, setTargetActiveIndex] = useState(-1);
  const [secondaryMenuOpen, setSecondaryMenuOpen] = useState(false);
  const [secondaryActiveIndex, setSecondaryActiveIndex] = useState(-1);
  const [customTargetDraft, setCustomTargetDraft] = useState("");
  const [metaPromptDraft, setMetaPromptDraft] = useState("");
  const [activeTab, setActiveTab] = useState("settings");
  const [transcriptEntries, setTranscriptEntries] = useState([]);
  const [transcriptHasSecondary, setTranscriptHasSecondary] = useState(false);
  const [transcriptTimeMs, setTranscriptTimeMs] = useState(0);
  const [transcriptSearch, setTranscriptSearch] = useState("");
  const targetInputRef = useRef(null);
  const secondaryInputRef = useRef(null);
  const targetBlurTimerRef = useRef(null);
  const secondaryBlurTimerRef = useRef(null);
  const transcriptActiveRef = useRef(null);
  const lastScrolledTranscriptEntryRef = useRef("");
  const latestDraftRef = useRef({
    customTargetDraft: "",
    metaPromptDraft: "",
    llmCustomTarget: "",
    llmMetaPrompt: ""
  });
  const updateSetting = (key, value) => sendMessage("ps:setSetting", { key, value });
  const sendAction = (action, data = {}) => sendMessage("ps:action", { action, ...data });
  const persistDraftSetting = (key, nextValue, savedValue) => {
    const next = String(nextValue || "");
    const saved = String(savedValue || "");
    if (next === saved) return;
    updateSetting(key, next);
  };
  const persistLoginEmailDraft = (nextValue = loginEmailDraft, savedValue = settings == null ? void 0 : settings.loginEmail) => {
    const next = String(nextValue || "").trim();
    const saved = String(savedValue || "").trim();
    if (next === saved) return next;
    updateSetting("loginEmail", next);
    return next;
  };
  const submitLoginAction = (action) => {
    const email = persistLoginEmailDraft();
    sendAction(action, { email });
  };
  const persistLatestDrafts = () => {
    const latest = latestDraftRef.current || {};
    persistDraftSetting("llmCustomTarget", latest.customTargetDraft, latest.llmCustomTarget);
    persistDraftSetting("llmMetaPrompt", latest.metaPromptDraft, latest.llmMetaPrompt);
  };
  useEffect(() => {
    var _a2;
    const handleSettings = (data) => {
      setSettings(data || null);
    };
    const handleTranscript = (data) => {
      if (data && Array.isArray(data.entries)) {
        const sortedEntries = [...data.entries].sort((a, b) => {
          const aStart = Number(a == null ? void 0 : a.s);
          const bStart = Number(b == null ? void 0 : b.s);
          if (Number.isFinite(aStart) && Number.isFinite(bStart) && aStart !== bStart) {
            return aStart - bStart;
          }
          return String((a == null ? void 0 : a.i) || "").localeCompare(String((b == null ? void 0 : b.i) || ""), void 0, { numeric: true });
        });
        const hasSecondaryText = transcriptEntriesHaveSecondary(sortedEntries);
        setTranscriptEntries(sortedEntries);
        setTranscriptHasSecondary(
          typeof data.hasSecondary === "boolean" ? data.hasSecondary && hasSecondaryText : hasSecondaryText
        );
      }
    };
    const handleTranscriptTime = (data) => {
      if (data && typeof data.t === "number") {
        setTranscriptTimeMs(data.t);
      }
    };
    const handleMessage = (event) => {
      const { name, data } = event.detail || {};
      if (name === "ps:settings") {
        handleSettings(data);
      } else if (name === "ps:transcript") {
        handleTranscript(data);
      } else if (name === "ps:transcriptTime") {
        handleTranscriptTime(data);
      }
    };
    if ((_a2 = window.iina) == null ? void 0 : _a2.onMessage) {
      window.iina.onMessage("ps:settings", handleSettings);
      window.iina.onMessage("ps:transcript", handleTranscript);
      window.iina.onMessage("ps:transcriptTime", handleTranscriptTime);
    }
    window.addEventListener("iina.message", handleMessage);
    sendMessage("sidebarReady", {});
    sendMessage("ps:getSettings", {});
    return () => {
      persistLatestDrafts();
      sendMessage("sidebarClosed", {});
      window.removeEventListener("iina.message", handleMessage);
    };
  }, []);
  useEffect(() => {
    setLoginEmailDraft(String((settings == null ? void 0 : settings.loginEmail) || ""));
  }, [settings == null ? void 0 : settings.loginEmail]);
  useEffect(() => {
    setCustomTargetDraft(String((settings == null ? void 0 : settings.llmCustomTarget) || ""));
  }, [settings == null ? void 0 : settings.llmCustomTarget]);
  useEffect(() => {
    setMetaPromptDraft(String((settings == null ? void 0 : settings.llmMetaPrompt) || ""));
  }, [settings == null ? void 0 : settings.llmMetaPrompt]);
  useEffect(() => {
    var _a2, _b2;
    if (activeTab !== "transcript") return;
    const activeNode = transcriptActiveRef.current;
    if (!activeNode) return;
    const entryId = String(((_a2 = activeNode.dataset) == null ? void 0 : _a2.entryId) || "");
    if (!entryId || lastScrolledTranscriptEntryRef.current === entryId) return;
    lastScrolledTranscriptEntryRef.current = entryId;
    const scrollParent = activeNode.parentElement;
    const parentRect = (_b2 = scrollParent == null ? void 0 : scrollParent.getBoundingClientRect) == null ? void 0 : _b2.call(scrollParent);
    const activeRect = activeNode.getBoundingClientRect();
    const isOutOfView = parentRect ? activeRect.top < parentRect.top || activeRect.bottom > parentRect.bottom : true;
    activeNode.scrollIntoView({
      block: "nearest",
      behavior: isOutOfView ? "smooth" : "auto"
    });
  }, [transcriptTimeMs, activeTab, transcriptEntries.length, transcriptSearch]);
  useEffect(() => {
    latestDraftRef.current = {
      customTargetDraft: String(customTargetDraft || ""),
      metaPromptDraft: String(metaPromptDraft || ""),
      llmCustomTarget: String((settings == null ? void 0 : settings.llmCustomTarget) || ""),
      llmMetaPrompt: String((settings == null ? void 0 : settings.llmMetaPrompt) || "")
    };
  }, [customTargetDraft, metaPromptDraft, settings == null ? void 0 : settings.llmCustomTarget, settings == null ? void 0 : settings.llmMetaPrompt]);
  useEffect(() => {
    return () => {
      if (targetBlurTimerRef.current) {
        clearTimeout(targetBlurTimerRef.current);
      }
      if (secondaryBlurTimerRef.current) {
        clearTimeout(secondaryBlurTimerRef.current);
      }
    };
  }, []);
  const allLangOptions = useMemo(() => {
    const langs = (settings == null ? void 0 : settings.googleLangs) || {};
    const presetList = Array.isArray(settings == null ? void 0 : settings.llmTargetPresets) ? settings.llmTargetPresets : [];
    const merged = [];
    Object.entries(langs).forEach(([code, label]) => {
      merged.push({
        kind: "google",
        optionValue: `google:${code}`,
        code,
        label: `${label} (${code})`,
        rawLabel: String(label)
      });
    });
    presetList.forEach((label) => {
      const text = String(label || "").trim();
      if (!text) return;
      merged.push({
        kind: "preset",
        optionValue: `preset:${text}`,
        code: "",
        label: text,
        rawLabel: text
      });
    });
    merged.sort((a, b) => String(a.rawLabel).localeCompare(String(b.rawLabel)));
    const deduped = [];
    const seen = new Set();
    for (const item of merged) {
      const key = String(item.rawLabel || "").toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      deduped.push(item);
    }
    return deduped;
  }, [settings]);
  const selectedTargetDisplay = useMemo(() => getSelectedTargetDisplay(settings, allLangOptions), [allLangOptions, settings]);
  useEffect(() => {
    if (targetInputRef.current && document.activeElement === targetInputRef.current) return;
    setTargetInput(selectedTargetDisplay);
  }, [selectedTargetDisplay]);
  useEffect(() => {
    setSecondaryTargetInput(getLanguageDisplay(settings == null ? void 0 : settings.secondaryTargetLang, allLangOptions));
  }, [allLangOptions, settings == null ? void 0 : settings.secondaryTargetLang]);
  const filteredTargetOptions = useMemo(() => {
    const query = String(targetInput || "").trim().toLowerCase();
    if (!query) return allLangOptions;
    return allLangOptions.filter((item) => {
      return String(item.code || "").toLowerCase().includes(query) || String(item.rawLabel || "").toLowerCase().includes(query) || String(item.label || "").toLowerCase().includes(query);
    });
  }, [allLangOptions, targetInput]);
  const visibleTargetOptions = useMemo(() => filteredTargetOptions.slice(0, 80), [filteredTargetOptions]);
  const filteredSecondaryOptions = useMemo(() => {
    const query = String(secondaryTargetInput || "").trim().toLowerCase();
    if (!query) return allLangOptions;
    return allLangOptions.filter((item) => {
      return String(item.code || "").toLowerCase().includes(query) || String(item.rawLabel || "").toLowerCase().includes(query) || String(item.label || "").toLowerCase().includes(query);
    });
  }, [allLangOptions, secondaryTargetInput]);
  const visibleSecondaryOptions = useMemo(() => filteredSecondaryOptions.slice(0, 80), [filteredSecondaryOptions]);
  const closeTargetMenu = () => {
    setTargetMenuOpen(false);
    setTargetActiveIndex(-1);
  };
  const closeSecondaryMenu = () => {
    setSecondaryMenuOpen(false);
    setSecondaryActiveIndex(-1);
  };
  if (!settings) {
    return React.createElement("div", { className: "ps-sidebar" }, React.createElement("div", { className: "ps-loading-card" }, React.createElement("h2", null, "Polyscript Beta"), React.createElement("p", null, "Loading player settings..."), React.createElement("button", { className: "ps-btn ps-btn-primary", type: "button", onClick: () => sendMessage("ps:getSettings", {}) }, "Refresh")));
  }
  const loggedIn = !!settings.isLoggedIn;
  const subtitleEnabled = !!settings.polyscriptEnabled;
  const translationProvider = String(settings.translationProvider || "google");
  const aiStatus = settings.aiStatus || {};
  const aiState = String(aiStatus.state || "");
  const aiLabel = String(aiStatus.label || "");
  const aiStatusTitle = aiState === "ready" ? "Ready" : aiState === "checking" ? "Checking..." : aiState === "fast_mode" ? "Standard" : aiState === "signin_required" ? "Sign In Required" : aiState === "expired" ? "Session Expired" : "Needs Attention";
  const authFlow = settings.authFlow || {};
  const authMessage = String(authFlow.message || "");
  const authActive = !!authFlow.active;
  const hasApprovalLink = !!String(authFlow.verificationUrl || "").trim();
  const onboardingNote = authMessage || (authActive ? "Approve sign-in from your browser or email to continue." : "Start your free trial, then sign in.");
  const aiSummary = translationProvider === "polyscript" ? aiLabel || aiStatusTitle : "Google translation is ready.";
  const voiceSelectorOptions = Array.isArray((_a = settings.voiceSelector) == null ? void 0 : _a.options) ? settings.voiceSelector.options : [];
  const sentenceResumeValue = settings.sentenceAutoResume ? String(settings.sentenceAutoResumeDelay || 2) : "0";
  const applySentenceResume = (value) => {
    const next = String(value || "0");
    const enabled = next !== "0";
    updateSetting("sentenceAutoResume", enabled);
    if (enabled) {
      updateSetting("sentenceAutoResumeDelay", Number(next));
    }
  };
  const commitTargetValue = (rawValue, { retranslate = true } = {}) => {
    const next = String(rawValue || "").trim();
    if (!next) {
      setTargetInput(selectedTargetDisplay);
      closeTargetMenu();
      return;
    }
    const match = findMatchingTargetOption(allLangOptions, next);
    if ((match == null ? void 0 : match.kind) === "google") {
      setCustomTargetDraft("");
      persistDraftSetting("llmMetaPrompt", metaPromptDraft, settings == null ? void 0 : settings.llmMetaPrompt);
      if (String(settings.llmCustomTarget || "").trim()) {
        updateSetting("llmCustomTarget", "");
      }
      updateSetting("targetLang", match.code);
      setTargetInput(match.rawLabel || match.label || match.code);
      if (retranslate) {
        sendAction("retranslate");
      }
      closeTargetMenu();
      return;
    }
    const customValue = String((match == null ? void 0 : match.rawLabel) || next).trim();
    setCustomTargetDraft(customValue);
    setTargetInput(customValue);
    sendAction("applyLanguageDrafts", {
      llmCustomTarget: customValue,
      llmMetaPrompt: String(metaPromptDraft || ""),
      retranslate
    });
    closeTargetMenu();
  };
  const commitSecondaryTargetValue = (rawValue) => {
    const next = String(rawValue || "").trim();
    if (!next) {
      setSecondaryTargetInput("");
      updateSetting("secondaryTargetLang", "");
      closeSecondaryMenu();
      return;
    }
    const match = findMatchingTargetOption(allLangOptions, next);
    const value = (match == null ? void 0 : match.kind) === "google" ? match.code : String((match == null ? void 0 : match.rawLabel) || next).trim();
    setSecondaryTargetInput((match == null ? void 0 : match.rawLabel) || value);
    updateSetting("secondaryTargetLang", value);
    closeSecondaryMenu();
  };
  return React.createElement("div", { className: "ps-sidebar" }, React.createElement("header", { className: "ps-header" }, React.createElement("div", { className: "ps-brand-row" }, React.createElement("span", { className: "ps-brand-word" }, "Polyscript"), React.createElement("span", { className: "ps-platform-badge" }, "IINA")), React.createElement("h1", null, "Subtitle settings")), React.createElement("div", { className: "ps-tab-bar" }, React.createElement(
    "button",
    {
      className: `ps-tab ${activeTab === "settings" ? "is-active" : ""}`,
      type: "button",
      onClick: () => setActiveTab("settings")
    },
    "Settings"
  ), React.createElement(
    "button",
    {
      className: `ps-tab ${activeTab === "transcript" ? "is-active" : ""}`,
      type: "button",
      onClick: () => {
        setActiveTab("transcript");
        sendMessage("ps:getTranscript", {});
      }
    },
    "Transcript"
  )), activeTab === "settings" ? React.createElement(React.Fragment, null, React.createElement("section", { className: "ps-card ps-quick-card" }, React.createElement("h3", null, "Quick Controls"), React.createElement(
    ToggleRow,
    {
      title: "Polyscript subtitles",
      subtitle: "Show the subtitle overlay in IINA.",
      enabled: subtitleEnabled,
      onToggle: () => updateSetting("polyscriptEnabled", !subtitleEnabled)
    }
  ), React.createElement("div", { className: "ps-quick-actions" }, React.createElement(
    "button",
    {
      className: "ps-btn ps-btn-primary",
      type: "button",
      onClick: () => {
        setActiveTab("transcript");
        sendMessage("ps:getTranscript", {});
      }
    },
    "Open Transcript"
  ), React.createElement("button", { className: "ps-btn ps-btn-green", type: "button", onClick: () => sendAction("restoreLayout") }, "Restore Layout"))), React.createElement("section", { className: "ps-card" }, React.createElement("div", { className: "ps-card-header" }, React.createElement("div", null, React.createElement("h3", null, "Language"), React.createElement("p", { className: "ps-card-note" }, "Search a language or type a custom AI target."))), React.createElement("label", null, "Primary subtitle language"), React.createElement("div", { className: "ps-lang-combo" }, React.createElement(
    "input",
    {
      ref: targetInputRef,
      className: "ps-input",
      value: targetInput,
      onChange: (e) => {
        setTargetInput(e.target.value);
        setTargetMenuOpen(true);
        setTargetActiveIndex(-1);
      },
      onFocus: () => {
        setTargetMenuOpen(true);
        setTargetActiveIndex(-1);
      },
      onBlur: () => {
        if (targetBlurTimerRef.current) {
          clearTimeout(targetBlurTimerRef.current);
        }
        targetBlurTimerRef.current = setTimeout(() => {
          closeTargetMenu();
          commitTargetValue(targetInput);
        }, 120);
      },
      onKeyDown: (e) => {
        if (e.key === "ArrowDown") {
          e.preventDefault();
          setTargetMenuOpen(true);
          setTargetActiveIndex((prev) => Math.min(prev + 1, Math.max(visibleTargetOptions.length - 1, 0)));
          return;
        }
        if (e.key === "ArrowUp") {
          e.preventDefault();
          setTargetMenuOpen(true);
          setTargetActiveIndex((prev) => Math.max(prev - 1, 0));
          return;
        }
        if (e.key === "Enter") {
          e.preventDefault();
          const activeOption = visibleTargetOptions[targetActiveIndex];
          commitTargetValue((activeOption == null ? void 0 : activeOption.rawLabel) || (activeOption == null ? void 0 : activeOption.code) || targetInput);
          return;
        }
        if (e.key === "Escape") {
          e.preventDefault();
          setTargetInput(selectedTargetDisplay);
          closeTargetMenu();
        }
      },
      placeholder: "Search languages or type custom..."
    }
  ), targetMenuOpen && visibleTargetOptions.length ? React.createElement("ul", { className: "ps-lang-combo-list", role: "listbox" }, visibleTargetOptions.map((entry, index) => React.createElement(
    "li",
    {
      key: entry.optionValue,
      className: `ps-lang-combo-item ${index === targetActiveIndex ? "is-active" : ""}`,
      role: "option",
      "aria-selected": index === targetActiveIndex,
      onMouseDown: (e) => {
        e.preventDefault();
        if (targetBlurTimerRef.current) {
          clearTimeout(targetBlurTimerRef.current);
        }
        commitTargetValue(entry.rawLabel || entry.code);
      }
    },
    entry.label
  ))) : null), React.createElement("div", { className: "ps-card-header" }, React.createElement("label", null, "Secondary Subtitle"), React.createElement(
    "button",
    {
      className: "ps-btn ps-btn-compact",
      type: "button",
      onMouseDown: (e) => {
        e.preventDefault();
        if (secondaryBlurTimerRef.current) {
          clearTimeout(secondaryBlurTimerRef.current);
        }
      },
      onClick: () => commitSecondaryTargetValue("")
    },
    "Off"
  )), React.createElement("div", { className: "ps-lang-combo" }, React.createElement(
    "input",
    {
      ref: secondaryInputRef,
      className: "ps-input",
      value: secondaryTargetInput,
      onChange: (e) => {
        setSecondaryTargetInput(e.target.value);
        setSecondaryMenuOpen(true);
        setSecondaryActiveIndex(0);
      },
      onFocus: () => {
        setSecondaryMenuOpen(true);
        setSecondaryActiveIndex(0);
      },
      onBlur: () => {
        secondaryBlurTimerRef.current = setTimeout(() => {
          commitSecondaryTargetValue(secondaryTargetInput);
        }, 120);
      },
      onKeyDown: (e) => {
        if (e.key === "ArrowDown") {
          e.preventDefault();
          setSecondaryMenuOpen(true);
          setSecondaryActiveIndex((index) => Math.min(index + 1, Math.max(visibleSecondaryOptions.length - 1, 0)));
          return;
        }
        if (e.key === "ArrowUp") {
          e.preventDefault();
          setSecondaryActiveIndex((index) => Math.max(index - 1, 0));
          return;
        }
        if (e.key === "Enter") {
          e.preventDefault();
          const activeOption = visibleSecondaryOptions[secondaryActiveIndex];
          commitSecondaryTargetValue((activeOption == null ? void 0 : activeOption.rawLabel) || (activeOption == null ? void 0 : activeOption.code) || secondaryTargetInput);
          return;
        }
        if (e.key === "Escape") {
          e.preventDefault();
          setSecondaryTargetInput(getLanguageDisplay(settings == null ? void 0 : settings.secondaryTargetLang, allLangOptions));
          closeSecondaryMenu();
        }
      },
      placeholder: "Off, or choose another language..."
    }
  ), secondaryMenuOpen && visibleSecondaryOptions.length ? React.createElement("ul", { className: "ps-lang-combo-list", role: "listbox" }, visibleSecondaryOptions.map((entry, index) => React.createElement(
    "li",
    {
      key: `secondary-${entry.optionValue}`,
      className: `ps-lang-combo-item ${index === secondaryActiveIndex ? "is-active" : ""}`,
      role: "option",
      "aria-selected": index === secondaryActiveIndex,
      onMouseDown: (e) => {
        e.preventDefault();
        if (secondaryBlurTimerRef.current) {
          clearTimeout(secondaryBlurTimerRef.current);
        }
        commitSecondaryTargetValue(entry.rawLabel || entry.code);
      }
    },
    entry.label
  ))) : null), React.createElement("label", null, "Meta Prompt"), React.createElement(
    "input",
    {
      className: "ps-input",
      value: metaPromptDraft,
      onChange: (e) => setMetaPromptDraft(e.target.value),
      onBlur: () => {
        persistDraftSetting("llmMetaPrompt", metaPromptDraft, settings == null ? void 0 : settings.llmMetaPrompt);
        commitTargetValue(targetInput || selectedTargetDisplay, { retranslate: true });
      },
      onKeyDown: (e) => {
        if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
          e.preventDefault();
          persistDraftSetting("llmMetaPrompt", metaPromptDraft, settings == null ? void 0 : settings.llmMetaPrompt);
          commitTargetValue(targetInput || selectedTargetDisplay, { retranslate: true });
          return;
        }
        if (e.key === "Enter") {
          e.preventDefault();
          persistDraftSetting("llmMetaPrompt", metaPromptDraft, settings == null ? void 0 : settings.llmMetaPrompt);
          commitTargetValue(targetInput || selectedTargetDisplay, { retranslate: true });
        }
      },
      placeholder: "Optional style or tone guidance"
    }
  )), React.createElement("section", { className: "ps-card" }, React.createElement("h3", null, "Reading & Speech"), React.createElement(
    ToggleRow,
    {
      title: "Transliteration",
      subtitle: "Show transliteration",
      enabled: !!((_b = settings.appearance) == null ? void 0 : _b.showTranslit),
      onToggle: () => {
        var _a2;
        return updateSetting("showTransliteration", !((_a2 = settings.appearance) == null ? void 0 : _a2.showTranslit));
      },
      hint: "T"
    }
  ), React.createElement(
    ToggleRow,
    {
      title: "Segmentation",
      subtitle: "Makes reading easier by dividing unspaced scripts into words",
      enabled: !!settings.segmentationEnabled,
      onToggle: () => updateSetting("segmentationEnabled", !settings.segmentationEnabled),
      hint: "G"
    }
  )), React.createElement("section", { className: "ps-card" }, React.createElement("h3", null, "Voice & Pause"), React.createElement(
    ToggleRow,
    {
      title: "Speaking Mode",
      subtitle: "Read translated subtitles aloud",
      enabled: !!((_c = settings.tts) == null ? void 0 : _c.enabled),
      onToggle: () => {
        var _a2;
        return updateSetting("ttsEnabled", !((_a2 = settings.tts) == null ? void 0 : _a2.enabled));
      },
      hint: "V"
    }
  ), React.createElement(
    ToggleRow,
    {
      title: "Sentence Mode",
      subtitle: "Pause at each subtitle sentence",
      enabled: !!settings.sentenceMode,
      onToggle: () => updateSetting("sentenceMode", !settings.sentenceMode)
    }
  ), React.createElement("label", null, "Voice"), React.createElement(
    "select",
    {
      className: "ps-select",
      value: ((_d = settings.voiceSelector) == null ? void 0 : _d.value) || "auto",
      onChange: (e) => updateSetting("ttsVoiceSelector", e.target.value)
    },
    (() => {
      const grouped = voiceSelectorOptions.reduce((acc, option) => {
        const group = String(option.group || "");
        if (!group) {
          acc.ungrouped.push(option);
        } else {
          if (!acc.groups[group]) acc.groups[group] = [];
          acc.groups[group].push(option);
        }
        return acc;
      }, { ungrouped: [], groups: {} });
      return React.createElement(React.Fragment, null, grouped.ungrouped.map((option) => React.createElement("option", { key: option.value, value: option.value }, option.label)), Object.entries(grouped.groups).map(([groupLabel, options]) => React.createElement("optgroup", { key: groupLabel, label: groupLabel }, options.map((option) => React.createElement("option", { key: option.value, value: option.value }, option.label)))));
    })()
  ), React.createElement("div", { className: "ps-filter-note" }, ((_g = (_f = (_e = settings.voiceSelector) == null ? void 0 : _e.value) == null ? void 0 : _f.startsWith) == null ? void 0 : _g.call(_f, "cloud:")) ? "Using your saved Polyscript cloud voice." : ((_h = settings.voiceSelector) == null ? void 0 : _h.value) === "personal" ? `Using your Mac personal voice for ${((_i = settings.voiceSelector) == null ? void 0 : _i.targetLabel) || "this target"}.` : ((_l = (_k = (_j = settings.voiceSelector) == null ? void 0 : _j.value) == null ? void 0 : _k.startsWith) == null ? void 0 : _l.call(_k, "system:")) ? "Using your selected Mac system voice." : "Using your Mac system voice."), settings.sentenceMode ? React.createElement(React.Fragment, null, React.createElement("label", null, "Sentence Auto Resume"), React.createElement("select", { className: "ps-select", value: sentenceResumeValue, onChange: (e) => applySentenceResume(e.target.value) }, SENTENCE_RESUME_OPTIONS.map((option) => React.createElement("option", { key: option.value, value: option.value }, option.label))), React.createElement(
    ToggleRow,
    {
      title: "Speak On Pause",
      subtitle: "Read the translated line when sentence mode pauses",
      enabled: !!settings.sentenceTtsOnPause,
      onToggle: () => updateSetting("sentenceTtsOnPause", !settings.sentenceTtsOnPause)
    }
  )) : null), React.createElement("section", { className: "ps-card" }, React.createElement("h3", null, "Appearance"), React.createElement("label", null, "Font Size"), React.createElement(
    "select",
    {
      className: "ps-select",
      value: ((_m = settings.appearance) == null ? void 0 : _m.fontSize) || "large",
      onChange: (e) => updateSetting("fontSize", e.target.value)
    },
    React.createElement("option", { value: "small" }, "Small"),
    React.createElement("option", { value: "medium" }, "Medium"),
    React.createElement("option", { value: "large" }, "Large"),
    React.createElement("option", { value: "xl" }, "Extra Large")
  ), React.createElement("label", null, "Background Opacity \u2014 ", Math.round(((_o = (_n = settings.appearance) == null ? void 0 : _n.bgOpacity) != null ? _o : 0.85) * 100), "%"), React.createElement(
    "input",
    {
      className: "ps-input",
      type: "range",
      min: "0",
      max: "1",
      step: "0.05",
      value: (_q = (_p = settings.appearance) == null ? void 0 : _p.bgOpacity) != null ? _q : 0.85,
      onChange: (e) => updateSetting("overlayBgOpacity", parseFloat(e.target.value))
    }
  ), React.createElement("div", { className: "ps-actions ps-actions-single" }, React.createElement("button", { className: "ps-btn", type: "button", onClick: () => sendAction("restoreLayout") }, "Restore Layout"))), React.createElement("section", { className: "ps-account-footer" }, React.createElement("h3", null, "Account"), React.createElement("div", { className: loggedIn ? "ps-account-link is-ready" : "ps-account-link" }, loggedIn ? aiSummary : onboardingNote), loggedIn ? React.createElement("button", { className: "ps-btn ps-btn-compact", type: "button", onClick: () => sendAction("signOut") }, "Sign Out") : React.createElement(React.Fragment, null, React.createElement(
    "input",
    {
      className: "ps-input",
      value: loginEmailDraft,
      onChange: (e) => setLoginEmailDraft(e.target.value),
      onBlur: () => persistLoginEmailDraft(),
      disabled: authActive,
      onKeyDown: (e) => {
        if (e.key === "Enter" && !authActive) {
          submitLoginAction("deviceLoginSaved");
        }
      },
      placeholder: "you@example.com"
    }
  ), React.createElement("div", { className: "ps-actions" }, React.createElement(
    "button",
    {
      className: "ps-btn ps-btn-primary",
      type: "button",
      disabled: authActive,
      onClick: () => submitLoginAction("trialThenSignIn")
    },
    "Start Trial"
  ), React.createElement(
    "button",
    {
      className: "ps-btn",
      type: "button",
      disabled: authActive,
      onClick: () => submitLoginAction("deviceLoginSaved")
    },
    "Sign In"
  )), authActive ? React.createElement("div", { className: "ps-actions" }, React.createElement(
    "button",
    {
      className: "ps-btn",
      type: "button",
      onClick: () => sendAction("openApprovalLink"),
      disabled: !hasApprovalLink
    },
    "Open Approval Link"
  ), React.createElement("button", { className: "ps-btn", type: "button", onClick: () => sendAction("cancelDeviceLogin") }, "Cancel")) : null))) : null, activeTab === "transcript" ? React.createElement(
    TranscriptPanel,
    {
      entries: transcriptEntries,
      timeMs: transcriptTimeMs,
      search: transcriptSearch,
      onSearchChange: setTranscriptSearch,
      activeRef: transcriptActiveRef,
      hasSecondary: transcriptHasSecondary,
      showOriginal: settings.showOriginalTranscript === true,
      onToggleOriginal: () => updateSetting("showOriginalTranscript", settings.showOriginalTranscript !== true)
    }
  ) : null);
};

document.addEventListener("DOMContentLoaded", () => {
  const container = document.getElementById("root");
  const root = createRoot(container);
  root.render(React.createElement(App, null));
});
