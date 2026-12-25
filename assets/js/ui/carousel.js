/**
 * carousel.js — Progressive Game Select carousel (`TR-C3`).
 *
 * Implements `04-technical-architecture.md §4.3–4.5, §12 A-02` and `WS-C-home.md`:
 * - Exports `initCarousel(rootEl)` and `getCarousel(rootEl)` (WeakMap + `rootEl._trCarousel`).
 * - Enhances `[data-carousel]` with centering, `aria-current="true"`, info-panel updates
 *   via safe DOM APIs (`textContent` / `createElement`), `tr:select` events, SFX cues,
 *   keyboard navigation (`ArrowLeft`, `ArrowRight`, `Home`, `End`) with focus tracking,
 *   click-to-select vs click-selected-to-navigate, and debounced scroll/swipe sync.
 */

import { play as playSfx } from "../core/sfx.js";

const CAROUSEL_MAP = new WeakMap();
const SCROLL_DEBOUNCE_MS = 120;
const PROGRAMMATIC_SCROLL_LOCK_MS = 450;
const MAX_HOOK_CHARS = 280;

function clampHook(text) {
  const clean = String(text || "").trim();
  if (clean.length <= MAX_HOOK_CHARS) return clean;
  return `${clean.slice(0, MAX_HOOK_CHARS - 1).trimEnd()}…`;
}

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

function createCustomEvent(name, detail) {
  const EventCtor =
    typeof CustomEvent === "function"
      ? CustomEvent
      : typeof window !== "undefined" &&
          typeof window.CustomEvent === "function"
        ? window.CustomEvent
        : null;
  if (EventCtor) {
    return new EventCtor(name, { detail });
  }
  if (typeof Event === "function") {
    const ev = new Event(name);
    ev.detail = detail;
    return ev;
  }
  return null;
}

function readAttr(el, dataKey, attrName) {
  if (!el) return "";
  if (
    el.dataset &&
    dataKey in el.dataset &&
    el.dataset[dataKey] !== undefined
  ) {
    return String(el.dataset[dataKey]);
  }
  if (typeof el.getAttribute === "function") {
    const val = el.getAttribute(attrName);
    if (val !== null && val !== undefined) return String(val);
  }
  return "";
}

function readItemMeta(item) {
  const card = item.matches?.("[data-game-card]")
    ? item
    : item.querySelector?.("[data-game-card]") || null;
  const link = item.querySelector?.(".tr-game-card__link, a[href]") || null;
  const descEl = item.querySelector?.(".tr-game-card__desc") || null;

  const slug =
    readAttr(item, "slug", "data-slug") || readAttr(card, "slug", "data-slug");
  const cover =
    readAttr(item, "cover", "data-cover") ||
    readAttr(card, "cover", "data-cover");
  const consoleType =
    readAttr(item, "console", "data-console") ||
    readAttr(card, "console", "data-console") ||
    "generic";
  const accent =
    readAttr(item, "accent", "data-accent") ||
    readAttr(card, "accent", "data-accent");
  const year =
    readAttr(item, "year", "data-year") || readAttr(card, "year", "data-year");
  const featured =
    (readAttr(item, "featured", "data-featured") ||
      readAttr(card, "featured", "data-featured")) === "true";

  const title =
    readAttr(item, "title", "data-title") ||
    readAttr(card, "title", "data-title") ||
    link?.textContent?.trim() ||
    "";

  const hook =
    readAttr(item, "hook", "data-hook") ||
    readAttr(card, "hook", "data-hook") ||
    descEl?.textContent?.trim() ||
    "";

  const itchOnly =
    (readAttr(item, "itchOnly", "data-itch-only") ||
      readAttr(card, "itchOnly", "data-itch-only")) === "true";

  const playable =
    (readAttr(item, "playable", "data-playable") ||
      readAttr(card, "playable", "data-playable")) === "true";

  const playUrl =
    readAttr(item, "playUrl", "data-play-url") ||
    readAttr(card, "playUrl", "data-play-url") ||
    "";

  const url =
    readAttr(item, "url", "data-url") ||
    readAttr(card, "url", "data-url") ||
    link?.getAttribute?.("href") ||
    "";

  const rawPlatforms =
    readAttr(item, "platforms", "data-platforms") ||
    readAttr(card, "platforms", "data-platforms") ||
    "";
  const platforms = rawPlatforms
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);

  const jam =
    readAttr(item, "jam", "data-jam") || readAttr(card, "jam", "data-jam");

  return {
    slug,
    cover,
    console: consoleType,
    accent,
    featured,
    year,
    title,
    hook,
    url,
    playUrl,
    platforms,
    jam,
    playable,
    itchOnly,
  };
}

function clearElement(el) {
  if (!el) return;
  while (el.firstChild) {
    el.removeChild(el.firstChild);
  }
}

function createBadge(text, variant) {
  const span = document.createElement("span");
  span.className = `tr-badge tr-badge--${variant}`;
  span.textContent = text;
  return span;
}

function resolveTargets(rootEl) {
  if (!rootEl) return null;
  const isRegion =
    rootEl.hasAttribute?.("data-carousel-region") ||
    rootEl.classList?.contains?.("tr-carousel");

  const region = isRegion
    ? rootEl
    : rootEl.closest?.("[data-carousel-region]") ||
      rootEl.parentElement ||
      rootEl;

  const track =
    rootEl.hasAttribute?.("data-carousel") ||
    rootEl.classList?.contains?.("tr-carousel__track")
      ? rootEl
      : rootEl.querySelector?.("[data-carousel]") ||
        region?.querySelector?.("[data-carousel]") ||
        rootEl;

  return { region, track };
}

/**
 * Retrieve the carousel controller attached to `rootEl` (or its track/region).
 *
 * @param {Element|null|undefined} rootEl
 * @returns {{ select: Function, next: Function, prev: Function, getState: Function, destroy: Function } | null}
 */
export function getCarousel(rootEl) {
  if (!rootEl) return null;
  if (CAROUSEL_MAP.has(rootEl)) {
    return CAROUSEL_MAP.get(rootEl);
  }
  if (rootEl._trCarousel) {
    return rootEl._trCarousel;
  }
  const resolved = resolveTargets(rootEl);
  if (resolved) {
    if (CAROUSEL_MAP.has(resolved.track))
      return CAROUSEL_MAP.get(resolved.track);
    if (CAROUSEL_MAP.has(resolved.region))
      return CAROUSEL_MAP.get(resolved.region);
    if (resolved.track?._trCarousel) return resolved.track._trCarousel;
    if (resolved.region?._trCarousel) return resolved.region._trCarousel;
  }
  return null;
}

/**
 * Enhance a `[data-carousel]` element (or `[data-carousel-region]`) with selection,
 * keyboard/pointer/swipe controls, info-panel syncing, and `tr:select` events.
 *
 * @param {Element|null|undefined} rootEl
 * @returns {{ select: Function, next: Function, prev: Function, getState: Function, destroy: Function } | null}
 */
export function initCarousel(rootEl) {
  if (typeof document === "undefined" || !rootEl) return null;

  const existing = getCarousel(rootEl);
  if (existing) return existing;

  const resolved = resolveTargets(rootEl);
  if (!resolved || !resolved.track) return null;

  const { region, track } = resolved;
  const items = Array.from(track.children || []).filter(
    (el) =>
      el &&
      el.nodeType === 1 &&
      (el.classList?.contains?.("tr-carousel__item") || el.tagName === "LI"),
  );
  if (items.length === 0) return null;

  const itemRefs = items.map((item) => ({
    item,
    card: item.matches?.("[data-game-card]")
      ? item
      : item.querySelector?.("[data-game-card]") || null,
    link: item.querySelector?.(".tr-game-card__link, a[href]") || null,
    meta: readItemMeta(item),
  }));

  const prevBtn = region?.querySelector?.("[data-carousel-prev]") || null;
  const nextBtn = region?.querySelector?.("[data-carousel-next]") || null;
  const counterEl = region?.querySelector?.("[data-carousel-counter]") || null;
  const infoEl = region?.querySelector?.("[data-carousel-info]") || null;
  const titleEl = infoEl?.querySelector?.("[data-info-title]") || null;
  const badgesEl = infoEl?.querySelector?.("[data-info-badges]") || null;
  const hookEl = infoEl?.querySelector?.("[data-info-hook]") || null;
  const playEl = infoEl?.querySelector?.("[data-info-play]") || null;
  const playLabelEl = playEl?.querySelector?.("[data-info-play-label]") || null;
  const detailsEl = infoEl?.querySelector?.("[data-info-details]") || null;

  const initialIdx = Math.max(
    0,
    itemRefs.findIndex((entry) =>
      entry.item.classList?.contains?.("is-selected"),
    ),
  );

  let currentIndex = initialIdx;
  let destroyed = false;
  let scrollTimer = null;
  let programmaticScrollUntil = 0;
  let isAutoScrolling = false;

  region?.classList?.add?.("is-enhanced");
  track.classList?.add?.("is-enhanced");

  function updateInfoPanel(meta) {
    if (!infoEl || !meta) return;

    if (titleEl) {
      titleEl.textContent = meta.title;
    }
    if (hookEl) {
      hookEl.textContent = clampHook(meta.hook);
    }

    if (badgesEl) {
      clearElement(badgesEl);
      for (const platform of meta.platforms) {
        badgesEl.appendChild(createBadge(platform, "platform"));
      }
      if (meta.jam) {
        badgesEl.appendChild(createBadge(meta.jam, "jam"));
      }
    }

    if (playEl) {
      if (meta.playUrl) {
        playEl.hidden = false;
        playEl.setAttribute("href", meta.playUrl);
        if (playEl.dataset) {
          playEl.dataset.gameSlug = meta.slug;
        } else {
          playEl.setAttribute("data-game-slug", meta.slug);
        }
        const labelPlayNow =
          readAttr(playEl, "labelPlayNow", "data-label-play-now") || "Play now";
        const labelPlayItch =
          readAttr(playEl, "labelPlayItch", "data-label-play-itch") ||
          "Play on itch.io";
        const nextLabel = meta.playable ? labelPlayNow : labelPlayItch;
        if (playLabelEl) {
          playLabelEl.textContent = nextLabel;
        } else {
          playEl.textContent = nextLabel;
        }
      } else {
        playEl.hidden = true;
      }
    }

    if (detailsEl) {
      if (meta.itchOnly || !meta.url) {
        detailsEl.hidden = true;
      } else {
        detailsEl.hidden = false;
        detailsEl.setAttribute("href", meta.url);
      }
    }
  }

  function centerItem(item) {
    if (!item || !track) return;
    const trackRect = track.getBoundingClientRect?.();
    const itemRect = item.getBoundingClientRect?.();

    let targetLeft = 0;
    if (trackRect && itemRect && (trackRect.width > 0 || itemRect.width > 0)) {
      targetLeft =
        (track.scrollLeft || 0) +
        (itemRect.left - trackRect.left) -
        ((track.clientWidth || trackRect.width) - itemRect.width) / 2;
    } else if (typeof item.offsetLeft === "number") {
      targetLeft =
        item.offsetLeft -
        Math.max(0, ((track.clientWidth || 0) - (item.offsetWidth || 0)) / 2);
    }

    const maxLeft = Math.max(
      0,
      (track.scrollWidth || 0) - (track.clientWidth || 0),
    );
    if (maxLeft > 0) {
      targetLeft = Math.max(0, Math.min(maxLeft, targetLeft));
    } else {
      targetLeft = Math.max(0, targetLeft);
    }

    const behavior = isReducedMotion() ? "auto" : "smooth";
    if (behavior === "smooth") {
      programmaticScrollUntil = Date.now() + PROGRAMMATIC_SCROLL_LOCK_MS;
    } else {
      isAutoScrolling = true;
    }

    if (typeof track.scrollTo === "function") {
      try {
        track.scrollTo({ left: targetLeft, behavior });
      } catch {
        track.scrollLeft = targetLeft;
      }
    } else {
      track.scrollLeft = targetLeft;
    }

    if (behavior !== "smooth") {
      Promise.resolve().then(() => {
        isAutoScrolling = false;
      });
    }
  }

  function applySelection(index, { scroll = true } = {}) {
    const count = itemRefs.length;
    for (let i = 0; i < count; i += 1) {
      const { item, card, link } = itemRefs[i];
      const selected = i === index;
      item.classList?.toggle?.("is-selected", selected);
      card?.classList?.toggle?.("is-selected", selected);
      if (link) {
        if (selected) {
          link.setAttribute("aria-current", "true");
        } else {
          link.removeAttribute("aria-current");
        }
      }
    }

    if (counterEl) {
      counterEl.textContent = `${index + 1} / ${count}`;
    }

    updateInfoPanel(itemRefs[index]?.meta);

    if (scroll) {
      centerItem(itemRefs[index]?.item);
    }
  }

  function dispatchSelect(index, source) {
    const slug = itemRefs[index]?.meta?.slug || "";
    const ev = createCustomEvent("tr:select", { slug, index, source });
    if (ev && typeof document.dispatchEvent === "function") {
      document.dispatchEvent(ev);
    }
  }

  function selectInternal(
    index,
    source = "api",
    { scroll = true, skipSfx = false } = {},
  ) {
    if (destroyed || itemRefs.length === 0) return getState();

    const count = itemRefs.length;
    const parsed = Math.trunc(Number(index));
    const normalized = Number.isFinite(parsed)
      ? ((parsed % count) + count) % count
      : 0;
    const changed = normalized !== currentIndex;

    currentIndex = normalized;
    applySelection(currentIndex, { scroll });

    if (changed && source !== "init") {
      if (!skipSfx) {
        try {
          playSfx("move");
        } catch {
          // Ignore unavailable WebAudio in headless environments.
        }
      }
      dispatchSelect(currentIndex, source);
    }

    return getState();
  }

  function select(index, source = "api") {
    return selectInternal(index, source, { scroll: true, skipSfx: false });
  }

  function next(source = "key") {
    return select(currentIndex + 1, source);
  }

  function prev(source = "key") {
    return select(currentIndex - 1, source);
  }

  function getState() {
    return {
      index: currentIndex,
      count: itemRefs.length,
      slug: itemRefs[currentIndex]?.meta?.slug || "",
    };
  }

  function findNearestItemIndex() {
    const trackRect = track.getBoundingClientRect?.();
    const useRects =
      trackRect &&
      trackRect.width > 0 &&
      itemRefs.some(
        (entry) => (entry.item.getBoundingClientRect?.()?.width || 0) > 0,
      );

    const trackCenter = useRects
      ? trackRect.left + trackRect.width / 2
      : (track.scrollLeft || 0) + (track.clientWidth || 0) / 2;

    let bestIndex = currentIndex;
    let bestDist = Number.POSITIVE_INFINITY;

    for (let i = 0; i < itemRefs.length; i += 1) {
      const item = itemRefs[i].item;
      let itemCenter = 0;
      if (useRects) {
        const rect = item.getBoundingClientRect();
        itemCenter = rect.left + rect.width / 2;
      } else {
        itemCenter = (item.offsetLeft || 0) + (item.offsetWidth || 0) / 2;
      }
      const dist = Math.abs(itemCenter - trackCenter);
      if (dist < bestDist) {
        bestDist = dist;
        bestIndex = i;
      }
    }

    return bestIndex;
  }

  function syncFromScroll() {
    if (destroyed) return;
    if (isAutoScrolling || Date.now() < programmaticScrollUntil) return;
    const nearest = findNearestItemIndex();
    if (nearest !== currentIndex) {
      selectInternal(nearest, "pointer", { scroll: false, skipSfx: false });
    }
  }

  const onTrackScroll = () => {
    if (isAutoScrolling || Date.now() < programmaticScrollUntil) return;
    if (scrollTimer !== null) {
      clearTimeout(scrollTimer);
    }
    scrollTimer = setTimeout(() => {
      scrollTimer = null;
      syncFromScroll();
    }, SCROLL_DEBOUNCE_MS);
  };

  const onTrackScrollEnd = () => {
    if (scrollTimer !== null) {
      clearTimeout(scrollTimer);
      scrollTimer = null;
    }
    isAutoScrolling = false;
    programmaticScrollUntil = 0;
    syncFromScroll();
  };

  const onTrackClick = (event) => {
    const target = event?.target;
    if (!target || typeof target.closest !== "function") return;
    if (target.closest(".tr-game-card__play")) return;

    const item = target.closest(".tr-carousel__item");
    if (
      !item ||
      (typeof track.contains === "function" && !track.contains(item))
    )
      return;

    const clickedIndex = itemRefs.findIndex((entry) => entry.item === item);
    if (clickedIndex === -1) return;

    if (clickedIndex !== currentIndex) {
      event.preventDefault();
      select(clickedIndex, "pointer");
    }
  };

  const onKeyDown = (event) => {
    if (!event || event.defaultPrevented) return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;

    const tag = event.target?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

    let targetIndex = null;
    switch (event.key) {
      case "ArrowRight":
        targetIndex = currentIndex + 1;
        break;
      case "ArrowLeft":
        targetIndex = currentIndex - 1;
        break;
      case "Home":
        targetIndex = 0;
        break;
      case "End":
        targetIndex = itemRefs.length - 1;
        break;
      default:
        return;
    }

    event.preventDefault();

    const activeEl = document.activeElement;
    const focusInsideCard = Boolean(
      activeEl &&
      typeof track.contains === "function" &&
      track.contains(activeEl) &&
      activeEl.closest?.(".tr-carousel__item"),
    );

    select(targetIndex, "key");

    if (focusInsideCard) {
      const nextLink = itemRefs[currentIndex]?.link;
      nextLink?.focus?.({ preventScroll: true });
    }
  };

  const onPrevClick = () => {
    selectInternal(currentIndex - 1, "pointer", {
      scroll: true,
      skipSfx: true,
    });
  };

  const onNextClick = () => {
    selectInternal(currentIndex + 1, "pointer", {
      scroll: true,
      skipSfx: true,
    });
  };

  const keyHost = region || track;
  keyHost.addEventListener("keydown", onKeyDown);
  track.addEventListener("click", onTrackClick);
  track.addEventListener("scroll", onTrackScroll, { passive: true });
  track.addEventListener("scrollend", onTrackScrollEnd, { passive: true });
  prevBtn?.addEventListener("click", onPrevClick);
  nextBtn?.addEventListener("click", onNextClick);

  // Sync initial DOM state cleanly without firing SFX or `tr:select`.
  applySelection(currentIndex, { scroll: false });

  function destroy() {
    if (destroyed) return;
    destroyed = true;

    if (scrollTimer !== null) {
      clearTimeout(scrollTimer);
      scrollTimer = null;
    }

    keyHost.removeEventListener("keydown", onKeyDown);
    track.removeEventListener("click", onTrackClick);
    track.removeEventListener("scroll", onTrackScroll);
    track.removeEventListener("scrollend", onTrackScrollEnd);
    prevBtn?.removeEventListener("click", onPrevClick);
    nextBtn?.removeEventListener("click", onNextClick);

    region?.classList?.remove?.("is-enhanced");
    track.classList?.remove?.("is-enhanced");

    CAROUSEL_MAP.delete(rootEl);
    CAROUSEL_MAP.delete(track);
    if (region) CAROUSEL_MAP.delete(region);

    try {
      delete rootEl._trCarousel;
      delete track._trCarousel;
      if (region) delete region._trCarousel;
    } catch {
      rootEl._trCarousel = undefined;
      track._trCarousel = undefined;
      if (region) region._trCarousel = undefined;
    }
  }

  const api = {
    select,
    next,
    prev,
    getState,
    destroy,
  };

  CAROUSEL_MAP.set(rootEl, api);
  CAROUSEL_MAP.set(track, api);
  rootEl._trCarousel = api;
  track._trCarousel = api;
  if (region && region !== track && region !== rootEl) {
    CAROUSEL_MAP.set(region, api);
    region._trCarousel = api;
  }

  return api;
}
