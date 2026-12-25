import test from "node:test";
import assert from "node:assert/strict";

import {
  sanitizeEvent,
  CONSENT_KEY,
  readConsent,
  writeConsent,
} from "../assets/js/core/analytics.js";
import { initWelcomeBack } from "../assets/js/ui/welcome-back.js";
import staticShader from "../assets/js/fx/shaders/static.glsl.js";
import bloomShaders from "../assets/js/fx/shaders/bloom.glsl.js";
import { computeInternalSize } from "../assets/js/fx/util/lowres-target.js";

test("TR-I6 analytics sanitizeEvent strips PII and validates all 5 event schemas", () => {
  assert.deepEqual(
    sanitizeEvent("itch_click", {
      gameSlug: "NAIA!?#",
      surface: "hero",
      email: "x@y.com",
    }),
    { game_slug: "naia", surface: "hero" },
  );
  assert.deepEqual(sanitizeEvent("fx_tier", { tier: 9, source: "governor" }), {
    tier: 3,
    source: "governor",
  });
  assert.deepEqual(sanitizeEvent("theme_change", { theme: "dmg" }), {
    theme: "dmg",
  });
  assert.equal(sanitizeEvent("theme_change", { theme: "neon" }), null);
  assert.deepEqual(sanitizeEvent("trophy", { trophy_id: "konami!" }), {
    trophy_id: "konami",
  });
  assert.deepEqual(
    sanitizeEvent("game_select", {
      slug: "naia",
      input: "pad",
      extra: "secret",
    }),
    { game_slug: "naia", input: "pad" },
  );
  assert.equal(sanitizeEvent("unknown_event", {}), null);
});

test("TR-I6 analytics consent read/write handles blocked storage cleanly", () => {
  const prevWin = globalThis.window;
  globalThis.window = {
    localStorage: {
      getItem() {
        throw new Error("SecurityError");
      },
      setItem() {
        throw new Error("SecurityError");
      },
      removeItem() {
        throw new Error("SecurityError");
      },
    },
  };
  try {
    assert.equal(CONSENT_KEY, "tr.consent.v1");
    writeConsent("granted");
    assert.equal(readConsent(), "granted");
    writeConsent(null);
    assert.equal(readConsent(), null);
  } finally {
    globalThis.window = prevWin;
  }
});

test("TR-G5 welcome-back skips first visit, handles clock skew, and reveals NEW badges once", () => {
  const prevWin = globalThis.window;
  const store = new Map();
  globalThis.window = {
    sessionStorage: {
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => store.set(k, v),
    },
  };

  const makeDoc = (dates) => {
    const badges = dates.map(() => ({
      hidden: true,
      removeAttribute() {
        this.hidden = false;
      },
    }));
    const items = dates.map((d, i) => ({
      getAttribute: (n) => (n === "data-news-date" ? d : null),
      querySelector: (sel) => (sel === "[data-news-badge]" ? badges[i] : null),
    }));
    return {
      documentElement: { lang: "en" },
      querySelectorAll: () => items,
      _badges: badges,
    };
  };

  try {
    const toasts = [];
    const nowMs = Date.parse("2026-12-24T12:00:00Z");

    // First visit
    const d1 = makeDoc(["2026-12-20"]);
    const r1 = initWelcomeBack({
      doc: d1,
      nowMs,
      profileMod: {
        getProfile: () => ({ visits: 1 }),
        getPreviousVisit: () => null,
      },
      toastFn: (m) => toasts.push(m),
    });
    assert.deepEqual(r1, { newCount: 0, toasted: false });
    assert.equal(d1._badges[0].hidden, true);

    // Clock skew (future / corrupt timestamp)
    const d2 = makeDoc(["2026-12-20"]);
    assert.deepEqual(
      initWelcomeBack({
        doc: d2,
        nowMs,
        profileMod: {
          getProfile: () => ({ visits: 2 }),
          getPreviousVisit: () => "2099-01-01T00:00:00Z",
        },
        toastFn: (m) => toasts.push(m),
      }),
      { newCount: 0, toasted: false },
    );
    assert.deepEqual(
      initWelcomeBack({
        doc: d2,
        nowMs,
        profileMod: {
          getProfile: () => ({ visits: 2 }),
          getPreviousVisit: () => "invalid-date",
        },
        toastFn: (m) => toasts.push(m),
      }),
      { newCount: 0, toasted: false },
    );

    // Returning visit with 1 newer item -> badge visible + toast once
    const d3 = makeDoc(["2026-12-20", "2026-12-01"]);
    const r3 = initWelcomeBack({
      doc: d3,
      nowMs,
      profileMod: {
        getProfile: () => ({ visits: 2 }),
        getPreviousVisit: () => "2026-12-10T00:00:00Z",
      },
      toastFn: (m) => toasts.push(m),
    });
    assert.deepEqual(r3, { newCount: 1, toasted: true });
    assert.equal(d3._badges[0].hidden, false);
    assert.equal(d3._badges[1].hidden, true);
    assert.equal(toasts.length, 1);

    // Second navigation in same session -> badge still visible, no duplicate toast
    const d4 = makeDoc(["2026-12-20", "2026-12-01"]);
    const r4 = initWelcomeBack({
      doc: d4,
      nowMs,
      profileMod: {
        getProfile: () => ({ visits: 2 }),
        getPreviousVisit: () => "2026-12-10T00:00:00Z",
      },
      toastFn: (m) => toasts.push(m),
    });
    assert.deepEqual(r4, { newCount: 1, toasted: false });
    assert.equal(d4._badges[0].hidden, false);
    assert.equal(toasts.length, 1);
  } finally {
    globalThis.window = prevWin;
  }
});

test("TR-E8 & TR-E9 shaders and Tier 3 scale cap conform to GLSL3 contracts", () => {
  assert.equal(staticShader.name, "static");
  assert.match(staticShader.frag, /^#version 300 es/m);
  assert.match(staticShader.frag, /uniform\s+float\s+uProgress\s*;/);

  assert.equal(bloomShaders.threshold.name, "bloom-threshold");
  assert.equal(bloomShaders.blur.name, "bloom-blur");
  assert.doesNotMatch(bloomShaders.blur.frag, /\b(for|while)\s*\(/);

  // Tier 3 scale=2 caps at 1280x720 even on 4K viewports
  const cap = computeInternalSize(3840, 2160, { trPx: 4, scale: 2 });
  assert.equal(cap.width, 1280);
  assert.equal(cap.height, 720);
  const fhd = computeInternalSize(1920, 1080, { trPx: 4, scale: 2 });
  assert.equal(fhd.width, 960);
  assert.equal(fhd.height, 540);
});
