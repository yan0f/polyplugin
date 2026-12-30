import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { JSDOM } from "jsdom";

// Expose the bundle's local functions in a fresh sandbox per player.
const runtime = readFileSync("src/index.js", "utf8")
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
      core: { osd: noop }, file: {}, menu: {}, utils: {},
      console: { log(s) { if (s.includes("Polling failed")) throw Error(s); } },
      mpv: { getString: k => props[k], getNumber: k => props[k], set: (k,v) => props[k] = v },
      overlay: { setContent: html => frames.push(html) }
    }
  });
  vm.runInContext(runtime, ctx);
  Object.assign(ctx, {
    polyscriptEnabled: true, usingNativeTargetSubs: true, overlayLoaded: true,
    getSelectedSubTrack: () => ({ id: 1 }), maybeResyncNativeSubtitleVisibility: noop,
    applySubtitleLayout: noop, enqueueWordInfo: noop, fetchTransliterationBatch: noop,
    prefetchUpcomingTransliterations: noop, prefetchExactTimelineTranslations: noop,
    getTtsSettings: () => ({ enabled: false }), getOverlayPositionStyle: () => "",
    sendSidebarMessage: noop, targetLang: "en", secondaryTargetLang: ""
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
  assert.equal(ctx.liveTranscriptEntries.length, 1);
  tick(3);
  tick(3.1, "Hello");
  tick(3.2, "Bye");
  assert.equal(ctx.subtitleChangeSerial, 3);
  assert.equal(ctx.liveTranscriptEntries.length, 3);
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
  test("file cue, transcript and inverse seek with delay " + delay, () => {
    const { ctx, props, tick } = player();
    props["sub-delay"] = delay;
    ctx.subtitleEntries = [{ startMs: 2000, endMs: 3000, content: "Hello" }];
    tick(1.99 + delay, "stale");
    assert.equal(ctx.lastRenderedText, "");
    tick(2 + delay);
    assert.equal(ctx.lastRenderedText, "Hello");
    ctx.emitTranscriptTimePos();
    assert.equal(ctx.lastTranscriptTimePos, 2000);
    tick(3 + delay);
    assert.equal(ctx.lastRenderedText, "");
    ctx.handleTranscriptSeek(2000);
    assert.equal(props["time-pos"], 2 + delay);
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
    resolve("Bonjour");
    await new Promise(setImmediate);
    ctx.runPendingRender();
    tick(1.1, "Hello");
    assert.equal(ctx.lastRenderedSourceText, "Bonjour");
    assert.equal(frames.length, 2);
    assert.equal(ctx.subtitleChangeSerial, 1);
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
  const { ctx, tick, events } = player();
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
  return { window, document, words, cards, open, messages, tick, ctx, events };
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
  assert.deepEqual(messages, ["ps:select", "ps:select", "ps:select"]);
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
  assert.equal(messages.filter(name => name === "ps:tts").length, 1);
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
  words[0].click();
  assert.equal(open().length, 1);
  assert.equal(events.get("videoClick")(), false);
  assert.equal(open().length, 0);
  assert.equal(events.get("videoClick")(), false);
  assert.equal(ctx.subtitleChangeSerial, 1);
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
