/**
 * analytics.js — Privacy-first, consent-gated, idle-deferred GA4 adapter (TR-I6 / D-09).
 *
 * Guarantees:
 * - Zero third-party requests before window `load` + `requestIdleCallback` AND explicit grant.
 * - Zero PII: sends only sanitized slug / tier / theme / trophy / input payloads.
 * - Safe no-op when offline, blocked by ad blockers, or storage throws SecurityError.
 * - Clears consent and sets `ga-disable-<id>` on `tr:settings-reset` (`all: true`).
 */

export const CONSENT_KEY = "tr.consent.v1";

const ALLOWED_SURFACES = new Set([
  "hero",
  "carousel",
  "library",
  "game",
  "console",
  "about",
  "footer",
]);
const ALLOWED_SOURCES = new Set(["auto", "user", "governor"]);
const ALLOWED_THEMES = new Set(["night", "dmg", "day"]);
const ALLOWED_INPUTS = new Set(["pointer", "key", "pad"]);

let initialized = false;
let gaLoaded = false;
let memoryConsent = null;

function sanitizeSlug(value) {
  if (typeof value !== "string") return "";
  return value
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "")
    .slice(0, 64);
}

export function sanitizeEvent(name, detail = {}) {
  switch (name) {
    case "itch_click": {
      const surface = ALLOWED_SURFACES.has(detail.surface || detail.placement)
        ? detail.surface || detail.placement
        : "unknown";
      const slug = sanitizeSlug(
        detail.game_slug || detail.gameSlug || detail.slug,
      );
      return slug ? { game_slug: slug, surface } : { surface };
    }
    case "fx_tier": {
      const rawTier = Number(detail.tier);
      const tier = Number.isInteger(rawTier)
        ? Math.max(0, Math.min(3, rawTier))
        : 0;
      const source = ALLOWED_SOURCES.has(detail.source)
        ? detail.source
        : "auto";
      return { tier, source };
    }
    case "theme_change": {
      if (!ALLOWED_THEMES.has(detail.theme)) return null;
      return { theme: detail.theme };
    }
    case "trophy": {
      const trophyId = sanitizeSlug(
        detail.trophy_id || detail.id || detail.trophyId,
      );
      return trophyId ? { trophy_id: trophyId } : null;
    }
    case "game_select": {
      const slug = sanitizeSlug(
        detail.game_slug || detail.gameSlug || detail.slug,
      );
      const input = ALLOWED_INPUTS.has(detail.input) ? detail.input : "pointer";
      return slug ? { game_slug: slug, input } : { input };
    }
    default:
      return null;
  }
}

export function readConsent() {
  if (typeof window === "undefined") return memoryConsent;
  try {
    const val = window.localStorage.getItem(CONSENT_KEY);
    if (val === "granted" || val === "denied") return val;
  } catch {
    return memoryConsent;
  }
  return memoryConsent;
}

export function writeConsent(value) {
  if (value !== "granted" && value !== "denied") {
    memoryConsent = null;
    if (typeof window !== "undefined") {
      try {
        window.localStorage.removeItem(CONSENT_KEY);
      } catch {
        // Ignore blocked storage.
      }
    }
    return null;
  }
  memoryConsent = value;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(CONSENT_KEY, value);
    } catch {
      // Ignore blocked storage.
    }
  }
  return value;
}

function getGaId(doc) {
  const meta = doc?.querySelector?.('meta[name="tr-ga-id"]');
  const id = meta?.getAttribute?.("content")?.trim() || "";
  return /^[A-Z0-9-]+$/i.test(id) ? id : "";
}

function injectGtag(gaId, doc) {
  if (!gaId || gaLoaded || !doc?.head) return;
  if (typeof window === "undefined") return;
  gaLoaded = true;

  window[`ga-disable-${gaId}`] = false;
  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== "function") {
    window.gtag = function gtag() {
      window.dataLayer.push(arguments);
    };
  }

  window.gtag("consent", "default", {
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
    analytics_storage: "denied",
  });
  window.gtag("js", new Date());
  window.gtag("consent", "update", { analytics_storage: "granted" });
  window.gtag("config", gaId, {
    anonymize_ip: true,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });

  const script = doc.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`;
  script.onerror = () => {
    // Blocked or offline — fail silently with zero console errors.
  };
  doc.head.appendChild(script);
}

function emitEvent(name, detail) {
  if (readConsent() !== "granted") return false;
  if (typeof window === "undefined" || typeof window.gtag !== "function")
    return false;
  const payload = sanitizeEvent(name, detail);
  if (!payload) return false;
  window.gtag("event", name, payload);
  return true;
}

function scheduleIdleLoad(fn) {
  if (
    typeof window !== "undefined" &&
    typeof window.requestIdleCallback === "function"
  ) {
    window.requestIdleCallback(fn, { timeout: 2000 });
  } else {
    setTimeout(fn, 200);
  }
}

export function initAnalytics({
  doc = typeof document !== "undefined" ? document : null,
} = {}) {
  if (!doc || initialized) return { destroy() {} };
  const gaId = getGaId(doc);
  if (!gaId) return { destroy() {} };

  initialized = true;
  let lastTheme = doc.documentElement?.dataset?.theme || "";
  const banner = doc.querySelector("[data-consent-banner]");
  const acceptBtn = banner?.querySelector?.("[data-consent-accept]");
  const declineBtn = banner?.querySelector?.("[data-consent-decline]");

  const hideBanner = () => {
    if (banner) banner.hidden = true;
  };
  const showBanner = () => {
    if (banner) banner.hidden = false;
  };

  const applyConsentState = (choice) => {
    if (choice === "granted") {
      hideBanner();
      scheduleIdleLoad(() => injectGtag(gaId, doc));
    } else if (choice === "denied") {
      hideBanner();
      if (typeof window !== "undefined") {
        window[`ga-disable-${gaId}`] = true;
      }
    } else {
      showBanner();
    }
  };

  const onAccept = () => {
    writeConsent("granted");
    applyConsentState("granted");
  };

  const onDecline = () => {
    writeConsent("denied");
    applyConsentState("denied");
  };

  const onItchClick = (e) => emitEvent("itch_click", e?.detail || {});
  const onFxReady = (e) => {
    const tier = e?.detail?.tier ?? doc.documentElement?.dataset?.fx ?? 0;
    const source = e?.detail?.source || "auto";
    emitEvent("fx_tier", { tier, source });
  };
  const onFxFail = (e) => {
    const reason = e?.detail?.reason || "";
    const source = reason === "perf" ? "governor" : "auto";
    emitEvent("fx_tier", { tier: 1, source });
  };
  const onSettings = (e) => {
    const nextTheme =
      e?.detail?.theme || doc.documentElement?.dataset?.theme || "";
    if (nextTheme && nextTheme !== lastTheme) {
      lastTheme = nextTheme;
      emitEvent("theme_change", { theme: nextTheme });
    }
  };
  const onTrophy = (e) => emitEvent("trophy", e?.detail || {});
  const onSelect = (e) => emitEvent("game_select", e?.detail || {});
  const onReset = (e) => {
    if (!e?.detail?.all) return;
    writeConsent(null);
    if (typeof window !== "undefined") {
      window[`ga-disable-${gaId}`] = true;
    }
    showBanner();
  };

  acceptBtn?.addEventListener?.("click", onAccept);
  declineBtn?.addEventListener?.("click", onDecline);
  doc.addEventListener("tr:itch-click", onItchClick);
  doc.addEventListener("tr:fxready", onFxReady);
  doc.addEventListener("tr:fxfail", onFxFail);
  doc.addEventListener("tr:settings", onSettings);
  doc.addEventListener("tr:trophy", onTrophy);
  doc.addEventListener("tr:select", onSelect);
  doc.addEventListener("tr:settings-reset", onReset);

  // Evaluate consent only after load/idle so banner never competes with LCP.
  const current = readConsent();
  if (current === "granted" || current === "denied") {
    applyConsentState(current);
  } else {
    showBanner();
  }

  return {
    destroy() {
      initialized = false;
      acceptBtn?.removeEventListener?.("click", onAccept);
      declineBtn?.removeEventListener?.("click", onDecline);
      doc.removeEventListener("tr:itch-click", onItchClick);
      doc.removeEventListener("tr:fxready", onFxReady);
      doc.removeEventListener("tr:fxfail", onFxFail);
      doc.removeEventListener("tr:settings", onSettings);
      doc.removeEventListener("tr:trophy", onTrophy);
      doc.removeEventListener("tr:select", onSelect);
      doc.removeEventListener("tr:settings-reset", onReset);
    },
  };
}
