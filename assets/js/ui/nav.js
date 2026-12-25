/**
 * nav.js — Sticky HUD compacting, sound toggle sync, and `tr:navigate` events.
 *
 * NOTE: `?untranslated=1` toast handling lives in `core/main.js` and is not
 * duplicated here.
 */

import * as settings from "../core/settings.js";

let sfxModulePromise = null;

function playSfx(name) {
  if (typeof window === "undefined") return;
  if (!sfxModulePromise) {
    sfxModulePromise = import("../core/sfx.js").catch(() => null);
  }
  void sfxModulePromise.then((mod) => {
    mod?.play?.(name);
  });
}

function isModifiedClick(event) {
  return (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  );
}

export function initNav() {
  if (typeof document === "undefined" || typeof window === "undefined") {
    return null;
  }

  const hudEl = document.querySelector("[data-hud]");
  const hudNav = document.querySelector("[data-hud-nav]");
  if (!hudEl && !hudNav) {
    return null;
  }

  const compactTarget = hudEl || hudNav;
  const cleanups = [];

  // 1. Scroll compacting (scrollY > 64)
  let rafId = 0;
  const applyCompact = () => {
    rafId = 0;
    const isCompact = (window.scrollY || 0) > 64;
    compactTarget.dataset.compact = isCompact ? "true" : "false";
  };

  const onScroll = () => {
    if (rafId) return;
    if (typeof window.requestAnimationFrame === "function") {
      rafId = window.requestAnimationFrame(applyCompact);
    } else {
      applyCompact();
    }
  };

  applyCompact();
  window.addEventListener("scroll", onScroll, { passive: true });
  cleanups.push(() => {
    window.removeEventListener("scroll", onScroll);
    if (rafId && typeof window.cancelAnimationFrame === "function") {
      window.cancelAnimationFrame(rafId);
    }
  });

  // 2. Sound toggle sync with reactive settings store
  const soundButtons = Array.from(
    document.querySelectorAll("[data-sound-toggle]"),
  );
  const syncSoundButtons = (resolved) => {
    const isOn = Boolean(resolved?.sound);
    for (const btn of soundButtons) {
      btn.setAttribute("aria-pressed", isOn ? "true" : "false");
      const nextLabel = isOn ? btn.dataset.labelOn : btn.dataset.labelOff;
      if (nextLabel) {
        btn.setAttribute("aria-label", nextLabel);
      }
    }
  };

  if (soundButtons.length > 0) {
    syncSoundButtons(settings.get());
    const unsubscribe = settings.subscribe(syncSoundButtons);
    cleanups.push(unsubscribe);

    for (const btn of soundButtons) {
      const onToggleClick = () => {
        const currentSound = Boolean(settings.get().sound);
        const next = settings.set({ sound: !currentSound });
        if (next.sound) {
          playSfx("select");
        }
      };
      btn.addEventListener("click", onToggleClick);
      cleanups.push(() => btn.removeEventListener("click", onToggleClick));
    }
  }

  // 3. Dispatch `tr:navigate` on internal nav link clicks (never preventDefault)
  const navRoots = [
    hudNav,
    document.querySelector("[data-bottom-tabs]"),
  ].filter(Boolean);
  const onNavClick = (event) => {
    if (isModifiedClick(event)) return;
    const link = event.target?.closest?.("a[href]");
    if (!link) return;
    if (link.target === "_blank" || link.hasAttribute("download")) return;

    try {
      const targetUrl = new URL(link.href, window.location.href);
      if (targetUrl.origin !== window.location.origin) return;
      document.dispatchEvent(
        new CustomEvent("tr:navigate", {
          cancelable: true,
          detail: { href: targetUrl.href },
        }),
      );
    } catch {
      // Ignore malformed URLs.
    }
  };

  for (const root of navRoots) {
    root.addEventListener("click", onNavClick);
    cleanups.push(() => root.removeEventListener("click", onNavClick));
  }

  return {
    destroy() {
      for (const fn of cleanups) {
        fn();
      }
    },
  };
}
