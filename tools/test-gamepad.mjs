import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");

function createStorageMock(initial = {}) {
  const map = new Map(Object.entries(initial).map(([k, v]) => [k, String(v)]));
  return {
    get length() {
      return map.size;
    },
    key: (i) => Array.from(map.keys())[i] ?? null,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(String(k), String(v)),
    removeItem: (k) => map.delete(k),
  };
}

class MockElement {
  constructor(tagName, attrs = {}) {
    this.tagName = tagName.toUpperCase();
    this.nodeType = 1;
    this.attributes = new Map();
    this.children = [];
    this.parentElement = null;
    this.dataset = {};
    this.hidden = false;
    this.disabled = false;
    this.open = false;
    this._listeners = new Map();
    this._classes = new Set();
    this._visible = true;
    this.textContent = "";
    this.clicks = 0;
    this.blurs = 0;
    this.focusCalls = 0;
    this._ownerDoc = null;

    this.classList = {
      add: (...names) => names.forEach((n) => this._classes.add(n)),
      remove: (...names) => names.forEach((n) => this._classes.delete(n)),
      toggle: (n, force) => {
        if (force === undefined) {
          if (this._classes.has(n)) {
            this._classes.delete(n);
            return false;
          }
          this._classes.add(n);
          return true;
        }
        if (force) this._classes.add(n);
        else this._classes.delete(n);
        return Boolean(force);
      },
      contains: (n) => this._classes.has(n),
    };

    for (const [k, v] of Object.entries(attrs)) {
      if (k === "class") {
        String(v)
          .split(/\s+/)
          .filter(Boolean)
          .forEach((c) => this._classes.add(c));
      } else if (k === "hidden") {
        this.hidden = Boolean(v);
        if (v) this.attributes.set("hidden", "");
      } else if (k === "disabled") {
        this.disabled = Boolean(v);
        if (v) this.attributes.set("disabled", "");
      } else if (k === "open") {
        this.open = Boolean(v);
        if (v) this.attributes.set("open", "");
      } else if (k === "visible") {
        this._visible = Boolean(v);
      } else if (k === "text") {
        this.textContent = String(v);
      } else {
        this.setAttribute(k, String(v));
      }
    }
  }

  appendChild(child) {
    if (child.parentElement) {
      const idx = child.parentElement.children.indexOf(child);
      if (idx !== -1) child.parentElement.children.splice(idx, 1);
    }
    child.parentElement = this;
    child._setDoc(this._ownerDoc);
    this.children.push(child);
    return child;
  }

  remove() {
    if (!this.parentElement) return;
    const idx = this.parentElement.children.indexOf(this);
    if (idx !== -1) this.parentElement.children.splice(idx, 1);
    this.parentElement = null;
  }

  _setDoc(doc) {
    this._ownerDoc = doc;
    for (const c of this.children) c._setDoc(doc);
  }

  setAttribute(name, value) {
    this.attributes.set(name, String(value));
    if (name === "open") this.open = true;
    if (name === "hidden") this.hidden = true;
    if (name === "disabled") this.disabled = true;
    if (name.startsWith("data-")) {
      const camel = name
        .slice(5)
        .replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
      this.dataset[camel] = String(value);
    }
  }

  getAttribute(name) {
    if (name === "open")
      return this.open ? (this.attributes.get("open") ?? "") : null;
    if (name === "hidden") return this.hidden ? "" : null;
    if (name === "disabled") return this.disabled ? "" : null;
    if (name.startsWith("data-")) {
      const camel = name
        .slice(5)
        .replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
      if (camel in this.dataset) return String(this.dataset[camel]);
    }
    return this.attributes.has(name) ? this.attributes.get(name) : null;
  }

  hasAttribute(name) {
    return this.getAttribute(name) !== null;
  }

  removeAttribute(name) {
    this.attributes.delete(name);
    if (name === "open") this.open = false;
    if (name === "hidden") this.hidden = false;
    if (name === "disabled") this.disabled = false;
    if (name.startsWith("data-")) {
      const camel = name
        .slice(5)
        .replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
      delete this.dataset[camel];
    }
  }

  contains(other) {
    let cur = other;
    while (cur) {
      if (cur === this) return true;
      cur = cur.parentElement;
    }
    return false;
  }

  matches(selectorList) {
    const parts = selectorList
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    return parts.some((sel) => matchSingleSelector(this, sel));
  }

  closest(selectorList) {
    let cur = this;
    while (cur) {
      if (cur.matches(selectorList)) return cur;
      cur = cur.parentElement;
    }
    return null;
  }

  querySelectorAll(selectorList) {
    const results = [];
    const visit = (node) => {
      for (const child of node.children) {
        if (child.matches(selectorList)) results.push(child);
        visit(child);
      }
    };
    visit(this);
    return results;
  }

  querySelector(selectorList) {
    return this.querySelectorAll(selectorList)[0] || null;
  }

  getClientRects() {
    if (!this._visible || this.hidden) return [];
    let cur = this.parentElement;
    while (cur) {
      if (!cur._visible || cur.hidden) return [];
      cur = cur.parentElement;
    }
    return [{ left: 0, top: 0, width: 100, height: 24 }];
  }

  focus() {
    this.focusCalls += 1;
    if (this._ownerDoc) {
      this._ownerDoc.activeElement = this;
    }
  }

  blur() {
    this.blurs += 1;
    if (this._ownerDoc && this._ownerDoc.activeElement === this) {
      this._ownerDoc.activeElement = this._ownerDoc.body;
    }
  }

  click() {
    this.clicks += 1;
    this.dispatchEvent(new Event("click", { bubbles: true, cancelable: true }));
  }

  showModal() {
    this.setAttribute("open", "");
  }

  close() {
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  }

  addEventListener(type, fn) {
    if (!this._listeners.has(type)) this._listeners.set(type, new Set());
    this._listeners.get(type).add(fn);
  }

  removeEventListener(type, fn) {
    this._listeners.get(type)?.delete(fn);
  }

  dispatchEvent(event) {
    const set = this._listeners.get(event.type);
    if (set) {
      for (const fn of [...set]) {
        fn.call(this, event);
      }
    }
    if (event.bubbles && this.parentElement) {
      this.parentElement.dispatchEvent(event);
    }
    return true;
  }
}

function matchSingleSelector(el, rawSel) {
  // Handle simple descendant/child combinators used in tests and gamepad-nav.js
  if (rawSel.includes(" ")) {
    const tokens = rawSel.split(/\s+/).filter(Boolean);
    if (tokens.length === 2) {
      if (!matchCompound(el, tokens[1])) return false;
      let cur = el.parentElement;
      while (cur) {
        if (matchCompound(cur, tokens[0])) return true;
        cur = cur.parentElement;
      }
      return false;
    }
  }
  return matchCompound(el, rawSel);
}

function matchCompound(el, sel) {
  let rest = sel.trim();
  if (!rest) return false;

  // Negation pseudo-classes :not(...)
  const notMatches = [];
  rest = rest.replace(/:not\(([^)]+)\)/g, (_, inner) => {
    notMatches.push(inner.trim());
    return "";
  });

  // Tag name at start
  const tagMatch = rest.match(/^[a-zA-Z][a-zA-Z0-9-]*/);
  if (tagMatch) {
    if (el.tagName !== tagMatch[0].toUpperCase()) return false;
    rest = rest.slice(tagMatch[0].length);
  }

  // Class selectors
  const classMatches = rest.match(/\.[a-zA-Z0-9_-]+/g) || [];
  for (const cls of classMatches) {
    if (!el.classList.contains(cls.slice(1))) return false;
    rest = rest.replace(cls, "");
  }

  // Attribute selectors [attr] or [attr="val"]
  const attrRe = /\[([a-zA-Z0-9_-]+)(?:="([^"]*)")?\]/g;
  let m;
  while ((m = attrRe.exec(rest)) !== null) {
    const [, attrName, attrVal] = m;
    const actual = el.getAttribute(attrName);
    if (actual === null) return false;
    if (attrVal !== undefined && actual !== attrVal) return false;
  }

  // Check :not(...) clauses
  for (const inner of notMatches) {
    if (inner === "[disabled]" && el.disabled) return false;
    if (inner === "[open]" && el.open) return false;
    if (inner === '[tabindex="-1"]' && el.getAttribute("tabindex") === "-1")
      return false;
    if (inner === "summary" && el.tagName === "SUMMARY") return false;
  }

  return true;
}

class MockCustomEvent extends Event {
  constructor(type, init = {}) {
    super(type, init);
    this.detail = init.detail;
  }
}

function createAudioMock() {
  const oscillators = [];
  class MockAudioContext {
    constructor() {
      this.currentTime = 1;
      this.state = "running";
      this.destination = {};
    }
    resume() {
      return Promise.resolve();
    }
    createGain() {
      const param = {
        value: 1,
        setValueAtTime() {},
        linearRampToValueAtTime() {},
        exponentialRampToValueAtTime() {},
      };
      return {
        gain: param,
        connect(d) {
          return d;
        },
        disconnect() {},
      };
    }
    createDynamicsCompressor() {
      return {
        threshold: { value: 0 },
        ratio: { value: 0 },
        attack: { value: 0 },
        release: { value: 0 },
        connect(d) {
          return d;
        },
      };
    }
    createOscillator() {
      const osc = {
        type: "square",
        frequency: {
          setValueAtTime() {},
          linearRampToValueAtTime() {},
          exponentialRampToValueAtTime() {},
        },
        connect(d) {
          return d;
        },
        disconnect() {},
        start() {},
        stop() {},
      };
      oscillators.push(osc);
      return osc;
    }
  }
  return { MockAudioContext, oscillators };
}

function makePad({ axes = [0, 0], pressed = [], connected = true } = {}) {
  const buttons = Array.from({ length: 16 }, (_, idx) => ({
    pressed: pressed.includes(idx),
    value: pressed.includes(idx) ? 1 : 0,
  }));
  return {
    index: 0,
    connected,
    axes,
    buttons,
  };
}

async function setupEnv({
  withGetGamepads = true,
  initialPads = [],
  historyLength = 2,
  soundOn = false,
} = {}) {
  const prev = {
    window: globalThis.window,
    document: globalThis.document,
    navigator: globalThis.navigator,
    CustomEvent: globalThis.CustomEvent,
    KeyboardEvent: globalThis.KeyboardEvent,
  };

  let pads = initialPads;
  const rafQueue = new Map();
  let nextRafId = 1;
  let rafRequests = 0;
  let rafCancels = 0;
  let historyBackCalls = 0;
  const toasts = [];
  const sfxCalls = [];
  const audio = createAudioMock();

  const emitter = new EventTarget();
  const winEmitter = new EventTarget();

  const htmlEl = new MockElement("html", { lang: "en" });
  const bodyEl = new MockElement("body");
  htmlEl.appendChild(bodyEl);

  const hintsEl = new MockElement("aside", {
    class: "tr-button-hints js-only",
    "data-button-hints": "",
    "data-visible": "false",
    "data-pad-connected-msg": "Controller connected — use D-pad to navigate.",
    "aria-hidden": "true",
  });
  bodyEl.appendChild(hintsEl);

  const doc = {
    documentElement: htmlEl,
    body: bodyEl,
    hidden: false,
    activeElement: bodyEl,
    querySelector: (sel) => bodyEl.querySelector(sel),
    querySelectorAll: (sel) => bodyEl.querySelectorAll(sel),
    createElement: (tag) => {
      const el = new MockElement(tag);
      el._setDoc(doc);
      return el;
    },
    addEventListener: emitter.addEventListener.bind(emitter),
    removeEventListener: emitter.removeEventListener.bind(emitter),
    dispatchEvent: emitter.dispatchEvent.bind(emitter),
  };
  htmlEl._setDoc(doc);

  const localStorage = createStorageMock(
    soundOn
      ? { "tr.settings.v1": JSON.stringify({ sound: true, volume: 0.6 }) }
      : {},
  );

  const win = {
    location: { search: "", href: "https://tamalrosita.com/" },
    localStorage,
    sessionStorage: createStorageMock(),
    history: {
      length: historyLength,
      back() {
        historyBackCalls += 1;
      },
    },
    scrollByCalls: [],
    scrollBy(opts) {
      this.scrollByCalls.push(opts);
    },
    matchMedia: () => ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    }),
    getComputedStyle: (el) => ({
      display: el._visible && !el.hidden ? "block" : "none",
      visibility: el._visible ? "visible" : "hidden",
    }),
    AudioContext: audio.MockAudioContext,
    CustomEvent: MockCustomEvent,
    KeyboardEvent: class MockKeyboardEvent extends Event {
      constructor(type, init = {}) {
        super(type, init);
        this.key = init.key;
      }
    },
    requestAnimationFrame(cb) {
      rafRequests += 1;
      const id = nextRafId++;
      rafQueue.set(id, cb);
      return id;
    },
    cancelAnimationFrame(id) {
      if (rafQueue.has(id)) {
        rafCancels += 1;
        rafQueue.delete(id);
      }
    },
    addEventListener: winEmitter.addEventListener.bind(winEmitter),
    removeEventListener: winEmitter.removeEventListener.bind(winEmitter),
    dispatchEvent: winEmitter.dispatchEvent.bind(winEmitter),
  };

  const nav = withGetGamepads ? { getGamepads: () => pads } : {};

  win.navigator = nav;

  globalThis.window = win;
  globalThis.document = doc;
  globalThis.navigator = nav;
  globalThis.CustomEvent = MockCustomEvent;
  globalThis.KeyboardEvent = win.KeyboardEvent;

  const bust = `?t=${Math.random()}`;
  const sfxMod = await import(
    `${pathToFileURL(path.join(repoRoot, "assets/js/core/sfx.js")).href}${bust}`
  );
  const carouselMod = await import(
    `${pathToFileURL(path.join(repoRoot, "assets/js/ui/carousel.js")).href}${bust}`
  );
  const gamepadMod = await import(
    `${pathToFileURL(path.join(repoRoot, "assets/js/ui/gamepad-nav.js")).href}${bust}`
  );

  return {
    doc,
    win,
    nav,
    bodyEl,
    hintsEl,
    sfxMod,
    carouselMod,
    gamepadMod,
    audio,
    toasts,
    sfxCalls,
    getHistoryBackCalls: () => historyBackCalls,
    getRafStats: () => ({
      requests: rafRequests,
      cancels: rafCancels,
      pending: rafQueue.size,
    }),
    setPads(next) {
      pads = next;
    },
    stepFrame(ts) {
      const entries = [...rafQueue.entries()];
      rafQueue.clear();
      for (const [, cb] of entries) {
        cb(ts);
      }
    },
    initWithSpies(extraOpts = {}) {
      return gamepadMod.initGamepadNav({
        playSfx: (cue) => {
          sfxCalls.push(cue);
          sfxMod.play(cue);
        },
        showToast: (msg) => {
          toasts.push(msg);
        },
        ...extraOpts,
      });
    },
    restore() {
      globalThis.window = prev.window;
      globalThis.document = prev.document;
      globalThis.navigator = prev.navigator;
      globalThis.CustomEvent = prev.CustomEvent;
      globalThis.KeyboardEvent = prev.KeyboardEvent;
    },
  };
}

// ---------------------------------------------------------------------------
// 1. Template & CSS structural requirements
// ---------------------------------------------------------------------------

test("button-hints.html and button-hints.css satisfy structural & media-query contracts", () => {
  const html = fs.readFileSync(
    path.join(repoRoot, "_includes/components/button-hints.html"),
    "utf8",
  );
  const css = fs.readFileSync(
    path.join(repoRoot, "assets/css/components/button-hints.css"),
    "utf8",
  );

  assert.match(html, /class="tr-button-hints js-only"/);
  assert.match(html, /data-button-hints/);
  assert.match(html, /data-visible="false"/);
  assert.match(html, /aria-hidden="true"/);
  for (const glyph of ["dpad", "a", "b", "start"]) {
    assert.match(html, new RegExp(`tr-button-hints__glyph--${glyph}`));
    assert.match(css, new RegExp(`glyphs/${glyph}\\.svg`));
  }

  assert.match(css, /@layer\s+components/);
  assert.match(
    css,
    /@media\s*\(pointer:\s*fine\)\s+and\s+\(hover:\s*hover\)\s+and\s+\(min-width:\s*768px\)/,
  );
  assert.match(css, /@media\s+print/);
  assert.match(css, /html:not\(\.js\)/);
  assert.match(css, /data-motion="reduced"/);
  assert.match(css, /calc\(var\(--tr-z-nav\)\s*-\s*1\)/);
});

function dispatchFocusEvent(doc, type, target, relatedTarget = null) {
  const ev = new Event(type, { bubbles: true });
  Object.defineProperty(ev, "target", { value: target });
  if (relatedTarget !== null) {
    Object.defineProperty(ev, "relatedTarget", { value: relatedTarget });
  }
  doc.dispatchEvent(ev);
}

// ---------------------------------------------------------------------------
// 2. Safe no-op when navigator.getGamepads is missing
// ---------------------------------------------------------------------------

test("initGamepadNav() exits safely as a no-op when navigator.getGamepads is missing", async () => {
  const env = await setupEnv({ withGetGamepads: false });
  try {
    const ctrl = env.initWithSpies();
    assert.ok(ctrl);
    assert.equal(env.getRafStats().requests, 0);
    assert.equal(env.hintsEl.dataset.visible, "false");

    // Carousel focusin still toggles hints cleanly without throwing
    const region = new MockElement("div", { "data-carousel-region": "" });
    const btn = new MockElement("button", { text: "Prev" });
    region.appendChild(btn);
    env.bodyEl.appendChild(region);

    dispatchFocusEvent(env.doc, "focusin", btn);
    assert.equal(env.hintsEl.dataset.visible, "true");

    dispatchFocusEvent(env.doc, "focusout", btn, env.bodyEl);
    assert.equal(env.hintsEl.dataset.visible, "false");

    ctrl.destroy();
  } finally {
    env.restore();
  }
});

// ---------------------------------------------------------------------------
// 3. rAF polling lifecycle, visibility pause, and first-connect toast
// ---------------------------------------------------------------------------

test("starts rAF only on gamepadconnected, pauses when hidden, stops on disconnect, toasts once", async () => {
  const env = await setupEnv();
  try {
    const ctrl = env.initWithSpies();
    assert.equal(
      env.getRafStats().requests,
      0,
      "no rAF before gamepadconnected",
    );
    assert.equal(env.hintsEl.dataset.visible, "false");

    // First connect
    env.setPads([makePad()]);
    env.win.dispatchEvent(new Event("gamepadconnected"));

    assert.equal(env.getRafStats().pending, 1);
    assert.equal(env.hintsEl.dataset.visible, "true");
    assert.equal(env.toasts.length, 1);
    assert.match(env.toasts[0], /Controller connected/);

    // Second pad connects -> no duplicate toast
    env.setPads([makePad(), makePad()]);
    env.win.dispatchEvent(new Event("gamepadconnected"));
    assert.equal(env.toasts.length, 1);

    // Tab hidden -> cancels rAF
    env.doc.hidden = true;
    env.doc.dispatchEvent(new Event("visibilitychange"));
    assert.equal(env.getRafStats().pending, 0);
    assert.equal(env.getRafStats().cancels, 1);

    // Tab visible -> resumes rAF because pads remain
    env.doc.hidden = false;
    env.doc.dispatchEvent(new Event("visibilitychange"));
    assert.equal(env.getRafStats().pending, 1);

    // Disconnect one pad -> 1 remains, keeps polling
    env.setPads([makePad(), null]);
    env.win.dispatchEvent(new Event("gamepaddisconnected"));
    assert.equal(env.getRafStats().pending, 1);
    assert.equal(env.hintsEl.dataset.visible, "true");

    // Disconnect last pad -> stops polling and hides hints
    env.setPads([null, null]);
    env.win.dispatchEvent(new Event("gamepaddisconnected"));
    assert.equal(env.getRafStats().pending, 0);
    assert.equal(env.hintsEl.dataset.visible, "false");

    ctrl.destroy();
  } finally {
    env.restore();
  }
});

// ---------------------------------------------------------------------------
// 4. Deadzone filtering (< 0.35 produces zero movement)
// ---------------------------------------------------------------------------

test("stick magnitude below DEADZONE (0.35) produces zero movement and zero sfx", async () => {
  const env = await setupEnv({ initialPads: [makePad()] });
  try {
    const b1 = new MockElement("button", { text: "One" });
    const b2 = new MockElement("button", { text: "Two" });
    env.bodyEl.appendChild(b1);
    env.bodyEl.appendChild(b2);
    b1.focus();

    const ctrl = env.initWithSpies();
    assert.equal(env.getRafStats().pending, 1);

    for (const [ax, ay] of [
      [0.34, 0],
      [-0.349, 0.2],
      [0, 0.34],
      [0.1, -0.349],
    ]) {
      env.setPads([makePad({ axes: [ax, ay] })]);
      env.stepFrame(100);
    }

    assert.equal(env.doc.activeElement, b1);
    assert.deepEqual(env.sfxCalls, []);

    // Crossing >= 0.35 moves focus and plays 'move'
    env.setPads([makePad({ axes: [0.35, 0] })]);
    env.stepFrame(200);
    assert.equal(env.doc.activeElement, b2);
    assert.deepEqual(env.sfxCalls, ["move"]);

    ctrl.destroy();
  } finally {
    env.restore();
  }
});

// ---------------------------------------------------------------------------
// 5. Repeat timing (360 ms delay, 110 ms interval)
// ---------------------------------------------------------------------------

test("holding D-pad fires once, waits 360 ms, then repeats every 110 ms", async () => {
  const env = await setupEnv({ initialPads: [makePad({ pressed: [15] })] });
  try {
    const buttons = [0, 1, 2, 3, 4].map((i) => {
      const b = new MockElement("button", { text: `Btn ${i}` });
      env.bodyEl.appendChild(b);
      return b;
    });
    buttons[0].focus();

    const ctrl = env.initWithSpies();

    // t = 0: initial press -> move to buttons[1]
    env.stepFrame(0);
    assert.equal(env.doc.activeElement, buttons[1]);
    assert.equal(env.sfxCalls.length, 1);

    // t = 200 & t = 359: still within 360ms delay -> no repeat
    env.stepFrame(200);
    env.stepFrame(359);
    assert.equal(env.doc.activeElement, buttons[1]);
    assert.equal(env.sfxCalls.length, 1);

    // t = 360: first repeat -> buttons[2]
    env.stepFrame(360);
    assert.equal(env.doc.activeElement, buttons[2]);
    assert.equal(env.sfxCalls.length, 2);

    // t = 469: 109ms after 360 -> no repeat yet
    env.stepFrame(469);
    assert.equal(env.doc.activeElement, buttons[2]);
    assert.equal(env.sfxCalls.length, 2);

    // t = 470: 110ms after 360 -> second repeat -> buttons[3]
    env.stepFrame(470);
    assert.equal(env.doc.activeElement, buttons[3]);
    assert.equal(env.sfxCalls.length, 3);

    // t = 580: 110ms after 470 -> third repeat -> buttons[4]
    env.stepFrame(580);
    assert.equal(env.doc.activeElement, buttons[4]);
    assert.equal(env.sfxCalls.length, 4);

    // Release then re-press immediately fires at t = 600
    env.setPads([makePad({ pressed: [] })]);
    env.stepFrame(590);
    env.setPads([makePad({ pressed: [15] })]);
    env.stepFrame(600);
    assert.equal(env.doc.activeElement, buttons[0]);
    assert.equal(env.sfxCalls.length, 5);

    ctrl.destroy();
  } finally {
    env.restore();
  }
});

// ---------------------------------------------------------------------------
// 6. Edge-triggered A / B / Start + real sfx.js AudioContext integration
// ---------------------------------------------------------------------------

test("A, B, Start trigger strictly once per press and invoke sfx.play (with WebAudio)", async () => {
  const env = await setupEnv({
    initialPads: [makePad()],
    soundOn: true,
    historyLength: 3,
  });
  try {
    // Unlock gesture for sfx.js
    env.doc.dispatchEvent(new Event("pointerdown"));

    const actionBtn = new MockElement("button", { text: "Action" });
    const settingsBtn = new MockElement("button", { "data-settings-open": "" });
    const settingsDialog = new MockElement("dialog", {
      "data-settings-dialog": "",
    });
    settingsBtn.addEventListener("click", () => settingsDialog.showModal());

    env.bodyEl.appendChild(actionBtn);
    env.bodyEl.appendChild(settingsBtn);
    env.bodyEl.appendChild(settingsDialog);
    actionBtn.focus();

    const ctrl = env.initWithSpies();

    // Hold A across 3 frames -> activates once, plays 'select' once
    env.setPads([makePad({ pressed: [0] })]);
    env.stepFrame(10);
    env.stepFrame(200);
    env.stepFrame(600);
    assert.equal(actionBtn.clicks, 1);
    assert.deepEqual(env.sfxCalls, ["select"]);
    assert.ok(
      env.audio.oscillators.length >= 1,
      "real sfx.js created WebAudio oscillator",
    );

    // Release A, then press again -> activates 2nd time
    env.setPads([makePad({ pressed: [] })]);
    env.stepFrame(620);
    env.setPads([makePad({ pressed: [0] })]);
    env.stepFrame(640);
    assert.equal(actionBtn.clicks, 2);
    assert.deepEqual(env.sfxCalls, ["select", "select"]);

    // Hold Start (9) -> opens settings dialog strictly once
    env.setPads([makePad({ pressed: [9] })]);
    env.stepFrame(700);
    env.stepFrame(1100);
    assert.equal(settingsBtn.clicks, 1);
    assert.equal(settingsDialog.open, true);
    assert.deepEqual(env.sfxCalls, ["select", "select", "select"]);

    // Release Start, press again -> closes settings dialog strictly once
    env.setPads([makePad({ pressed: [] })]);
    env.stepFrame(1120);
    env.setPads([makePad({ pressed: [9] })]);
    env.stepFrame(1140);
    assert.equal(settingsDialog.open, false);
    assert.deepEqual(env.sfxCalls, ["select", "select", "select", "select"]);

    // Hold B (1) with no dialog and not in carousel -> history.back() once + 'back' sfx
    env.setPads([makePad({ pressed: [] })]);
    env.stepFrame(1160);
    env.setPads([makePad({ pressed: [1] })]);
    env.stepFrame(1180);
    env.stepFrame(1600);
    assert.equal(env.getHistoryBackCalls(), 1);
    assert.deepEqual(env.sfxCalls, [
      "select",
      "select",
      "select",
      "select",
      "back",
    ]);

    ctrl.destroy();
  } finally {
    env.restore();
  }
});

// ---------------------------------------------------------------------------
// 7. <dialog[open]> modal focus scoping & B to close
// ---------------------------------------------------------------------------

test("modal <dialog[open]> confines gamepad focus and B closes it cleanly", async () => {
  const env = await setupEnv({ initialPads: [makePad()] });
  try {
    const bgBtn1 = new MockElement("button", { text: "Background 1" });
    const bgBtn2 = new MockElement("button", { text: "Background 2" });
    const dialog = new MockElement("dialog", { open: true });
    const dlgBtn1 = new MockElement("button", { text: "Modal Close" });
    const dlgHidden = new MockElement("button", {
      text: "Hidden",
      hidden: true,
    });
    const dlgDisabled = new MockElement("button", {
      text: "Disabled",
      disabled: true,
    });
    const dlgBtn2 = new MockElement("button", { text: "Modal Save" });

    dialog.appendChild(dlgBtn1);
    dialog.appendChild(dlgHidden);
    dialog.appendChild(dlgDisabled);
    dialog.appendChild(dlgBtn2);

    env.bodyEl.appendChild(bgBtn1);
    env.bodyEl.appendChild(dialog);
    env.bodyEl.appendChild(bgBtn2);
    dlgBtn1.focus();

    const ctrl = env.initWithSpies();

    // D-pad Down -> dlgBtn2 (skips hidden & disabled)
    env.setPads([makePad({ pressed: [13] })]);
    env.stepFrame(0);
    assert.equal(env.doc.activeElement, dlgBtn2);

    // Release and D-pad Down again -> wraps back to dlgBtn1 inside dialog, never bgBtn1/bgBtn2
    env.setPads([makePad({ pressed: [] })]);
    env.stepFrame(20);
    env.setPads([makePad({ pressed: [13] })]);
    env.stepFrame(40);
    assert.equal(env.doc.activeElement, dlgBtn1);

    // D-pad Up -> wraps to dlgBtn2 inside dialog
    env.setPads([makePad({ pressed: [] })]);
    env.stepFrame(60);
    env.setPads([makePad({ pressed: [12] })]);
    env.stepFrame(80);
    assert.equal(env.doc.activeElement, dlgBtn2);

    // Press B -> closes topmost dialog cleanly (and does NOT call history.back)
    env.setPads([makePad({ pressed: [] })]);
    env.stepFrame(100);
    env.setPads([makePad({ pressed: [1] })]);
    env.stepFrame(120);
    assert.equal(dialog.open, false);
    assert.equal(env.getHistoryBackCalls(), 0);
    assert.equal(env.sfxCalls.at(-1), "back");

    ctrl.destroy();
  } finally {
    env.restore();
  }
});

// ---------------------------------------------------------------------------
// 8. Carousel integration (prev/next('pad') + Arrow fallback)
// ---------------------------------------------------------------------------

test('D-pad Left/Right inside carousel calls carousel.next/prev("pad") and emits tr:select', async () => {
  const env = await setupEnv({ initialPads: [makePad()] });
  try {
    const region = new MockElement("div", { "data-carousel-region": "" });
    const track = new MockElement("ul", {
      class: "tr-carousel__track",
      "data-carousel": "",
    });

    const links = [];
    for (const slug of ["naia", "spr64", "frutiger"]) {
      const li = new MockElement("li", {
        class: "tr-carousel__item",
        "data-slug": slug,
        "data-title": slug.toUpperCase(),
      });
      const a = new MockElement("a", {
        class: "tr-game-card__link",
        href: `/projects/${slug}/`,
        text: slug,
      });
      li.appendChild(a);
      track.appendChild(li);
      links.push(a);
    }
    region.appendChild(track);
    env.bodyEl.appendChild(region);

    const carousel = env.carouselMod.initCarousel(region);
    assert.ok(carousel);

    const selectEvents = [];
    env.doc.addEventListener("tr:select", (ev) => selectEvents.push(ev.detail));

    links[0].focus();
    const ctrl = env.initWithSpies();

    // Right -> next('pad')
    env.setPads([makePad({ pressed: [15] })]);
    env.stepFrame(0);
    assert.equal(carousel.getState().index, 1);
    assert.equal(env.doc.activeElement, links[1]);
    assert.deepEqual(selectEvents.at(-1), {
      slug: "spr64",
      index: 1,
      source: "pad",
    });

    // Release, then Left -> prev('pad')
    env.setPads([makePad({ pressed: [] })]);
    env.stepFrame(20);
    env.setPads([makePad({ pressed: [14] })]);
    env.stepFrame(40);
    assert.equal(carousel.getState().index, 0);
    assert.equal(env.doc.activeElement, links[0]);
    assert.deepEqual(selectEvents.at(-1), {
      slug: "naia",
      index: 0,
      source: "pad",
    });

    // B inside carousel blurs focus without calling history.back()
    env.setPads([makePad({ pressed: [] })]);
    env.stepFrame(60);
    env.setPads([makePad({ pressed: [1] })]);
    env.stepFrame(80);
    assert.equal(links[0].blurs, 1);
    assert.equal(env.getHistoryBackCalls(), 0);

    ctrl.destroy();
    carousel.destroy();
  } finally {
    env.restore();
  }
});

test("carousel focusout keeps hints when pad connected, and falls back to ArrowLeft/ArrowRight when unenhanced", async () => {
  const env = await setupEnv({ initialPads: [makePad()] });
  try {
    const region = new MockElement("div", { "data-carousel-region": "" });
    const track = new MockElement("ul", { "data-carousel": "" });
    const link = new MockElement("a", {
      href: "/projects/naia/",
      text: "Naia",
    });
    track.appendChild(link);
    region.appendChild(track);
    env.bodyEl.appendChild(region);

    const keysDispatched = [];
    region.addEventListener("keydown", (ev) => keysDispatched.push(ev.key));

    const ctrl = env.initWithSpies();
    link.focus();
    dispatchFocusEvent(env.doc, "focusin", link);
    assert.equal(env.hintsEl.dataset.visible, "true");

    // Focusout while pad connected keeps hints visible
    dispatchFocusEvent(env.doc, "focusout", link, env.bodyEl);
    assert.equal(env.hintsEl.dataset.visible, "true");

    // Unenhanced carousel -> ArrowRight/ArrowLeft fallback
    env.setPads([makePad({ pressed: [15] })]);
    env.stepFrame(0);
    env.setPads([makePad({ pressed: [14] })]);
    env.stepFrame(20);
    assert.deepEqual(keysDispatched, ["ArrowRight", "ArrowLeft"]);
    assert.deepEqual(env.sfxCalls, ["move", "move"]);

    ctrl.destroy();
  } finally {
    env.restore();
  }
});
