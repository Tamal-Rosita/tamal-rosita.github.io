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
import { showToast } from '../ui/toast.js';
import { initNav } from '../ui/nav.js';
import { initSettingsDialog } from '../ui/settings-dialog.js';
import { initLazyVideos } from '../ui/lazy-video.js';
import { initGameOver404 } from '../ui/gameover-404.js';
import { initConsoleBoot } from '../ui/console-boot.js';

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

function scheduleFX() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  const triggerWhenVisible = () => {
    if (document.hidden) {
      const onVisible = () => {
        if (!document.hidden) {
          document.removeEventListener('visibilitychange', onVisible);
          scheduleIdle(() => {
            const current = settings.get();
            void maybeLoadFX({ tier: current.fx, settings: current });
          });
        }
      };
      document.addEventListener('visibilitychange', onVisible);
      return;
    }

    scheduleIdle(() => {
      const current = settings.get();
      void maybeLoadFX({ tier: current.fx, settings: current });
    });
  };

  if (document.readyState === 'complete') {
    triggerWhenVisible();
  } else {
    window.addEventListener('load', triggerWhenVisible, { once: true });
  }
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
  initNav();
  initSettingsDialog();
  initLazyVideos();
  initGameOver404();
  initConsoleBoot();
  scheduleFX();
}

boot();
