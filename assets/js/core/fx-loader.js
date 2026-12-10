/**
 * fx-loader.js — Lazy, tier-gated WebGL FX loader.
 *
 * Implements `04-technical-architecture.md §4.4`, `§5`, and `SPEC.md §5.2`:
 * - Wave 1: when `tier < 2`, return early with zero network fetches.
 * - When `tier >= 2`, dynamic-import `../fx/index.js` inside `try/catch`;
 *   on failure, fall back cleanly to `data-fx="1"`, keep `[data-fx-fallback]`
 *   visible, and dispatch `tr:fxfail` with zero uncaught rejections.
 */

import * as settings from './settings.js';

let activeFx = null;
let loadingPromise = null;
let listenersAttached = false;

function showFallbackElements() {
  if (typeof document === 'undefined') return;
  const fallbacks = document.querySelectorAll('[data-fx-fallback]');
  for (const el of fallbacks) {
    el.removeAttribute('hidden');
  }
}

function dispatchFxFail(reason) {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.fx = '1';
  showFallbackElements();
  document.dispatchEvent(new CustomEvent('tr:fxfail', { detail: { reason } }));
}

function attachRuntimeListeners() {
  if (listenersAttached || typeof document === 'undefined') return;
  listenersAttached = true;

  settings.subscribe((next) => {
    if (next.fx < 2) {
      if (activeFx) {
        try {
          activeFx.destroy?.();
        } catch {
          // Ignore teardown errors.
        }
        activeFx = null;
        showFallbackElements();
      }
      return;
    }

    if (activeFx) {
      try {
        activeFx.setTier?.(next.fx);
        activeFx.setTheme?.(next.theme);
      } catch {
        // Ignore runtime update errors.
      }
    } else {
      void maybeLoadFX({ tier: next.fx, settings: next });
    }
  });

  document.addEventListener('tr:fxretry', () => {
    void maybeLoadFX({ force: true });
  });

  document.addEventListener('tr:fxfail', (event) => {
    if (event?.detail?.reason === 'load-failed') return;
    if (activeFx) {
      try {
        activeFx.destroy?.();
      } catch {
        // Ignore teardown errors.
      }
      activeFx = null;
    }
    document.documentElement.dataset.fx = '1';
    showFallbackElements();
  });
}

/**
 * Load and mount the FX bundle only when `tier >= 2`.
 *
 * @param {object} [ctx]
 * @param {number} [ctx.tier]
 * @param {object} [ctx.settings]
 * @param {Element|null} [ctx.root]
 * @param {boolean} [ctx.force]
 * @returns {Promise<object|null>}
 */
export async function maybeLoadFX(ctx = {}) {
  attachRuntimeListeners();

  const resolvedSettings = ctx?.settings ?? settings.get();
  const tier = Number(ctx?.tier ?? resolvedSettings.fx);

  if (!Number.isFinite(tier) || tier < 2) {
    if (activeFx) {
      try {
        activeFx.destroy?.();
      } catch {
        // Ignore teardown errors.
      }
      activeFx = null;
      showFallbackElements();
    }
    return null;
  }

  if (ctx?.force && activeFx) {
    try {
      activeFx.destroy?.();
    } catch {
      // Ignore teardown errors.
    }
    activeFx = null;
  }

  if (activeFx) {
    activeFx.setTier?.(tier);
    return activeFx;
  }

  if (loadingPromise && !ctx?.force) {
    return loadingPromise;
  }

  loadingPromise = (async () => {
    try {
      const fxMod = await import('../fx/index.js');
      const root =
        ctx?.root ??
        (typeof document !== 'undefined' ? document.querySelector('[data-fx-canvas]') : null);
      const mounted = await fxMod.mount({
        root,
        tier,
        settings: resolvedSettings
      });
      activeFx = mounted || null;
      return activeFx;
    } catch {
      dispatchFxFail('load-failed');
      return null;
    } finally {
      loadingPromise = null;
    }
  })();

  return loadingPromise;
}
