/**
 * outbound.js — Delegated outbound CTA click tracking (`tr:outbound`, `tr:itch-click`)
 * and optional GA4 forwarding when `window.gtag` is defined.
 *
 * Never calls `event.preventDefault()` so native link navigation (`target="_blank"`,
 * middle-click, modified clicks) is always preserved.
 */

const activeDocs = new WeakMap();

function normalizePlatform(raw) {
  const value = String(raw || "")
    .trim()
    .toLowerCase();
  if (value === "itchio" || value === "itch") return "itch";
  return value;
}

function isItchHostname(urlString) {
  if (!urlString) return false;
  try {
    const base =
      typeof window !== "undefined" && window.location?.href
        ? window.location.href
        : "https://tamalrosita.com";
    const parsed = new URL(urlString, base);
    const host = parsed.hostname.toLowerCase();
    return host === "itch.io" || host.endsWith(".itch.io");
  } catch {
    return false;
  }
}

function readAttr(el, datasetKey, attrName) {
  if (
    el?.dataset &&
    Object.prototype.hasOwnProperty.call(el.dataset, datasetKey)
  ) {
    return el.dataset[datasetKey] ?? "";
  }
  return el?.getAttribute?.(attrName) ?? "";
}

function buildPayload(link) {
  const url = link.href || link.getAttribute?.("href") || "";
  const rawPlatform = readAttr(link, "outbound", "data-outbound");
  let platform = normalizePlatform(rawPlatform);
  const itchByHost = isItchHostname(url);

  if (!platform && itchByHost) {
    platform = "itch";
  }

  const placement =
    readAttr(link, "outboundPlacement", "data-outbound-placement") || "";
  const gameSlug = readAttr(link, "gameSlug", "data-game-slug") || "";
  const lang = document.documentElement?.lang || "en";

  return {
    isItch: platform === "itch" || itchByHost,
    detail: {
      platform,
      url,
      surface: placement,
      placement,
      gameSlug,
      lang,
    },
  };
}

function dispatchEvent(name, detail) {
  const EventCtor =
    typeof CustomEvent === "function"
      ? CustomEvent
      : typeof window !== "undefined" &&
          typeof window.CustomEvent === "function"
        ? window.CustomEvent
        : null;

  if (!EventCtor) return;
  document.dispatchEvent(new EventCtor(name, { detail }));
}

function forwardGtag(isItch, detail) {
  if (typeof window === "undefined" || typeof window.gtag !== "function") {
    return;
  }
  if (isItch) {
    window.gtag("event", "itch_click", {
      game_slug: detail.gameSlug || undefined,
      surface: detail.surface,
      link_url: detail.url,
      language: detail.lang,
    });
  } else {
    window.gtag("event", "outbound_click", {
      platform: detail.platform,
      surface: detail.surface,
      link_url: detail.url,
      language: detail.lang,
    });
  }
}

function findOutboundLink(target) {
  if (!target) return null;
  if (typeof target.closest === "function") {
    return target.closest("a[data-outbound]");
  }
  let node = target;
  while (node) {
    if (
      String(node.tagName || "").toUpperCase() === "A" &&
      (node.hasAttribute?.("data-outbound") ||
        (node.dataset &&
          Object.prototype.hasOwnProperty.call(node.dataset, "outbound")))
    ) {
      return node;
    }
    node = node.parentNode || node.parentElement || null;
  }
  return null;
}

export function initOutboundTracking() {
  if (typeof document === "undefined") {
    return { destroy() {} };
  }

  const existingCleanup = activeDocs.get(document);
  if (typeof existingCleanup === "function") {
    existingCleanup();
  }

  const docRef = document;

  const handleEvent = (event) => {
    if (!event) return;
    if (event.type === "click") {
      if (event.button !== undefined && event.button !== 0) return;
    } else if (event.type === "auxclick") {
      if (event.button !== 1) return;
    } else {
      return;
    }

    const link = findOutboundLink(event.target);
    if (!link) return;
    if (link.getAttribute?.("aria-disabled") === "true") return;

    const { isItch, detail } = buildPayload(link);
    dispatchEvent("tr:outbound", detail);
    if (isItch) {
      dispatchEvent("tr:itch-click", detail);
    }
    forwardGtag(isItch, detail);
  };

  docRef.addEventListener("click", handleEvent);
  docRef.addEventListener("auxclick", handleEvent);

  const destroy = () => {
    docRef.removeEventListener("click", handleEvent);
    docRef.removeEventListener("auxclick", handleEvent);
    if (activeDocs.get(docRef) === destroy) {
      activeDocs.delete(docRef);
    }
  };

  activeDocs.set(docRef, destroy);
  return { destroy };
}
