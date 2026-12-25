import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath, pathToFileURL } from "node:url";

import { runHeadBoot } from "../assets/js/head-boot.js";
import {
  resolveTier,
  webgl2Supported,
  detect,
} from "../assets/js/core/capabilities.js";
import {
  DEFAULTS,
  STORAGE_KEY,
  FX_SESSION_KEY,
  parseSettings,
  sanitizePatch,
  resolveSettings,
} from "../assets/js/core/settings.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");

function createStorageMock(initial = {}) {
  const map = new Map(Object.entries(initial).map(([k, v]) => [k, String(v)]));
  return {
    get length() {
      return map.size;
    },
    key(index) {
      return Array.from(map.keys())[index] ?? null;
    },
    getItem(k) {
      return map.has(k) ? map.get(k) : null;
    },
    setItem(k, v) {
      map.set(String(k), String(v));
    },
    removeItem(k) {
      map.delete(k);
    },
    _dump() {
      return Object.fromEntries(map.entries());
    },
  };
}

function createBlockedStorageMock() {
  const fail = () => {
    throw new Error("SecurityError: storage blocked");
  };
  return {
    get length() {
      fail();
    },
    key: fail,
    getItem: fail,
    setItem: fail,
    removeItem: fail,
  };
}

function createClassList(initial = ["no-js"]) {
  const set = new Set(initial);
  return {
    add(...tokens) {
      for (const t of tokens) set.add(t);
    },
    remove(...tokens) {
      for (const t of tokens) set.delete(t);
    },
    contains(token) {
      return set.has(token);
    },
    toArray() {
      return Array.from(set);
    },
  };
}

function createMatchMediaMock(initialMatches = {}) {
  const state = { ...initialMatches };
  const listeners = new Map();
  const matchMedia = (query) => {
    const normalize = (q) => q.replace(/:\s+/g, ":");
    const key =
      Object.keys(state).find((k) => normalize(k) === normalize(query)) ||
      query;
    return {
      media: query,
      get matches() {
        return Boolean(state[key]);
      },
      addEventListener(type, fn) {
        if (type !== "change") return;
        if (!listeners.has(key)) listeners.set(key, new Set());
        listeners.get(key).add(fn);
      },
      removeEventListener(type, fn) {
        if (type !== "change") return;
        listeners.get(key)?.delete(fn);
      },
    };
  };
  matchMedia._trigger = (query, matches) => {
    const normalize = (q) => q.replace(/:\s+/g, ":");
    const key =
      Object.keys(state).find((k) => normalize(k) === normalize(query)) ||
      query;
    state[key] = matches;
    for (const fn of listeners.get(key) || []) {
      fn({ matches, media: query });
    }
  };
  return matchMedia;
}

function createStyleMock() {
  const props = new Map();
  return {
    setProperty(k, v) {
      props.set(String(k), String(v));
    },
    removeProperty(k) {
      props.delete(String(k));
    },
    getPropertyValue(k) {
      return props.get(String(k)) ?? "";
    },
  };
}

function createDocMock({ initialClasses = ["no-js"], webgl2 = true } = {}) {
  const emitter = new EventTarget();
  const rootEl = {
    classList: createClassList(initialClasses),
    dataset: {},
    style: createStyleMock(),
  };
  const bodyChildren = [];
  const bodyEl = {
    children: bodyChildren,
    appendChild(el) {
      el.parentNode = bodyEl;
      bodyChildren.push(el);
      return el;
    },
    removeChild(el) {
      const idx = bodyChildren.indexOf(el);
      if (idx >= 0) bodyChildren.splice(idx, 1);
      el.parentNode = null;
      return el;
    },
    querySelector(selector) {
      if (selector.startsWith(".")) {
        const cls = selector.slice(1);
        return (
          bodyChildren.find((c) =>
            String(c.className || "")
              .split(/\s+/)
              .includes(cls),
          ) ?? null
        );
      }
      return null;
    },
  };
  return {
    documentElement: rootEl,
    body: bodyEl,
    hidden: false,
    addEventListener: emitter.addEventListener.bind(emitter),
    removeEventListener: emitter.removeEventListener.bind(emitter),
    dispatchEvent: emitter.dispatchEvent.bind(emitter),
    createElement(tag) {
      const attrs = new Map();
      const el = {
        tagName: String(tag).toUpperCase(),
        className: "",
        style: createStyleMock(),
        parentNode: null,
        setAttribute(k, v) {
          attrs.set(String(k), String(v));
        },
        getAttribute(k) {
          return attrs.has(String(k)) ? attrs.get(String(k)) : null;
        },
        remove() {
          if (this.parentNode?.removeChild) {
            this.parentNode.removeChild(this);
          }
        },
      };
      if (tag === "canvas") {
        el.getContext = (kind) =>
          kind === "webgl2" && webgl2 ? { isMockWebGL2: true } : null;
      }
      return el;
    },
  };
}

function extractInlineBootScript() {
  const htmlPath = path.join(repoRoot, "_includes", "head-boot.html");
  const html = fs.readFileSync(htmlPath, "utf8");
  const match = html.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(
    match,
    "_includes/head-boot.html must contain an inline <script> tag",
  );
  return { html, script: match[1] };
}

function runInlineBootInVm(
  script,
  {
    search = "",
    localStorage = createStorageMock(),
    sessionStorage = createStorageMock(),
    blockStorageGetters = false,
    media = {},
    navigator = {},
  } = {},
) {
  const doc = createDocMock();
  const win = {
    location: { search },
    matchMedia: createMatchMediaMock(media),
    navigator,
    URLSearchParams,
  };

  if (blockStorageGetters) {
    const throwSec = () => {
      throw new Error("SecurityError: storage disabled");
    };
    Object.defineProperty(win, "localStorage", {
      get: throwSec,
      configurable: true,
    });
    Object.defineProperty(win, "sessionStorage", {
      get: throwSec,
      configurable: true,
    });
  } else {
    win.localStorage = localStorage;
    win.sessionStorage = sessionStorage;
  }

  const sandbox = {
    window: win,
    document: doc,
    URLSearchParams,
    Number,
    JSON,
  };
  vm.runInNewContext(script, sandbox);
  return { doc, win, localStorage, sessionStorage };
}

// ---------------------------------------------------------------------------
// 1. _includes/head-boot.html byte budget & inline behavior
// ---------------------------------------------------------------------------

test("_includes/head-boot.html inline script and file are strictly < 1024 bytes", () => {
  const { html, script } = extractInlineBootScript();
  const scriptBytes = Buffer.byteLength(script, "utf8");
  const fileBytes = Buffer.byteLength(html, "utf8");
  assert.ok(
    scriptBytes < 1024,
    `Expected inline script < 1024 B, got ${scriptBytes} B`,
  );
  assert.ok(
    fileBytes < 1024,
    `Expected head-boot.html < 1024 B, got ${fileBytes} B`,
  );
});

test("inline head-boot.html and head-boot.js apply A-05 defaults and swap no-js -> js", () => {
  const { script } = extractInlineBootScript();
  const vmRes = runInlineBootInVm(script);
  assert.equal(vmRes.doc.documentElement.classList.contains("no-js"), false);
  assert.equal(vmRes.doc.documentElement.classList.contains("js"), true);
  assert.deepEqual(vmRes.doc.documentElement.dataset, {
    theme: "night",
    fx: "2",
    motion: "full",
    sound: "off",
    text: "pixel",
    crt: "60",
  });

  const mirrorDoc = createDocMock();
  const mirrorWin = {
    location: { search: "" },
    localStorage: createStorageMock(),
    sessionStorage: createStorageMock(),
    matchMedia: createMatchMediaMock({}),
    navigator: {},
  };
  const mirrorOut = runHeadBoot(mirrorDoc.documentElement, mirrorWin);
  assert.deepEqual(mirrorOut, vmRes.doc.documentElement.dataset);
});

test("head-boot respects OS matchMedia, saveData, 2g, and low deviceMemory", () => {
  const { script } = extractInlineBootScript();

  const lightReduced = runInlineBootInVm(script, {
    media: {
      "(prefers-color-scheme: light)": true,
      "(prefers-reduced-motion: reduce)": true,
    },
  });
  assert.equal(lightReduced.doc.documentElement.dataset.theme, "day");
  assert.equal(lightReduced.doc.documentElement.dataset.motion, "reduced");
  assert.equal(lightReduced.doc.documentElement.dataset.fx, "1");

  const saveData = runInlineBootInVm(script, {
    navigator: { connection: { saveData: true, effectiveType: "4g" } },
  });
  assert.equal(saveData.doc.documentElement.dataset.fx, "1");

  const slowNet = runInlineBootInVm(script, {
    navigator: { connection: { saveData: false, effectiveType: "2g" } },
  });
  assert.equal(slowNet.doc.documentElement.dataset.fx, "1");

  const lowMem = runInlineBootInVm(script, {
    navigator: { deviceMemory: 2 },
  });
  assert.equal(lowMem.doc.documentElement.dataset.fx, "1");
});

test("head-boot URL precedence, sessionStorage tr.fx.session persistence, and ?fx=auto clear", () => {
  const { script } = extractInlineBootScript();
  const local = createStorageMock({
    [STORAGE_KEY]: JSON.stringify({
      theme: "dmg",
      fx: 1,
      motion: "full",
      sound: true,
      text: "readable",
      crt: 85,
    }),
  });
  const session = createStorageMock();

  // Explicit ?fx=3 persists into sessionStorage and overrides localStorage
  const first = runInlineBootInVm(script, {
    search: "?theme=day&fx=3&motion=reduced&debug=fx",
    localStorage: local,
    sessionStorage: session,
  });
  assert.deepEqual(first.doc.documentElement.dataset, {
    theme: "day",
    fx: "3",
    motion: "reduced",
    sound: "on",
    text: "readable",
    crt: "85",
  });
  assert.equal(session.getItem(FX_SESSION_KEY), "3");

  // Next navigation without ?fx= uses sessionStorage ('3') over localStorage ('1')
  const second = runInlineBootInVm(script, {
    search: "",
    localStorage: local,
    sessionStorage: session,
  });
  assert.equal(second.doc.documentElement.dataset.theme, "dmg");
  assert.equal(second.doc.documentElement.dataset.fx, "3");

  // ?fx=auto clears sessionStorage override and resolves auto
  const third = runInlineBootInVm(script, {
    search: "?fx=auto",
    localStorage: local,
    sessionStorage: session,
  });
  assert.equal(session.getItem(FX_SESSION_KEY), null);
  assert.equal(third.doc.documentElement.dataset.fx, "2");
});

test("head-boot never throws when localStorage/sessionStorage getters throw SecurityError", () => {
  const { script } = extractInlineBootScript();
  const blocked = runInlineBootInVm(script, {
    search: "?theme=dmg&fx=1",
    blockStorageGetters: true,
  });
  assert.equal(blocked.doc.documentElement.classList.contains("js"), true);
  assert.equal(blocked.doc.documentElement.dataset.theme, "dmg");
  assert.equal(blocked.doc.documentElement.dataset.fx, "1");
  assert.equal(blocked.doc.documentElement.dataset.crt, "60");
});

// ---------------------------------------------------------------------------
// 2. capabilities.js (resolveTier, webgl2Supported, detect)
// ---------------------------------------------------------------------------

test("resolveTier covers every branch in 04 §2.1", () => {
  const baseDesktop = {
    requestedFx: "auto",
    prefersReducedMotion: false,
    saveData: false,
    effectiveType: "4g",
    webgl2: true,
    memory: 8,
    cores: 8,
    coarse: false,
  };

  // JS disabled
  assert.equal(resolveTier({ ...baseDesktop, js: false }), 0);

  // Full desktop -> 3
  assert.equal(resolveTier(baseDesktop), 3);

  // User override wins strictly for integers in [0, 3]; out-of-range values fall back to auto
  assert.equal(resolveTier({ ...baseDesktop, requestedFx: 0 }), 0);
  assert.equal(resolveTier({ ...baseDesktop, requestedFx: "1" }), 1);
  assert.equal(
    resolveTier({ ...baseDesktop, requestedFx: 2, webgl2: false }),
    2,
  );
  assert.equal(
    resolveTier({ ...baseDesktop, requestedFx: 3, prefersReducedMotion: true }),
    3,
  );
  assert.equal(
    resolveTier({
      ...baseDesktop,
      requestedFx: 99,
      prefersReducedMotion: true,
    }),
    1,
  );
  assert.equal(
    resolveTier({ ...baseDesktop, requestedFx: -4, webgl2: false }),
    1,
  );
  assert.equal(
    resolveTier({ ...baseDesktop, requestedFx: " -1", saveData: true }),
    1,
  );
  assert.equal(
    resolveTier({ ...baseDesktop, requestedFx: 1.5, webgl2: false }),
    1,
  );

  // Auto clamps to 1
  assert.equal(resolveTier({ ...baseDesktop, prefersReducedMotion: true }), 1);
  assert.equal(resolveTier({ ...baseDesktop, motion: "reduced" }), 1);
  assert.equal(resolveTier({ ...baseDesktop, saveData: true }), 1);
  assert.equal(resolveTier({ ...baseDesktop, effectiveType: "slow-2g" }), 1);
  assert.equal(resolveTier({ ...baseDesktop, effectiveType: "2g" }), 1);
  assert.equal(resolveTier({ ...baseDesktop, webgl2: false }), 1);
  assert.equal(resolveTier({ ...baseDesktop, memory: 2 }), 1);

  // A-16: prefersReducedMotion + user Motion=Full lifts auto reduced-motion cap
  assert.equal(
    resolveTier({ ...baseDesktop, prefersReducedMotion: true, motion: "full" }),
    3,
  );

  // Auto clamps to 2
  assert.equal(resolveTier({ ...baseDesktop, cores: 2 }), 2);
  assert.equal(resolveTier({ ...baseDesktop, coarse: true }), 2);
  assert.equal(
    resolveTier({ ...baseDesktop, effectiveType: "3g", cores: 4, memory: 4 }),
    3,
  );
});

test("webgl2Supported and detect handle missing/mocked DOM safely", () => {
  assert.equal(webgl2Supported(), false);
  const res = detect({
    webgl2: true,
    prefersReducedMotion: false,
    saveData: false,
    memory: 8,
    cores: 8,
    coarse: false,
    hidden: false,
    requestedFx: "auto",
  });
  assert.deepEqual(res, {
    tier: 3,
    motion: "full",
    webgl2: true,
    saveData: false,
    memory: 8,
    cores: 8,
    coarse: false,
    hidden: false,
  });
});

// ---------------------------------------------------------------------------
// 3. settings.js pure helpers (parseSettings, sanitizePatch, resolveSettings)
// ---------------------------------------------------------------------------

test("DEFAULTS match 04 §12 A-05", () => {
  assert.deepEqual(DEFAULTS, {
    theme: "auto",
    fx: "auto",
    motion: "auto",
    sound: false,
    volume: 0.6,
    text: "pixel",
    crt: 60,
  });
});

test("parseSettings and sanitizePatch handle malformed JSON and out-of-range values", () => {
  assert.deepEqual(parseSettings("{not valid json"), DEFAULTS);
  assert.deepEqual(parseSettings(null), DEFAULTS);
  assert.deepEqual(parseSettings("[]"), DEFAULTS);
  assert.deepEqual(parseSettings("123"), DEFAULTS);

  const parsed = parseSettings(
    JSON.stringify({
      theme: "dmg",
      fx: "2",
      motion: "reduced",
      sound: true,
      volume: 1.8,
      text: "readable",
      crt: -25,
      unknownKey: "drop-me",
    }),
  );
  assert.deepEqual(parsed, {
    theme: "dmg",
    fx: 2,
    motion: "reduced",
    sound: true,
    volume: 1,
    text: "readable",
    crt: 0,
  });

  assert.deepEqual(
    sanitizePatch({
      theme: "bogus",
      fx: "bogus",
      motion: "warp",
      sound: "yes",
      volume: Number.NaN,
      text: "comic",
      crt: 140,
    }),
    { crt: 100 },
  );

  assert.deepEqual(sanitizePatch({ fx: 7, crt: 49.6, volume: -0.4 }), {
    crt: 50,
    volume: 0,
  });
  assert.deepEqual(sanitizePatch({ fx: -1 }), {});
  assert.deepEqual(sanitizePatch({ fx: "99" }), {});
  assert.deepEqual(sanitizePatch({ fx: " -1" }), {});
  assert.deepEqual(sanitizePatch({ fx: 2 }), { fx: 2 });
  assert.deepEqual(sanitizePatch({ fx: "3" }), { fx: 3 });
  assert.deepEqual(sanitizePatch({ fx: "auto" }), { fx: "auto" });
});

test("resolveSettings enforces precedence URL > sessionStorage > localStorage > matchMedia > defaults", () => {
  const stored = { theme: "dmg", fx: 1, motion: "full", crt: 40 };

  const fromStored = resolveSettings(stored, {
    search: "",
    sessionFx: null,
    prefersLight: true,
    prefersReducedMotion: true,
    webgl2: true,
  });
  assert.equal(fromStored.theme, "dmg");
  assert.equal(fromStored.fx, 1);
  assert.equal(fromStored.motion, "full");
  assert.equal(fromStored.debug, false);
  assert.deepEqual(fromStored.raw, { ...DEFAULTS, ...stored });

  const fromSession = resolveSettings(stored, {
    search: "",
    sessionFx: "3",
    webgl2: true,
  });
  assert.equal(fromSession.fx, 3);

  const fromUrl = resolveSettings(stored, {
    search: "?theme=day&fx=0&motion=reduced&debug=1",
    sessionFx: "3",
    webgl2: true,
  });
  assert.equal(fromUrl.theme, "day");
  assert.equal(fromUrl.fx, 0);
  assert.equal(fromUrl.motion, "reduced");
  assert.equal(fromUrl.debug, true);

  const fxAutoUrl = resolveSettings(stored, {
    search: "?fx=auto&debug=fx",
    sessionFx: "3",
    webgl2: true,
    memory: 8,
    cores: 8,
  });
  assert.equal(fxAutoUrl.fx, 3);
  assert.equal(fxAutoUrl.debug, true);

  const autoFromMedia = resolveSettings(DEFAULTS, {
    prefersLight: true,
    prefersReducedMotion: true,
    webgl2: true,
  });
  assert.equal(autoFromMedia.theme, "day");
  assert.equal(autoFromMedia.motion, "reduced");
  assert.equal(autoFromMedia.fx, 1);
});

// ---------------------------------------------------------------------------
// 4. settings.js stateful browser integration & debug hook
// ---------------------------------------------------------------------------

async function loadSettingsInBrowserMock({
  search = "",
  localStorage = createStorageMock(),
  sessionStorage = createStorageMock(),
  media = {},
  blockStorage = false,
} = {}) {
  const prev = {
    window: globalThis.window,
    document: globalThis.document,
    navigator: globalThis.navigator,
    CustomEvent: globalThis.CustomEvent,
  };

  class MockCustomEvent extends Event {
    constructor(type, init = {}) {
      super(type, init);
      this.detail = init.detail;
    }
  }

  const doc = createDocMock({ webgl2: true });
  const mm = createMatchMediaMock(media);
  const win = {
    location: { search },
    matchMedia: mm,
    CustomEvent: MockCustomEvent,
  };

  if (blockStorage) {
    const blocked = createBlockedStorageMock();
    win.localStorage = blocked;
    win.sessionStorage = blocked;
  } else {
    win.localStorage = localStorage;
    win.sessionStorage = sessionStorage;
  }

  globalThis.window = win;
  globalThis.document = doc;
  globalThis.navigator = { deviceMemory: 8, hardwareConcurrency: 8 };
  globalThis.CustomEvent = MockCustomEvent;

  const modUrl = `${pathToFileURL(path.join(repoRoot, "assets/js/core/settings.js")).href}?test=${Math.random()}`;
  const mod = await import(modUrl);

  const restore = () => {
    globalThis.window = prev.window;
    globalThis.document = prev.document;
    globalThis.navigator = prev.navigator;
    globalThis.CustomEvent = prev.CustomEvent;
  };

  return { mod, win, doc, mm, localStorage, sessionStorage, restore };
}

test("settings.js exposes window.TR only with ?debug=1 or ?debug=fx", async () => {
  const plain = await loadSettingsInBrowserMock({ search: "" });
  try {
    assert.equal(plain.win.TR, undefined);
  } finally {
    plain.restore();
  }

  const debug1 = await loadSettingsInBrowserMock({ search: "?debug=1" });
  try {
    assert.ok(debug1.win.TR);
    assert.equal(typeof debug1.win.TR.settings.get, "function");
    assert.equal(typeof debug1.win.TR.capabilities.detect, "function");
  } finally {
    debug1.restore();
  }

  const debugFx = await loadSettingsInBrowserMock({ search: "?debug=fx" });
  try {
    assert.ok(debugFx.win.TR);
  } finally {
    debugFx.restore();
  }
});

test("settings.js set/subscribe/reset({all}) update DOM, storage, events, and matchMedia live changes", async () => {
  const ctx = await loadSettingsInBrowserMock({
    localStorage: createStorageMock({ "other.key": "keep-me" }),
    sessionStorage: createStorageMock({
      [FX_SESSION_KEY]: "2",
      "tr.boot.seen": "1",
      "other.session": "keep-me",
    }),
    media: {
      "(prefers-color-scheme: light)": false,
      "(prefers-reduced-motion: reduce)": false,
    },
  });

  try {
    const events = [];
    const unsub = ctx.mod.subscribe((detail) => events.push(detail));

    const updated = ctx.mod.set({
      theme: "dmg",
      sound: true,
      volume: 0.4,
      crt: 90,
      fx: 1,
    });
    assert.equal(updated.theme, "dmg");
    assert.equal(updated.fx, 1);
    assert.equal(updated.sound, true);
    assert.equal(ctx.doc.documentElement.dataset.theme, "dmg");
    assert.equal(ctx.doc.documentElement.dataset.fx, "1");
    assert.equal(ctx.doc.documentElement.dataset.sound, "on");
    assert.equal(ctx.doc.documentElement.dataset.crt, "90");
    assert.equal(ctx.sessionStorage.getItem(FX_SESSION_KEY), null);
    assert.equal(events.length, 1);
    assert.equal(events[0].theme, "dmg");

    // Reset back to auto so matchMedia listener updates theme live
    ctx.mod.reset();
    assert.equal(ctx.localStorage.getItem(STORAGE_KEY), null);
    assert.equal(ctx.doc.documentElement.dataset.theme, "night");
    assert.equal(ctx.sessionStorage.getItem("tr.boot.seen"), "1");

    ctx.mm._trigger("(prefers-color-scheme: light)", true);
    assert.equal(ctx.doc.documentElement.dataset.theme, "day");

    ctx.mm._trigger("(prefers-reduced-motion: reduce)", true);
    assert.equal(ctx.doc.documentElement.dataset.motion, "reduced");
    assert.equal(ctx.doc.documentElement.dataset.fx, "1");

    // reset({ all: true }) removes all tr.* keys across both storages, preserving non-tr keys
    ctx.mod.set({ theme: "night" });
    ctx.mod.reset({ all: true });
    assert.equal(ctx.sessionStorage.getItem("tr.boot.seen"), null);
    assert.equal(ctx.localStorage.getItem("other.key"), "keep-me");
    assert.equal(ctx.sessionStorage.getItem("other.session"), "keep-me");

    unsub();
    const countBefore = events.length;
    ctx.mod.set({ crt: 15 });
    assert.equal(events.length, countBefore);
  } finally {
    ctx.restore();
  }
});

test("settings.js degrades gracefully when storage is completely blocked", async () => {
  const ctx = await loadSettingsInBrowserMock({ blockStorage: true });
  try {
    const initial = ctx.mod.get();
    assert.equal(initial.theme, "night");
    const next = ctx.mod.set({ theme: "dmg", text: "readable", crt: 25 });
    assert.equal(next.theme, "dmg");
    assert.equal(next.text, "readable");
    assert.equal(ctx.mod.get().theme, "dmg");
    assert.equal(ctx.doc.documentElement.dataset.theme, "dmg");
    assert.equal(ctx.doc.documentElement.dataset.text, "readable");
    assert.equal(ctx.doc.documentElement.dataset.crt, "25");
    const afterReset = ctx.mod.reset({ all: true });
    assert.equal(afterReset.theme, "night");
  } finally {
    ctx.restore();
  }
});

// ---------------------------------------------------------------------------
// 5. fx-loader.js (tier 0 teardown, tier 1 fallback2d mount & tier >= 2 fallback)
// ---------------------------------------------------------------------------

test("fx-loader.js returns null for tier 0, mounts Tier 1 for tier 1, and falls back to Tier 1 on missing fx/index.js", async () => {
  const ctx = await loadSettingsInBrowserMock({ search: "" });
  let removedHidden = false;
  ctx.doc.querySelector = () => null;
  ctx.doc.querySelectorAll = (selector) => {
    if (selector === "[data-fx-fallback]") {
      return [
        {
          removeAttribute(attr) {
            if (attr === "hidden") removedHidden = true;
          },
        },
      ];
    }
    return [];
  };

  try {
    const fxEvents = [];
    ctx.doc.addEventListener("tr:fxfail", (e) => fxEvents.push(e.detail));

    const fxLoaderUrl = `${pathToFileURL(path.join(repoRoot, "assets/js/core/fx-loader.js")).href}?test=${Math.random()}`;
    const { maybeLoadFX } = await import(fxLoaderUrl);

    assert.equal(await maybeLoadFX({ tier: 0 }), null);
    assert.equal(ctx.doc.body.querySelector(".tr-crt-overlay"), null);
    assert.equal(fxEvents.length, 0);

    const tier1Handle = await maybeLoadFX({ tier: 1 });
    assert.ok(tier1Handle && typeof tier1Handle.destroy === "function");
    assert.ok(ctx.doc.body.querySelector(".tr-crt-overlay"));
    assert.equal(
      ctx.doc.documentElement.style.getPropertyValue("--tr-crt-strength"),
      "0.6",
    );
    assert.equal(fxEvents.length, 0);

    assert.equal(await maybeLoadFX({ tier: 0 }), null);
    assert.equal(ctx.doc.body.querySelector(".tr-crt-overlay"), null);
    assert.equal(
      ctx.doc.documentElement.style.getPropertyValue("--tr-crt-strength"),
      "",
    );

    const res = await maybeLoadFX({ tier: 2 });
    assert.ok(res && typeof res.destroy === "function");
    assert.equal(ctx.doc.documentElement.dataset.fx, "1");
    assert.equal(removedHidden, true);
    assert.deepEqual(fxEvents, [{ reason: "load-failed" }]);
    assert.ok(ctx.doc.body.querySelector(".tr-crt-overlay"));

    // Unrelated settings updates after fallback must keep data-fx="1", update Tier 1, and NOT re-emit tr:fxfail
    ctx.mod.set({ crt: 40 });
    await Promise.resolve();
    assert.equal(ctx.doc.documentElement.dataset.fx, "1");
    assert.equal(fxEvents.length, 1);
    assert.equal(
      ctx.doc.documentElement.style.getPropertyValue("--tr-crt-strength"),
      "0.4",
    );

    assert.equal(await maybeLoadFX({ tier: 0 }), null);
  } finally {
    ctx.restore();
  }
});

// ---------------------------------------------------------------------------
// 6. Regressions: out-of-range fx consistency & untranslated toast copy
// ---------------------------------------------------------------------------

test("out-of-range ?fx=-1/?fx=99 and stored fx:-1/fx:99 resolve identically to auto across all modules", async () => {
  const { script } = extractInlineBootScript();

  for (const badFx of ["-1", "99", " -1", "1.5"]) {
    const search = `?fx=${encodeURIComponent(badFx)}`;
    const session = createStorageMock();

    // 1. head-boot.html inline script (prefersReducedMotion: true -> auto resolves '1'; standard -> '2')
    const vmAutoReduced = runInlineBootInVm(script, {
      search,
      sessionStorage: session,
      media: { "(prefers-reduced-motion: reduce)": true },
    });
    assert.equal(vmAutoReduced.doc.documentElement.dataset.fx, "1");
    assert.equal(session.getItem(FX_SESSION_KEY), null);

    // 2. head-boot.js mirror
    const mirrorDoc = createDocMock();
    const mirrorWin = {
      location: { search },
      localStorage: createStorageMock(),
      sessionStorage: createStorageMock(),
      matchMedia: createMatchMediaMock({
        "(prefers-reduced-motion: reduce)": true,
      }),
      navigator: {},
    };
    const mirrorOut = runHeadBoot(mirrorDoc.documentElement, mirrorWin);
    assert.equal(mirrorOut.fx, "1");

    // 3. settings.js resolveSettings
    const resolved = resolveSettings(DEFAULTS, {
      search,
      prefersReducedMotion: true,
      webgl2: true,
    });
    assert.equal(resolved.fx, 1);

    // 4. capabilities.js detect() under browser mock
    const ctx = await loadSettingsInBrowserMock({
      search,
      media: { "(prefers-reduced-motion: reduce)": true },
    });
    try {
      assert.equal(ctx.mod.get().fx, 1);
      assert.equal(
        detect({ prefersReducedMotion: true, webgl2: true }).tier,
        1,
      );
      assert.equal(
        detect({
          prefersReducedMotion: false,
          webgl2: true,
          memory: 8,
          cores: 8,
        }).tier,
        3,
      );
    } finally {
      ctx.restore();
    }
  }

  // Stored invalid values {"fx":-1} / {"fx":99} must also resolve to auto, not clamp to 0 or 3
  for (const badStoredFx of [-1, 99]) {
    const rawJson = JSON.stringify({ fx: badStoredFx });
    const parsed = parseSettings(rawJson);
    assert.equal(parsed.fx, "auto");

    const vmStored = runInlineBootInVm(script, {
      localStorage: createStorageMock({ [STORAGE_KEY]: rawJson }),
      media: { "(prefers-reduced-motion: reduce)": false },
    });
    assert.equal(vmStored.doc.documentElement.dataset.fx, "2");

    const mirrorDoc = createDocMock();
    const mirrorOut = runHeadBoot(mirrorDoc.documentElement, {
      location: { search: "" },
      localStorage: createStorageMock({ [STORAGE_KEY]: rawJson }),
      sessionStorage: createStorageMock(),
      matchMedia: createMatchMediaMock({}),
      navigator: {},
    });
    assert.equal(mirrorOut.fx, "2");

    const ctx = await loadSettingsInBrowserMock({
      localStorage: createStorageMock({ [STORAGE_KEY]: rawJson }),
    });
    try {
      assert.equal(ctx.mod.get().raw.fx, "auto");
      assert.equal(ctx.mod.get().fx, 3);
      assert.equal(detect({ webgl2: true, memory: 8, cores: 8 }).tier, 3);
    } finally {
      ctx.restore();
    }
  }
});

test("main.js UNTRANSLATED_COPY matches _data/i18n/{en,es}.yml toast.untranslated", () => {
  const mainSrc = fs.readFileSync(
    path.join(repoRoot, "assets/js/core/main.js"),
    "utf8",
  );
  const enYml = fs.readFileSync(
    path.join(repoRoot, "_data/i18n/en.yml"),
    "utf8",
  );
  const esYml = fs.readFileSync(
    path.join(repoRoot, "_data/i18n/es.yml"),
    "utf8",
  );

  const enMatch = enYml.match(/^\s*untranslated:\s*"([^"]+)"/m);
  const esMatch = esYml.match(/^\s*untranslated:\s*"([^"]+)"/m);
  assert.ok(
    enMatch && esMatch,
    "toast.untranslated must exist in en.yml and es.yml",
  );
  assert.ok(
    mainSrc.includes(enMatch[1]),
    `main.js must contain EN copy: ${enMatch[1]}`,
  );
  assert.ok(
    mainSrc.includes(esMatch[1]),
    `main.js must contain ES copy: ${esMatch[1]}`,
  );
});
