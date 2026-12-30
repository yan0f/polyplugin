import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { JSDOM } from "jsdom";

// Expose the bundle's local functions in a fresh sandbox per player.
const runtime = readFileSync("src/settings/languages.js", "utf8") + readFileSync("src/index.js", "utf8")
  .replace(/^\(\(\) => \{/, "").replace(/\}\)\(\);\s*$/, "");
function player() {
  const props = { "time-pos": 0, "sub-delay": 0, "sub-text": "" };
  const frames = [];
  const events = new Map();
  const noop = () => {};
  const ctx = vm.createContext({
    setInterval: noop, setTimeout: noop, clearInterval: noop, clearTimeout: noop,
    iina: {
      input: {
        MOUSE: "left", PRIORITY_HIGH: 100,
        onMouseDown(button, fn, priority) {
          assert.equal(button, "left");
          assert.equal(priority, 100);
          events.set("videoClick", fn);
        }
      },
      event: { on: (name, fn) => events.set(name, fn) }, preferences: { get: noop, set: noop, sync: noop },
      core: { osd: noop, pause: () => { props.pause = "yes"; }, resume: () => { props.pause = "no"; } }, file: {}, menu: {}, utils: {},
      console: { log(s) { if (s.includes("Polling failed")) throw Error(s); } },
      mpv: { getString: k => props[k], getNumber: k => props[k], set: (k,v) => props[k] = v },
      overlay: { setContent: html => frames.push(html) }
    }
  });
  vm.runInContext(runtime, ctx);
  Object.assign(ctx, {
    polyscriptEnabled: true, usingNativeTargetSubs: true, overlayLoaded: true,
    getSelectedSubTrack: () => ({ id: 1 }), maybeResyncNativeSubtitleVisibility: noop,
    enqueueWordInfo: noop, fetchTransliterationBatch: noop,
    prefetchUpcomingTransliterations: noop, prefetchExactTimelineTranslations: noop,
    targetLang: "en", secondaryTargetLang: ""
  });
  function tick(seconds, text = "") {
    props["time-pos"] = seconds;
    props["sub-text"] = text;
    ctx.pollForSubtitleChanges();
  }
  return { ctx, props, frames, tick, events };
}

test("continuous live text renders once, a gap and a quick change start new cues", () => {
  const { ctx, frames, tick } = player();
  for (let i = 0; i < 30; i++) tick(i / 10, "Hello");
  assert.equal(frames.length, 1);
  const cues = new Set([ctx.lastRenderedCueToken]);
  tick(3);
  tick(3.1, "Hello");
  cues.add(ctx.lastRenderedCueToken);
  tick(3.2, "Bye");
  cues.add(ctx.lastRenderedCueToken);
  assert.equal(cues.size, 3);
  assert.match(frames.at(-1), /Bye/);
});

test("seek across 890 cues, gaps, boundaries and overlaps", () => {
  const { ctx } = player();
  const entries = Array.from({ length: 1000 }, (_,i) => ({ startMs: 1000*i, endMs: 1000*i+900 }));
  let reads = 0;
  const tracked = new Proxy(entries, { get(a,k) { reads++; return a[k]; } });
  assert.equal(ctx.findEntryAtTime(tracked, 10050, 900).entry, entries[10]);
  assert.ok(reads < 30);
  assert.equal(ctx.findEntryAtTime(entries, 900000, 10).entry, entries[900]);
  assert.equal(ctx.findEntryAtTime(entries, 10900, 10).index, 11);
  assert.equal(ctx.findEntryAtTime(entries, 999900, 999).index, -1);
  entries[9].endMs = 10500;
  assert.equal(ctx.findEntryAtTime(entries, 10000, 9).entry, entries[10]);
});

for (const delay of [1.5, -0.5, 0]) {
  test("file cue boundaries with delay " + delay, () => {
    const { ctx, props, tick } = player();
    props["sub-delay"] = delay;
    ctx.subtitleEntries = [{ startMs: 2000, endMs: 3000, content: "Hello" }];
    tick(1.99 + delay, "stale");
    assert.equal(ctx.lastRenderedText, "");
    tick(2 + delay);
    assert.equal(ctx.lastRenderedText, "Hello");
    tick(3 + delay);
    assert.equal(ctx.lastRenderedText, "");
  });
}

for (const mode of ["live", "file", "cached"]) {
  test(mode + " primary displays before secondary and updates once", async () => {
    const { ctx, frames, tick } = player();
    ctx.secondaryTargetLang = "fr";
    let resolve;
    ctx.translateText = () => new Promise(done => { resolve = done; });
    if (mode === "file") ctx.subtitleEntries = [{ startMs: 0, endMs: 5000, content: "Hello" }];
    if (mode === "cached") {
      ctx.usingNativeTargetSubs = false;
      ctx.lineTranslationCache.set("Hello", "Hi");
    }
    tick(1, "Hello");
    assert.equal(ctx.lastRenderedText, mode === "cached" ? "Hi" : "Hello");
    assert.equal(ctx.lastRenderedSourceText, "");
    const cue = ctx.lastRenderedCueToken;
    resolve("Bonjour");
    await new Promise(setImmediate);
    ctx.runPendingRender();
    tick(1.1, "Hello");
    assert.equal(ctx.lastRenderedSourceText, "Bonjour");
    assert.equal(frames.length, 2);
    assert.equal(ctx.lastRenderedCueToken, cue);
  });
}

test("late secondary cannot replace the next cue", async () => {
  const { ctx, tick, frames } = player();
  ctx.secondaryTargetLang = "fr";
  const pending = new Map();
  ctx.translateText = text => new Promise(done => pending.set(text, done));
  tick(0, "One");
  tick(0.1, "Two");
  pending.get("One")("Un");
  await new Promise(setImmediate);
  ctx.runPendingRender();
  assert.equal(ctx.lastRenderedText, "Two");
  assert.equal(ctx.lastRenderedSourceText, "");
  assert.equal(frames.length, 2);
});

test("primary translation finishing between polls only renders once", async () => {
  const { ctx, tick, frames } = player();
  ctx.usingNativeTargetSubs = false;
  ctx.translateText = async () => "Hi";
  tick(1, "Hello");
  await new Promise(setImmediate);
  tick(1.1, "Hello");
  ctx.runPendingRender();
  assert.equal(ctx.lastRenderedText, "Hi");
  assert.equal(frames.length, 1);
});

test("paused live cue stays visible without repeating after eight seconds", () => {
  const { ctx, tick, frames } = player();
  tick(1, "Hello");
  ctx.subFirstShownAt -= 9000;
  ctx.mpv.getFlag = () => true;
  tick(1, "Hello");
  assert.equal(ctx.lastRenderedText, "Hello");
  assert.equal(frames.length, 1);
});

function dictionary(t) {
  const { ctx, tick, events, props } = player();
  const dom = new JSDOM("<body></body>", { runScripts: "dangerously" });
  const { window } = dom;
  const { document } = window;
  t.after(() => window.close());
  const messages = [];
  const listeners = new Map();
  const plugin = new Map();
  const noop = () => {};
  Object.assign(ctx.overlay, {
    onMessage: (name, fn) => plugin.set(name, fn),
    simpleMode: noop, show: noop, setOpacity: noop
  });
  Object.assign(ctx, {
    overlayLoaded: false, iinaWindowLoaded: true,
    applyAppearanceSettings: noop, syncNativeSubtitleVisibility: noop
  });
  ctx.ensureOverlayLoaded();
  window.iina = {
    postMessage(name, data) { messages.push(name); plugin.get(name)?.(data); },
    onMessage: (name, fn) => listeners.set(name, fn)
  };
  ctx.overlay.postMessage = (name, data) => listeners.get(name)?.(data);
  ctx.overlay.setContent = html => { document.body.innerHTML = html; };
  ctx.dictCache.set("hello", { translation: "Привет" });
  tick(0, "Hello Hello");
  const words = [...document.querySelectorAll(".ps-word")];
  const cards = [...document.querySelectorAll(".ps-word-container")];
  const open = () => [...document.querySelectorAll("[data-open=true]")];
  assert.equal(cards.length, 2);
  return { window, document, words, cards, open, messages, tick, ctx, events, props };
}

test("same word toggles, another occurrence switches cards without triggering speech", t => {
  const { words, cards, open, messages } = dictionary(t);
  words[0].click();
  assert.deepEqual(open(), [cards[0]]);
  words[0].click();
  assert.deepEqual(open(), []);
  words[0].click();
  words[1].click();
  assert.deepEqual(open(), [cards[1]]);
  assert.deepEqual(messages, ["ps:select", "ps:definitionClosed", "ps:select", "ps:definitionClosed", "ps:select"]);
});

test("inside clicks stay open; backdrop, line, outside, Escape and blur dismiss", t => {
  const { window, document, words, cards, open, messages } = dictionary(t);
  words[0].click();
  document.querySelector(".ps-dict-translation").click();
  assert.deepEqual(open(), [cards[0]]);
  document.querySelector(".ps-backdrop").click();
  assert.deepEqual(open(), []);
  for (const dismiss of [
    () => document.body.click(),
    () => document.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape" })),
    () => window.dispatchEvent(new window.Event("blur")),
    () => document.querySelector(".ps-line").click()
  ]) {
    words[0].click();
    assert.equal(open().length, 1);
    dismiss();
    assert.deepEqual(open(), []);
  }
  assert.equal(messages.filter(name => name === "ps:pronounce").length, 0);
});

test("leave timer cancels on re-entry and cannot close a different card", async t => {
  const { window, cards, words, open, tick } = dictionary(t);
  const timers = new Map();
  window.setTimeout = (fn, ms) => { timers.set(fn, ms); return fn; };
  window.clearTimeout = id => timers.delete(id);
  const mouse = (i, event) => cards[i].dispatchEvent(new window.MouseEvent(event));
  mouse(0, "mouseenter");
  assert.deepEqual(open(), []);
  words[0].click();
  mouse(0, "mouseleave");
  assert.deepEqual([...timers.values()], [900]);
  mouse(0, "mouseenter");
  assert.equal(timers.size, 0);
  mouse(0, "mouseleave");
  words[1].click();
  assert.equal(timers.size, 0);
  mouse(1, "mouseleave");
  for (const close of timers.keys()) close();
  assert.deepEqual(open(), []);
  words[0].click();
  tick(1, "Next");
  await Promise.resolve();
  assert.equal(window.document._psCloseCard, undefined);
  assert.deepEqual(open(), []);
});

test("native video click closes the card without consuming the player action", t => {
  const { words, open, events, ctx } = dictionary(t);
  const cue = ctx.lastRenderedCueToken;
  words[0].click();
  assert.equal(open().length, 1);
  assert.equal(events.get("videoClick")(), false);
  assert.equal(open().length, 0);
  assert.equal(events.get("videoClick")(), false);
  assert.equal(ctx.lastRenderedCueToken, cue);
});

test("resuming playback closes a card even when the subtitle stays the same", t => {
  const { words, open, events, ctx } = dictionary(t);
  const pauseChanged = events.get("mpv.pause.changed");
  words[0].click();
  ctx.mpv.getFlag = () => true;
  pauseChanged();
  assert.equal(open().length, 1);
  ctx.mpv.getFlag = () => false;
  pauseChanged();
  assert.equal(open().length, 0);
  words[0].click();
  assert.equal(open().length, 1);
  pauseChanged();
  assert.equal(open().length, 0);
});

test("dictionary links open their own destination without a line click or video dismissal", t => {
  const { ctx, words, document, window, events, messages, open } = dictionary(t);
  const opened = [];
  ctx.utils.exec = async (command, args) => opened.push([command, ...args]);
  words[0].click();
  const links = [...document.querySelectorAll("[data-open=true] .ps-dict-link")];
  assert.deepEqual(links.map(a => a.textContent), ["Google Translate", "Search"]);
  for (const link of links) {
    assert.ok(link.hasAttribute("data-clickable"));
    link.dispatchEvent(new window.MouseEvent("mouseover", { bubbles: true }));
    events.get("videoClick")();
    assert.equal(open().length, 1);
    const click = new window.MouseEvent("click", { bubbles: true, cancelable: true });
    link.dispatchEvent(click);
    assert.ok(click.defaultPrevented);
    assert.deepEqual(opened.at(-1), ["/usr/bin/open", link.href]);
  }
  assert.deepEqual(messages, ["ps:select", "ps:lookup", "ps:lookup"]);
  window.iina.postMessage("ps:lookup", { label: "other", href: "file:///tmp" });
  assert.equal(opened.length, 2);
});

test("wheel and trackpad input reach native scrolling over every dictionary element", t => {
  const { words, window, document, open, messages } = dictionary(t);
  const tooltip = document.querySelector(".ps-tooltip");
  tooltip.querySelector(".ps-dict-translation").textContent = "Long definition ".repeat(200);
  words[0].click();
  let escaped = false;
  document.addEventListener("wheel", () => { escaped = true; });
  for (const element of [tooltip, ...tooltip.querySelectorAll("*")]) {
    assert.ok(Object.hasOwn(element.dataset, "clickable"), element.className);
    for (const [deltaMode, deltaY] of [[0, 0.75], [0, -2.5], [1, 3], [1, -3]]) {
      const wheel = new window.WheelEvent("wheel", { bubbles: true, cancelable: true, deltaMode, deltaY });
      element.dispatchEvent(wheel);
      assert.equal(wheel.defaultPrevented, false);
    }
  }
  assert.equal(escaped, false);
  assert.equal(open().length, 1);
  assert.deepEqual(messages, ["ps:select"]);
});

test("IINA appearance follows player changes without replacing the current subtitle", () => {
  const { ctx, props, events, tick, frames } = player();
  Object.assign(props, {
    "sub-font": "Helvetica Neue", "sub-font-size": 36, "sub-scale": 1.5,
    "sub-scale-by-window": "yes", "sub-color": "#80123456", "sub-bold": "yes",
    "sub-italic": "yes", "sub-outline-size": 1.8, "sub-outline-color": "#FF000000",
    "sub-shadow-offset": 3.6, "sub-shadow-color": "#80000000",
    "sub-border-style": "outline-and-shadow", "sub-back-color": "#8000FF00",
    "sub-pos": 90, "sub-margin-y": 36, "sub-align-y": "bottom"
  });
  let css;
  ctx.overlay.setStyle = value => { css = value; };
  ctx.applyAppearanceSettings();
  tick(0, "Test");
  assert.match(css, /font-family: "Helvetica Neue"/);
  assert.match(css, /font-size: 7.5vh/);
  assert.match(css, /font-size: 3vh/);
  assert.match(css, /font-size: 0.82em/);
  assert.match(css, /font-weight: 700/);
  assert.match(css, /font-style: italic/);
  assert.match(css, /color: #12345680/);
  assert.match(css, /text-stroke: 0.5vh #000000FF/);
  assert.match(css, /stroke-linejoin: round/);
  assert.match(css, /stroke-miterlimit: 1/);
  assert.match(css, /text-shadow: 0.5vh 0.5vh 0 #00000080/);
  assert.match(css, /bottom:calc\(10vh \+ 5vh\)/);
  assert.match(css, /\.ps-backdrop \{\s+background: transparent/);
  props["sub-scale-by-window"] = "no";
  props["sub-pos"] = 100;
  props["sub-font"] = "Georgia";
  props["sub-border-style"] = "background-box";
  events.get("mpv.sub-font.changed")();
  assert.match(css, /font-family: "Georgia"/);
  assert.match(css, /font-size: 54px/);
  assert.match(css, /background: #00FF0080/);
  assert.match(css, /bottom:calc\(0vh \+ 36px\)/);
  props["sub-scale"] = 2;
  events.get("mpv.sub-scale.changed")();
  assert.match(css, /font-size: 72px/);
  assert.equal(frames.length, 1);
});

test("native visibility is restored without modifying the player's style or position", () => {
  const { ctx, props } = player();
  props["secondary-sid"] = "2";
  Object.assign(props, {
    "sub-visibility": "yes", "secondary-sub-visibility": "no",
    "sub-font-size": 40, "sub-pos": 95, "sub-color": "#FFFFFFFF",
    "sub-back-color": "#AF000000", "sub-outline-size": 2
  });
  const expected = { ...props };
  ctx.syncNativeSubtitleVisibility();
  assert.equal(props["sub-visibility"], "no");
  props["sub-color"] = expected["sub-color"] = "#FFFF0000";
  ctx.overlay.setStyle = () => {};
  ctx.applyAppearanceSettings();
  ctx.syncNativeSubtitleVisibility();
  ctx.polyscriptEnabled = false;
  ctx.syncNativeSubtitleVisibility();
  assert.deepEqual(props, expected);
});

test("missing player options inherit the document font size and invalid CSS input is ignored", () => {
  const { ctx, props } = player();
  let css;
  ctx.overlay.setStyle = value => { css = value; };
  ctx.applyAppearanceSettings();
  assert.match(css, /font-size: inherit/);
  assert.match(css, /background: transparent/);
  props["sub-font-size"] = 30;
  props["sub-font"] = 'bad`font';
  props["sub-color"] = "0.5/1/0/0.75";
  ctx.applyAppearanceSettings();
  assert.doesNotMatch(css, /bad`font/);
  assert.match(css, /rgba\(128, 255, 0, 0.75\)/);
});

test("the built-in settings page loads the manifest defaults and saves typed values", async () => {
  const manifest = JSON.parse(readFileSync("Info.json", "utf8"));
  assert.ok(!Object.keys(manifest.preferenceDefaults).some(key => key.startsWith("overlay")));
  assert.equal(manifest.sidebarTab.name, "Polyscript");
  assert.equal(manifest.preferencesPage, "dist/settings/index.html");
  assert.deepEqual(manifest.allowedDomains, ["translate.googleapis.com"]);
  const values = { ...manifest.preferenceDefaults };
  const dom = await JSDOM.fromFile("src/settings/index.html", {
    runScripts: "dangerously", resources: "usable",
    beforeParse(window) {
      window.iina = { preferences: {
        get: (name, callback) => callback(values[name]),
        set: (name, value) => { values[name] = value; }
      }};
    }
  });
  const { window } = dom;
  try {
    await new Promise(resolve => window.addEventListener("load", resolve, { once: true }));
    const fields = window.document.querySelector("form").elements;
    for (const field of fields) {
      if (field.name) assert.ok(field.name in values, field.name);
    }
    assert.equal(fields.targetLang.value, "en");
    assert.equal(fields.sentenceMode.checked, false);
    function change(field, value) {
      if (field.type === "checkbox") field.checked = value;
      else field.value = value;
      field.dispatchEvent(new window.Event("change", { bubbles: true }));
    }
    change(fields.targetLang, "ru");
    change(fields.sentenceAutoResumeDelay, "3.5");
    change(fields.sentenceMode, true);
    assert.equal(values.targetLang, "ru");
    assert.equal(values.sentenceAutoResumeDelay, 3.5);
    assert.equal(values.sentenceMode, true);
    assert.ok(values.settingsRevision > 0);
  } finally {
    window.close();
  }
});

test("players apply preferences once per revision and only retranslate for a primary change", () => {
  const { ctx } = player();
  const values = JSON.parse(readFileSync("Info.json", "utf8")).preferenceDefaults;
  ctx.iina.preferences.get = key => values[key];
  ctx.iina.overlay.setStyle = () => {};
  let jobs = 0;
  Object.assign(ctx, {
    iinaWindowLoaded: true, buildMenu() {}, translateCurrentSubtitleFile() { jobs++; }
  });
  Object.assign(values, { settingsRevision: 1, targetLang: "ru", secondaryTargetLang: "de",
    segmentationEnabled: false, sentenceMode: true });
  ctx.refreshPluginSettings();
  ctx.refreshPluginSettings();
  assert.equal(ctx.targetLang, "ru");
  assert.equal(ctx.secondaryTargetLang, "de");
  assert.equal(ctx.segmentationEnabledSetting, false);
  assert.equal(ctx.sentenceMode, true);
  assert.equal(jobs, 1);
  Object.assign(values, { settingsRevision: 2, secondaryTargetLang: "", showSourceSubtitles: true });
  ctx.refreshPluginSettings();
  assert.equal(ctx.showSourceSubtitles, true);
  assert.equal(ctx.secondaryTargetLang, "");
  assert.equal(jobs, 1);
});

test("sidebar and Settings share the form and synchronize changes in both directions", async () => {
  const { ctx } = player();
  const manifest = JSON.parse(readFileSync("Info.json", "utf8"));
  const values = manifest.preferenceDefaults;
  const handlers = {}, listeners = {};
  const prefs = ctx.iina.preferences;
  prefs.get = name => values[name];
  prefs.set = (key, value) => { values[key] = value; };
  ctx.iina.overlay.setStyle = () => {};
  Object.assign(ctx, {
    iinaWindowLoaded: true, buildMenu() {}, translateCurrentSubtitleFile() {},
    sidebar: {
      loadFile(path) {
        assert.equal(path, manifest.preferencesPage);
        // IINA clears its message hub whenever the sidebar navigates.
        for (const name of Object.keys(handlers)) delete handlers[name];
      },
      onMessage(name, fn) { handlers[name] = fn; },
      postMessage(name, data) { listeners[name](structuredClone(data)); }
    }
  });
  ctx.setupSettingsSidebar();
  assert.equal(typeof handlers["ps:getSettings"], "function");
  assert.equal(typeof handlers["ps:setSetting"], "function");
  let refresh;
  async function openForm(bridge) {
    const dom = await JSDOM.fromFile("src/settings/index.html", {
      runScripts: "dangerously", resources: "usable",
      beforeParse(window) {
        window.iina = bridge;
        window.setInterval = fn => { refresh = fn; };
      }
    });
    await new Promise(resolve => dom.window.addEventListener("load", resolve, { once: true }));
    return dom.window;
  }
  const settings = await openForm({ preferences: {
    get: (name, callback) => callback(structuredClone(values[name])), set: prefs.set
  }});
  const sidebar = await openForm({
    onMessage(name, fn) { listeners[name] = fn; },
    postMessage(name, data) { handlers[name](structuredClone(data)); }
  });
  try {
    const panel = sidebar.document.forms[0].elements;
    const page = settings.document.forms[0].elements;
    for (const field of panel) {
      if (!field.name) continue;
      assert.equal(field.disabled, false);
      assert.equal(field.value, page[field.name].value, field.name);
      assert.equal(field.checked, page[field.name].checked, field.name);
    }
    panel.targetLang.value = "ru";
    panel.targetLang.dispatchEvent(new sidebar.Event("change", { bubbles: true }));
    await refresh();
    assert.equal(page.targetLang.value, "ru");
    assert.equal(ctx.targetLang, "ru");
    panel.sentenceAutoResumeDelay.value = "4.5";
    panel.sentenceAutoResumeDelay.dispatchEvent(new sidebar.Event("input", { bubbles: true }));
    page.sentenceMode.click();
    ctx.refreshPluginSettings();
    assert.equal(panel.sentenceMode.checked, true);
    assert.equal(panel.sentenceAutoResumeDelay.value, "4.5");
    ctx.toggleSentenceModeSimple();
    await refresh();
    assert.equal(page.sentenceMode.checked, false);
    assert.equal(panel.sentenceMode.checked, false);
    handlers["ps:setSetting"]({ key: "unknown", value: 1 });
    assert.equal(values.unknown, undefined);
  } finally {
    sidebar.close();
    settings.close();
  }
});

test("subtitle and dictionary readings pronounce the original word without toggling the card", async t => {
  const { ctx, tick, document, open, messages } = dictionary(t);
  const calls = [], deleted = [];
  ctx.targetLang = "ru";
  ctx.http = { download: async (url, path) => calls.push([url, path]) };
  ctx.utils.resolvePath = path => path.replace("@tmp", "/tmp");
  ctx.utils.exec = async (command, args) => {
    calls.push([command, args[0]]);
    return { status: 0 };
  };
  ctx.file.exists = () => true;
  ctx.file.delete = path => deleted.push(path);
  ctx.dictCache.set("кот", {translit: "kot", translation: "cat"});
  ctx.translitCache.set("кот", "kot");
  tick(1, "Кот");
  const reading = document.querySelector("rt > button.ps-speaker[data-clickable]");
  assert.ok(reading);
  reading.click();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(messages, ["ps:pronounce"]);
  assert.equal(open().length, 0);
  const url = new URL(calls[0][0]);
  assert.equal(url.searchParams.get("q"), "Кот");
  assert.equal(url.searchParams.get("tl"), "ru");
  assert.deepEqual(calls[1], ["/usr/bin/afplay", calls[0][1].replace("@tmp", "/tmp")]);
  assert.deepEqual(deleted, [calls[0][1]]);
  document.querySelector(".ps-word").click();
  document.querySelector(".ps-dict-translit").click();
  assert.equal(calls.length, 2);
  document.querySelector(".ps-dict-translit .ps-speaker").click();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(open().length, 1);
  assert.deepEqual(messages, ["ps:pronounce", "ps:select", "ps:pronounce"]);
  assert.equal(deleted.length, 2);
});

test("only the speaker requests audio, with one button per multi-character word", t => {
  const { ctx, document, tick, messages } = dictionary(t);
  const ruby = ctx.buildWordRubyHtml("你好", [{t: "你", r: "nǐ"}, {t: "好", r: "hǎo"}]);
  const container = document.createElement("span");
  container.innerHTML = ruby;
  assert.equal(container.querySelectorAll(".ps-speaker").length, 1);
  assert.ok(container.querySelector("ruby:last-child rt button"));
  ctx.translitCache.set("кот", "kot");
  tick(1, "Кот");
  document.querySelector("rt").click();
  document.querySelector(".ps-line").click();
  assert.ok(!messages.includes("ps:pronounce"));
});

test("unavailable Google audio shows a notice without starting a local voice", async () => {
  const { ctx } = player();
  const notices = [];
  ctx.core.osd = message => notices.push(message);
  ctx.file.exists = () => false;
  ctx.http = { download: async () => { throw Error("offline"); } };
  await Promise.all(["first", "second"].map(text => ctx.pronounceReading(text)));
  assert.deepEqual(notices, ["Pronunciation unavailable"]);
});

test("definitions and lookup links omit Unicode punctuation without changing subtitles", async () => {
  const { ctx, tick, frames } = player();
  const requests = [];
  ctx.http = { get: async url => {
    requests.push(new URL(url).searchParams.get("q"));
    return { data: [] };
  }};
  await ctx.fetchWordInfo("—«What?!»…");
  await ctx.fetchWordInfo("What,");
  await ctx.fetchWordInfo("「猫。」");
  await ctx.fetchWordInfo("…?!—");
  assert.deepEqual(requests, ["what", "猫"]);
  assert.equal(ctx.buildLookupLinks("…?!").length, 0);
  const links = ctx.buildLookupLinks("—«What?!»…");
  const search = links.find(link => link.label === "Search");
  assert.equal(new URL(search.href).searchParams.get("q"), "define What");
  tick(0, "—«What?!»…");
  assert.match(frames.at(-1), /—«What\?!»…/);
});

test("opening a definition pauses once, cancels sentence resume and shows the selected IINA text", t => {
  const { ctx, props, words, document, open, events } = dictionary(t);
  Object.assign(props, {pause: "no", "secondary-sid": "2", "secondary-sub-text": "Привет, мир!"});
  const secondary = () => document.querySelector(".ps-definition-subtitle");
  assert.equal(secondary(), null);
  let pauses = 0;
  ctx.core.pause = () => { pauses++; props.pause = "yes"; };
  ctx.sentenceResumeTimer = 73;
  ctx.sentencePausedByPlugin = true;
  words[0].click();
  assert.equal(pauses, 1);
  assert.equal(ctx.sentenceResumeTimer, null);
  assert.equal(ctx.sentencePausedByPlugin, false);
  assert.equal(secondary().textContent, "Привет, мир!");
  assert.ok(secondary().classList.contains("ps-line-source"));
  words[1].click();
  assert.equal(pauses, 1);
  assert.equal(document.querySelectorAll(".ps-line-source").length, 1);
  props["secondary-sub-text"] = "Новая строка";
  events.get("mpv.secondary-sub-text.changed")();
  assert.equal(secondary().textContent, "Новая строка");
  words[1].click();
  assert.equal(secondary(), null);
  assert.equal(props.pause, "no");
  words[0].click();
  props.pause = "no";
  events.get("mpv.pause.changed")();
  assert.equal(secondary(), null);
  assert.equal(open().length, 0);
  assert.equal(props["secondary-sid"], "2");
});

test("IINA secondary temporarily replaces the plugin line and survives late renders", t => {
  const { ctx, props, document, open, events } = dictionary(t);
  ctx.renderSubtitleOverlay("Hello Hello", "Bonjour");
  const regular = document.querySelector(".ps-line-source");
  const extra = () => document.querySelector(".ps-definition-subtitle");
  Object.assign(props, {pause: "yes", "secondary-sid": "no", "secondary-sub-text": "Stale"});
  ctx.core.pause = () => assert.fail("already paused");
  document.querySelector(".ps-word").click();
  assert.equal(extra(), null);
  assert.equal(regular.style.display, "");
  props["secondary-sid"] = "3";
  props["secondary-sub-text"] = "<i>Привет</i>\\Nмир";
  events.get("mpv.secondary-sid.changed")();
  assert.equal(extra().textContent, "Привет\nмир");
  assert.equal(extra().querySelector("i").textContent, "Привет");
  assert.equal(regular.style.display, "none");
  ctx.renderSubtitleOverlay("Hello Hello", "Salut");
  assert.equal(open().length, 1);
  props["secondary-sub-text"] = "";
  events.get("mpv.secondary-sub-text.changed")();
  assert.equal(extra(), null);
  assert.equal(regular.style.display, "");
  props["secondary-sub-text"] = "Hello Hello";
  events.get("mpv.secondary-sub-text.changed")();
  assert.equal(extra(), null);
  document.body.click();
  ctx.runPendingRender();
  assert.equal(document.querySelector(".ps-line-source").textContent, "Salut");
});

test("IINA track selection survives overlay visibility changes", () => {
  const { ctx, props } = player();
  Object.assign(props, {"secondary-sid": "2", "secondary-sub-visibility": "yes"});
  ctx.syncNativeSubtitleVisibility();
  assert.equal(props["secondary-sid"], "2");
  assert.equal(props["secondary-sub-visibility"], "no");
  ctx.polyscriptEnabled = false;
  ctx.syncNativeSubtitleVisibility();
  assert.equal(props["secondary-sid"], "2");
  assert.equal(props["secondary-sub-visibility"], "yes");
});

test("automatic primary selection leaves the IINA secondary track alone", () => {
  const { ctx, props } = player();
  props["secondary-sid"] = "2";
  ctx.listSubtitleTracks = () => [{id: 2, lang: "en"}, {id: 1, lang: "fr"}];
  assert.equal(ctx.findNativeTargetTrack("en"), null);
  assert.deepEqual(ctx.getAutoSelectableSourceTracks().map(t => t.id), [1]);
});

test("only clicking the word with the open card resumes playback", t => {
  const { ctx, words, props, document, window, events, open } = dictionary(t);
  let resumes = 0;
  ctx.core.resume = () => { resumes++; props.pause = "no"; };
  for (const dismiss of [
    () => document.body.click(),
    () => window.dispatchEvent(new window.Event("blur")),
    () => document.dispatchEvent(new window.KeyboardEvent("keydown", {key: "Escape"})),
    () => events.get("videoClick")()
  ]) {
    words[0].click();
    dismiss();
    assert.equal(open().length, 0);
    assert.equal(props.pause, "yes");
  }
  words[0].click();
  words[1].click();
  assert.equal(resumes, 0);
  words[1].click();
  assert.equal(resumes, 1);
  assert.equal(props.pause, "no");
  assert.equal(open().length, 0);
});

test("the separate source file follows secondary delay within a single paused primary cue", () => {
  const { ctx, props, events, tick, frames } = player();
  ctx.showSourceSubtitles = true;
  ctx.subtitleEntries = [{ startMs: 1000, endMs: 6000, content: "Primary" }];
  ctx.sourceSubtitleEntries = [
    { startMs: 1000, endMs: 2000, content: "First" },
    { startMs: 2000, endMs: 3000, content: "Second" }
  ];
  props["sub-delay"] = 1;
  props["secondary-sub-delay"] = 0;
  ctx.mpv.getFlag = () => true;
  tick(2.5);
  assert.equal(ctx.lastRenderedSourceText, "Second");
  const token = ctx.lastRenderedCueToken;
  for (const [delay, line] of [[0.5, "Second"], [0.501, "First"], [2, ""], [-0.499, "Second"], [-0.5, ""]]) {
    props["secondary-sub-delay"] = delay;
    events.get("mpv.secondary-sub-delay.changed")();
    assert.equal(ctx.lastRenderedText, "Primary");
    assert.equal(ctx.lastRenderedCueToken, token);
    assert.equal(ctx.lastRenderedSourceText, line);
  }
  assert.equal(frames.length, 5);
  tick(3.1);
  assert.equal(frames.length, 5);
});

test("secondary file advances independently and translated pairs retain primary timing", () => {
  const { ctx, props, tick } = player();
  ctx.showSourceSubtitles = true;
  props["secondary-sub-delay"] = 1;
  ctx.subtitleEntries = [{ startMs: 0, endMs: 5000, content: "Main", sourceContent: "" }];
  ctx.sourceSubtitleEntries = [
    { startMs: 0, endMs: 1000, content: "One" },
    { startMs: 1000, endMs: 2000, content: "Two" }
  ];
  tick(1.999);
  assert.equal(ctx.lastRenderedSourceText, "One");
  ctx.scheduleRender(ctx.lastRenderedText);
  tick(2);
  ctx.runPendingRender();
  assert.equal(ctx.lastRenderedSourceText, "Two");
  tick(3);
  assert.equal(ctx.lastRenderedSourceText, "");
  ctx.usingFullFileTranslation = true;
  tick(3.1);
  assert.equal(ctx.lastRenderedSourceText, "One");
});

test("IINA already applies secondary delay to definition text, even while paused", t => {
  const { props, words, document, events, open } = dictionary(t);
  Object.assign(props, { "secondary-sid": "2", "sub-delay": 1, "secondary-sub-delay": 0.85,
    "secondary-sub-text": "Uno", "time-pos": 1.72 });
  words[0].click();
  const line = () => document.querySelector(".ps-definition-subtitle")?.textContent;
  assert.equal(line(), "Uno");
  props["secondary-sub-delay"] = 0;
  props["secondary-sub-text"] = "Dos";
  events.get("mpv.secondary-sub-delay.changed")();
  assert.equal(line(), "Dos");
  props["secondary-sub-delay"] = 2.5;
  props["secondary-sub-text"] = "";
  events.get("mpv.secondary-sub-delay.changed")();
  assert.equal(line(), undefined);
  assert.equal(open().length, 1);
  assert.equal(props.pause, "yes");
});

test("a custom secondary position updates the definition line only", () => {
  const {ctx, props, events} = player();
  let css;
  ctx.overlay.setStyle = value => { css = value; };
  props["secondary-sub-pos"] = 24;
  events.get("mpv.secondary-sub-pos.changed")();
  assert.match(css, /\.ps-definition-subtitle \{ position:fixed; top:24vh;/);
  props["secondary-sub-pos"] = 0;
  events.get("mpv.secondary-sub-pos.changed")();
  assert.match(css, /\.ps-definition-subtitle \{\s*\}/);
});
