/**
 * reveals.js — Progressive scroll-triggered `[data-reveal]` choreography (TR-B4).
 *
 * - Leaves all `[data-reveal]` elements visible when `IntersectionObserver` is
 *   unavailable or reduced motion (`data-motion="reduced"` or OS preference) is active.
 * - Keeps above/within-viewport elements (`rect.top < window.innerHeight * 0.92`)
 *   immediately visible and marks below-fold elements `pending` with `--tr-reveal-i` (0..4).
 * - Subscribes to `tr:settings` so switching motion to `'reduced'` immediately reveals
 *   all blocks and disconnects the observer.
 * - Includes `pageshow` (bfcache) and a 1500ms scroll-stop safety net so no in-viewport
 *   element ever stays `pending`.
 */

import * as settings from "../core/settings.js";

const REVEAL_SELECTOR = "[data-reveal]";
const INITIAL_VIEWPORT_RATIO = 0.92;
const STAGGER_BUCKETS = 5; // 0..4 (0ms..160ms at 40ms per step)
const SCROLL_SAFETY_MS = 1500;

function isMotionReduced() {
  if (typeof document === "undefined" || typeof window === "undefined")
    return true;
  if (document.documentElement?.dataset?.motion === "reduced") return true;
  return Boolean(
    window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches,
  );
}

function getViewportHeight() {
  if (typeof window === "undefined") return 0;
  return window.innerHeight || document.documentElement?.clientHeight || 0;
}

function revealAllInDocument(root) {
  const nodes = root.querySelectorAll(REVEAL_SELECTOR);
  for (const el of nodes) {
    if (el.dataset) {
      delete el.dataset.revealInstant;
      el.dataset.reveal = "visible";
    }
  }
}

export function initReveals({
  root = typeof document !== "undefined" ? document : null,
} = {}) {
  if (
    typeof document === "undefined" ||
    typeof window === "undefined" ||
    !root
  ) {
    return null;
  }

  if (typeof window.IntersectionObserver !== "function" || isMotionReduced()) {
    // Ensure nothing already marked pending stays hidden in reduced-motion / no-IO mode.
    const nodes = root.querySelectorAll(REVEAL_SELECTOR);
    for (const el of nodes) {
      if (el.dataset?.reveal === "pending") {
        delete el.dataset.revealInstant;
        el.dataset.reveal = "visible";
      }
    }
    return null;
  }

  const elements = Array.from(root.querySelectorAll(REVEAL_SELECTOR));
  if (elements.length === 0) {
    return null;
  }

  const pending = new Set();
  const vh = getViewportHeight();
  let observer = null;
  let scrollTimer = null;
  let destroyed = false;

  const markVisible = (el, { instant = false } = {}) => {
    if (!el?.dataset) return;
    if (instant) {
      el.dataset.revealInstant = "true";
    } else {
      delete el.dataset.revealInstant;
    }
    el.dataset.reveal = "visible";
    pending.delete(el);
    observer?.unobserve(el);
  };

  const clearScrollTimer = () => {
    if (scrollTimer !== null) {
      clearTimeout(scrollTimer);
      scrollTimer = null;
    }
  };

  const revealInViewport = () => {
    if (destroyed || pending.size === 0) return;
    const currentVh = getViewportHeight();
    for (const el of Array.from(pending)) {
      const rect =
        typeof el.getBoundingClientRect === "function"
          ? el.getBoundingClientRect()
          : null;
      if (!rect || currentVh <= 0 || rect.top < currentVh) {
        markVisible(el);
      }
    }
    if (pending.size === 0) {
      cleanupAll();
    }
  };

  const onIntersect = (entries) => {
    if (destroyed) return;
    for (const entry of entries) {
      if (entry.isIntersecting || entry.intersectionRatio > 0) {
        markVisible(entry.target);
      }
    }
    if (pending.size === 0) {
      cleanupAll();
    }
  };

  observer = new window.IntersectionObserver(onIntersect, {
    threshold: 0.12,
    rootMargin: "0px 0px -24px 0px",
  });

  let pendingIndex = 0;
  for (const el of elements) {
    const rect =
      typeof el.getBoundingClientRect === "function"
        ? el.getBoundingClientRect()
        : null;
    const isInitiallyVisible =
      !rect || vh <= 0 || rect.top < vh * INITIAL_VIEWPORT_RATIO;

    if (isInitiallyVisible) {
      markVisible(el, { instant: el.dataset?.reveal !== "pending" });
    } else {
      el.dataset.reveal = "pending";
      delete el.dataset.revealInstant;
      el.style?.setProperty?.(
        "--tr-reveal-i",
        String(pendingIndex % STAGGER_BUCKETS),
      );
      pendingIndex += 1;
      pending.add(el);
      observer.observe(el);
    }
  }

  if (pending.size === 0) {
    observer.disconnect();
    return {
      destroy() {
        destroyed = true;
      },
    };
  }

  const onScroll = () => {
    if (destroyed || pending.size === 0) return;
    clearScrollTimer();
    scrollTimer = setTimeout(revealInViewport, SCROLL_SAFETY_MS);
  };

  const onPageShow = () => {
    revealInViewport();
  };

  const unsubscribeSettings = settings.subscribe((resolved) => {
    if (destroyed) return;
    if (resolved?.motion === "reduced") {
      revealAllInDocument(root);
      pending.clear();
      cleanupAll();
    }
  });

  function cleanupAll() {
    if (destroyed) return;
    destroyed = true;
    clearScrollTimer();
    observer?.disconnect();
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("pageshow", onPageShow);
    unsubscribeSettings();
  }

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("pageshow", onPageShow);

  return {
    destroy: cleanupAll,
  };
}
