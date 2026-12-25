/**
 * scroll-strip.js — Progressive prev/next button helper for `[data-scroll-strip]`.
 *
 * Keeps native horizontal scroll-snap fully functional with zero JS while wiring
 * `.js-only` `[data-scroll-strip-prev]` and `[data-scroll-strip-next]` controls
 * and respecting `data-motion="reduced"` / `prefers-reduced-motion`.
 */

const initializedStrips = new WeakSet();

function isReducedMotion() {
  if (
    typeof document !== "undefined" &&
    document.documentElement?.dataset?.motion === "reduced"
  ) {
    return true;
  }
  if (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function"
  ) {
    return Boolean(
      window.matchMedia("(prefers-reduced-motion: reduce)")?.matches,
    );
  }
  return false;
}

function getScrollStep(track) {
  const firstItem = track.firstElementChild;
  if (firstItem && typeof firstItem.getBoundingClientRect === "function") {
    const rect = firstItem.getBoundingClientRect();
    if (rect.width > 0) {
      return Math.max(200, Math.round(rect.width + 16));
    }
  }
  if (track.clientWidth > 0) {
    return Math.max(200, Math.round(track.clientWidth * 0.75));
  }
  return 260;
}

function scrollTrackBy(track, delta) {
  const behavior = isReducedMotion() ? "auto" : "smooth";
  if (typeof track.scrollBy === "function") {
    try {
      track.scrollBy({ left: delta, behavior });
      return;
    } catch {
      // Fallback for older/stubbed DOM environments
    }
  }
  track.scrollLeft = (track.scrollLeft || 0) + delta;
}

export function initScrollStrips(
  root = typeof document !== "undefined" ? document : null,
) {
  if (!root || typeof window === "undefined") {
    return null;
  }

  const tracks = [];
  if (
    typeof root.matches === "function" &&
    root.matches("[data-scroll-strip]")
  ) {
    tracks.push(root);
  }
  if (typeof root.querySelectorAll === "function") {
    for (const el of root.querySelectorAll("[data-scroll-strip]")) {
      if (!tracks.includes(el)) {
        tracks.push(el);
      }
    }
  }

  if (tracks.length === 0) {
    return null;
  }

  const cleanups = [];

  for (const track of tracks) {
    if (initializedStrips.has(track)) {
      continue;
    }

    const region =
      track.closest?.("[data-scroll-strip-region]") ||
      track.closest?.(".tr-section") ||
      track.parentElement;

    const prevBtn = region?.querySelector?.("[data-scroll-strip-prev]") || null;
    const nextBtn = region?.querySelector?.("[data-scroll-strip-next]") || null;

    if (!prevBtn && !nextBtn) {
      continue;
    }

    initializedStrips.add(track);

    const updateButtons = () => {
      const clientWidth = track.clientWidth || 0;
      const scrollWidth = track.scrollWidth || 0;
      if (clientWidth <= 0 || scrollWidth <= 0) {
        return;
      }

      const maxScroll = Math.max(0, scrollWidth - clientWidth);
      const scrollLeft = Math.max(0, track.scrollLeft || 0);
      const atStart = scrollLeft <= 2;
      const atEnd = maxScroll <= 2 || scrollLeft >= maxScroll - 2;

      if (prevBtn) {
        prevBtn.disabled = atStart;
      }
      if (nextBtn) {
        nextBtn.disabled = atEnd;
      }
    };

    const onPrev = () => {
      scrollTrackBy(track, -getScrollStep(track));
    };

    const onNext = () => {
      scrollTrackBy(track, getScrollStep(track));
    };

    if (prevBtn) {
      prevBtn.addEventListener("click", onPrev);
      cleanups.push(() => prevBtn.removeEventListener("click", onPrev));
    }

    if (nextBtn) {
      nextBtn.addEventListener("click", onNext);
      cleanups.push(() => nextBtn.removeEventListener("click", onNext));
    }

    track.addEventListener("scroll", updateButtons, { passive: true });
    cleanups.push(() => track.removeEventListener("scroll", updateButtons));

    window.addEventListener("resize", updateButtons, { passive: true });
    cleanups.push(() => window.removeEventListener("resize", updateButtons));

    updateButtons();
  }

  if (cleanups.length === 0) {
    return null;
  }

  return {
    destroy() {
      for (const fn of cleanups) {
        fn();
      }
    },
  };
}
