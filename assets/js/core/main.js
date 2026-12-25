/**
 * main.js — Core ES module entry point for `_layouts/base.html`.
 *
 * Reconciles capability detection with stored/URL settings, handles the
 * `?untranslated=1` toast notice, and schedules FX loading strictly after
 * `window` `'load'` + `requestIdleCallback` (deferring while `document.hidden`).
 */

import * as settings from './settings.js';
import * as capabilities from './capabilities.js';
import { maybeLoadFX } from './fx-loader.js';
import { initSfx } from './sfx.js';
import { showToast } from '../ui/toast.js';
import { initNav } from '../ui/nav.js';
import { initSettingsDialog } from '../ui/settings-dialog.js';
import { initReveals } from '../ui/reveals.js';
import { initOutboundTracking } from '../ui/outbound.js';
import { initAnalytics } from './analytics.js';
import { initEasterEggs } from '../ui/konami.js';

const UNTRANSLATED_COPY = {
  en: "That page isn't in English yet — landed on Home.",
  es: 'Aún no está en español — te trajimos al Inicio.'
};

function applyResolvedAttributes(resolved) {
  if (typeof document === 'undefined' || !document.documentElement) return;
  const ds = document.documentElement.dataset;
  ds.theme = resolved.theme;
  ds.fx = String(resolved.fx);
  ds.motion = resolved.motion;
  ds.sound = resolved.sound ? 'on' : 'off';
  ds.text = resolved.text;
  ds.crt = String(resolved.crt);
}

function handleUntranslatedParam() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.get('untranslated') !== '1') return;

    url.searchParams.delete('untranslated');
    const cleanUrl = `${url.pathname}${url.search}${url.hash}`;
    window.history?.replaceState?.(null, '', cleanUrl);

    const lang = (document.documentElement.lang || 'en').slice(0, 2);
    showToast(UNTRANSLATED_COPY[lang] || UNTRANSLATED_COPY.en);
  } catch {
    // Ignore malformed URL or restricted history API.
  }
}

function scheduleIdle(fn) {
  if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(fn, { timeout: 2000 });
  } else {
    setTimeout(fn, 200);
  }
}

function schedulePostLoadEnhancements() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  let trophiesLoaded = false;
  const ensureTrophies = () => {
    if (trophiesLoaded) return;
    trophiesLoaded = true;
    void import('./trophies.js').then((m) => {
      m.initTrophies?.();
      void import('../ui/welcome-back.js').then((w) => w.initWelcomeBack?.());
    });
  };

  document.addEventListener('click', (event) => {
    if (event.target?.closest?.('[data-settings-open]')) {
      ensureTrophies();
    }
  }, { capture: true, passive: true });

  const runIdle = () => {
    scheduleIdle(() => {
      initAnalytics();
      ensureTrophies();
      const current = settings.get();
      void maybeLoadFX({ tier: current.fx, settings: current });
    });
  };

  const triggerWhenVisible = () => {
    if (document.hidden) {
      const onVisible = () => {
        if (!document.hidden) {
          document.removeEventListener('visibilitychange', onVisible);
          runIdle();
        }
      };
      document.addEventListener('visibilitychange', onVisible);
      return;
    }
    runIdle();
  };

  if (document.readyState === 'complete') {
    triggerWhenVisible();
  } else {
    window.addEventListener('load', triggerWhenVisible, { once: true });
  }
}

function initPageEnhancements() {
  if (typeof document === 'undefined') return;

  if (document.querySelector('[data-boot-host]')) {
    void import('../ui/boot-overlay.js').then((m) => m.initBootOverlay?.());
  }
  if (document.querySelector('[data-hero-hint-btn]')) {
    void import('../ui/hero-hint.js').then((m) => m.initHeroHint?.());
  }
  const carousels = document.querySelectorAll('[data-carousel]');
  if (carousels.length > 0) {
    void import('../ui/carousel.js').then((m) => {
      carousels.forEach((el) => m.initCarousel?.(el));
    });
    void import('../ui/gamepad-nav.js').then((m) => m.initGamepadNav?.());
  } else if (typeof window !== 'undefined') {
    let padLoaded = false;
    const loadPad = () => {
      if (padLoaded) return;
      padLoaded = true;
      void import('../ui/gamepad-nav.js').then((m) => m.initGamepadNav?.());
    };
    try {
      const pads = typeof navigator !== 'undefined' ? navigator.getGamepads?.() : null;
      if (pads && Array.from(pads).some(Boolean)) loadPad();
      else window.addEventListener('gamepadconnected', loadPad, { once: true });
    } catch {
      // Ignore blocked Gamepad API.
    }
  }
  if (document.querySelector('[data-scroll-strip]')) {
    void import('../ui/scroll-strip.js').then((m) => m.initScrollStrips?.());
  }
  if (document.querySelector('[data-library]')) {
    void import('../ui/library-filter.js').then((m) => m.initLibraryFilter?.());
  }
  if (document.querySelector('[data-share-btn]')) {
    void import('../ui/share.js').then((m) => m.initShare?.());
  }
  if (document.querySelector('[data-lightbox]') && document.querySelector('[data-lightbox-trigger]')) {
    void import('../ui/lightbox.js').then((m) => m.initLightbox?.());
  }
  if (document.querySelector('[data-lazy-video]')) {
    void import('../ui/lazy-video.js').then((m) => m.initLazyVideos?.());
  }
  if (document.querySelector('[data-gameover]')) {
    void import('../ui/gameover-404.js').then((m) => m.initGameOver404?.());
  }
  if (document.querySelector('[data-console-boot]')) {
    void import('../ui/console-boot.js').then((m) => m.initConsoleBoot?.());
  }
}

function initTamalCatchDelegation() {
  if (typeof document === 'undefined') return;
  document.addEventListener('click', async (event) => {
    const copyBtn = event.target?.closest?.('[data-copy-target]');
    if (copyBtn) {
      const sel = copyBtn.getAttribute('data-copy-target');
      const target = sel ? document.querySelector(sel) : null;
      const text = target?.textContent?.trim();
      if (text && typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(text);
          const lang = (document.documentElement.lang || 'en').slice(0, 2);
          showToast(lang === 'es' ? '¡Texto copiado!' : 'Copied!');
        } catch {
          // Clipboard may be restricted.
        }
      }
      return;
    }

    const trigger = event.target?.closest?.('[data-game-launch="tamal-catch"]');
    if (!trigger || trigger.disabled || trigger.getAttribute('aria-disabled') === 'true') return;
    event.preventDefault();
    const { openTamalCatchDialog } = await import('../games/tamal-catch.js');
    openTamalCatchDialog(trigger);
  });
}

function boot() {
  const current = settings.get();
  const caps = capabilities.detect({ motion: current.motion });
  const resolved = {
    ...current,
    fx: caps.tier,
    motion: caps.motion
  };

  applyResolvedAttributes(resolved);
  handleUntranslatedParam();
  initSfx();
  initNav();
  initSettingsDialog();
  initOutboundTracking();
  initEasterEggs();
  initReveals();
  initPageEnhancements();
  initTamalCatchDelegation();
  schedulePostLoadEnhancements();
}

boot();
