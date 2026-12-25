/**
 * fx-loader.js — Lazy, tier-gated WebGL & Tier 1 Canvas-2D FX loader.
 *
 * Implements `04-technical-architecture.md §4.4`, `§5`, and `§12 A-01`:
 * - When `tier === 0`: tear down any active FX/Tier 1 instances with zero fetches.
 * - When `tier === 1`: tear down any WebGL FX and dynamic-import
 *   `../fx/fallback2d.js` (`mountTier1`).
 * - When `tier >= 2`: tear down Tier 1 and dynamic-import `../fx/index.js` inside
 *   `try/catch`; on failure or `tr:fxfail`, fall back cleanly to `data-fx="1"`,
 *   keep `[data-fx-fallback]` visible, mount Tier 1 (`fallback2d.js`), and
 *   dispatch `tr:fxfail` with zero uncaught rejections.
 */

import * as settings from "./settings.js";

let activeFx = null;
let activeTier1 = null;
let loadingPromise = null;
let tier1LoadingPromise = null;
let listenersAttached = false;
let desiredTier = null;
let fxLoadFailed = false;
let lastRawFx;

function showFallbackElements() {
  if (typeof document === "undefined") return;
  const fallbacks = document.querySelectorAll("[data-fx-fallback]");
  for (const el of fallbacks) {
    el.removeAttribute("hidden");
  }
}

function destroyFx() {
  if (!activeFx) return;
  try {
    activeFx.destroy?.();
  } catch {
    // Ignore teardown errors.
  }
  activeFx = null;
}

function destroyTier1() {
  if (!activeTier1) return;
  try {
    activeTier1.destroy?.();
  } catch {
    // Ignore teardown errors.
  }
  activeTier1 = null;
}

async function mountTier1Fallback(resolvedSettings, providedRoot = null) {
  if (desiredTier === 0) {
    return null;
  }

  if (activeTier1) {
    try {
      activeTier1.setTheme?.(resolvedSettings?.theme);
      activeTier1.setMotion?.(resolvedSettings?.motion);
      if (resolvedSettings?.crt !== undefined) {
        activeTier1.setCrt?.(resolvedSettings.crt);
      }
    } catch {
      // Ignore runtime update errors.
    }
    return activeTier1;
  }

  if (tier1LoadingPromise) {
    return tier1LoadingPromise;
  }

  tier1LoadingPromise = (async () => {
    try {
      const { mountTier1 } = await import("../fx/fallback2d.js");
      if (
        desiredTier === 0 ||
        (desiredTier !== null && desiredTier >= 2 && activeFx)
      ) {
        return null;
      }
      const root =
        providedRoot ?? (typeof document !== "undefined" ? document : null);
      activeTier1 = mountTier1({ root, settings: resolvedSettings }) || null;
      return activeTier1;
    } catch {
      return null;
    } finally {
      tier1LoadingPromise = null;
    }
  })();

  return tier1LoadingPromise;
}

function dispatchFxFail(reason) {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.fx = "1";
  showFallbackElements();
  document.dispatchEvent(new CustomEvent("tr:fxfail", { detail: { reason } }));
}

function attachRuntimeListeners() {
  if (listenersAttached || typeof document === "undefined") return;
  listenersAttached = true;
  lastRawFx = settings.get()?.raw?.fx;

  settings.subscribe((next) => {
    const nextRawFx = next?.raw?.fx;
    const rawFxChanged = nextRawFx !== lastRawFx;
    lastRawFx = nextRawFx;
    if (rawFxChanged) {
      fxLoadFailed = false;
    }

    const nextTier = Number(next?.fx);

    if (!Number.isFinite(nextTier) || nextTier <= 0) {
      desiredTier = 0;
      destroyFx();
      destroyTier1();
      showFallbackElements();
      return;
    }

    if (nextTier === 1 || (fxLoadFailed && !rawFxChanged)) {
      desiredTier = 1;
      destroyFx();
      document.documentElement.dataset.fx = "1";
      showFallbackElements();
      void mountTier1Fallback(next, null);
      return;
    }

    desiredTier = nextTier;
    if (activeFx) {
      destroyTier1();
      try {
        activeFx.setTier?.(nextTier);
        activeFx.setTheme?.(next.theme);
      } catch {
        // Ignore runtime update errors.
      }
    } else {
      void maybeLoadFX({ tier: nextTier, settings: next });
    }
  });

  document.addEventListener("tr:fxretry", () => {
    fxLoadFailed = false;
    void maybeLoadFX({ force: true });
  });

  document.addEventListener("tr:fxfail", (event) => {
    if (event?.detail?.reason === "load-failed") return;
    fxLoadFailed = true;
    desiredTier = 1;
    destroyFx();
    document.documentElement.dataset.fx = "1";
    showFallbackElements();
    void mountTier1Fallback(settings.get(), null);
  });
}

/**
 * Load and mount the FX or Tier 1 fallback module according to `tier`.
 *
 * @param {object} [ctx]
 * @param {number} [ctx.tier]
 * @param {object} [ctx.settings]
 * @param {Element|Document|null} [ctx.root]
 * @param {boolean} [ctx.force]
 * @returns {Promise<object|null>}
 */
export async function maybeLoadFX(ctx = {}) {
  attachRuntimeListeners();

  const resolvedSettings = ctx?.settings ?? settings.get();
  const tier = Number(ctx?.tier ?? resolvedSettings.fx);

  if (ctx?.force === true) {
    fxLoadFailed = false;
  }

  if (!Number.isFinite(tier) || tier <= 0) {
    desiredTier = 0;
    const hadActive = Boolean(activeFx || activeTier1);
    destroyFx();
    destroyTier1();
    if (hadActive) {
      showFallbackElements();
    }
    return null;
  }

  if (tier === 1 || (fxLoadFailed && !ctx?.force)) {
    desiredTier = 1;
    if (activeFx) {
      destroyFx();
    }
    if (fxLoadFailed && typeof document !== "undefined") {
      document.documentElement.dataset.fx = "1";
    }
    showFallbackElements();
    return mountTier1Fallback(resolvedSettings, ctx?.root ?? null);
  }

  desiredTier = tier;

  if (ctx?.force && activeFx) {
    destroyFx();
  }

  if (activeFx) {
    destroyTier1();
    activeFx.setTier?.(tier);
    return activeFx;
  }

  if (loadingPromise && !ctx?.force) {
    return loadingPromise;
  }

  loadingPromise = (async () => {
    try {
      const fxMod = await import("../fx/index.js");
      if (desiredTier === 0) {
        destroyFx();
        destroyTier1();
        return null;
      }
      if (desiredTier === 1) {
        destroyFx();
        return mountTier1Fallback(resolvedSettings, ctx?.root ?? null);
      }
      destroyTier1();
      const root =
        ctx?.root ??
        (typeof document !== "undefined"
          ? document.querySelector("[data-fx-canvas]")
          : null);
      const mounted = await fxMod.mount({
        root,
        tier,
        settings: resolvedSettings,
      });
      if (desiredTier === 0) {
        try {
          mounted?.destroy?.();
        } catch {
          // Ignore teardown errors.
        }
        destroyFx();
        destroyTier1();
        showFallbackElements();
        return null;
      }
      if (desiredTier === 1) {
        try {
          mounted?.destroy?.();
        } catch {
          // Ignore teardown errors.
        }
        destroyFx();
        return mountTier1Fallback(resolvedSettings, ctx?.root ?? null);
      }
      activeFx = mounted || null;
      return activeFx;
    } catch {
      destroyFx();
      if (desiredTier === 0) {
        destroyTier1();
        showFallbackElements();
        return null;
      }
      fxLoadFailed = true;
      desiredTier = 1;
      dispatchFxFail("load-failed");
      return mountTier1Fallback(resolvedSettings, ctx?.root ?? null);
    } finally {
      loadingPromise = null;
    }
  })();

  return loadingPromise;
}
