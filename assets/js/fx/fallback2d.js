/**
 * fallback2d.js — Tier 1 zero-WebGL FX fallback.
 *
 * Implements `TR-E11` (`WS-E-webgl.md` & `SPEC.md §5 M5`):
 * - Strictly zero `three` or WebGL scene imports.
 * - Guards all browser/DOM/Canvas-2D APIs so Node & headless/non-canvas
 *   environments never throw.
 * - Renders a `--tr-px`-snapped 96-star Canvas-2D starfield inside
 *   `[data-fx-canvas="hero"]` (upper 55% sky band, 4 fps / 250 ms steps).
 * - Pauses on `document.hidden` and off-screen `IntersectionObserver`.
 * - Draws a single static frame on `motion === 'reduced'` with zero timers.
 * - Idempotently mounts `<div class="tr-crt-overlay" aria-hidden="true">` on
 *   `document.body` and syncs `--tr-crt-strength` from `settings.crt / 100`.
 */

const STAR_COUNT = 96;
const SKY_BAND_RATIO = 0.55;
const TICK_MS = 250; // 4 fps stepped twinkle
const ALPHA_STEPS = [0.35, 0.7, 1.0];
const DEFAULT_CRT = 60;
const TWINKLE_FRACTION = 0.25;

const THEME_FALLBACK_COLORS = {
  night: { base: "#B8A9E0", accent: "#D19574" },
  dmg: { base: "#9BBC0F", accent: "#8BAC0F" },
  day: { base: "#2A1A33", accent: "#7A4626" },
};

let activeController = null;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function createSeededRng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createStars() {
  const rng = createSeededRng(0x54414d41); // 'TAMA'
  const stars = [];
  for (let i = 0; i < STAR_COUNT; i += 1) {
    stars.push({
      nx: rng(),
      ny: rng() * SKY_BAND_RATIO,
      sizePx: rng() > 0.76 ? 2 : 1,
      accent: rng() > 0.82,
      alphaIdx: Math.floor(rng() * ALPHA_STEPS.length),
    });
  }
  return stars;
}

function resolveDoc(root) {
  if (root && typeof root.createElement === "function") {
    return root;
  }
  if (
    root &&
    root.ownerDocument &&
    typeof root.ownerDocument.createElement === "function"
  ) {
    return root.ownerDocument;
  }
  if (typeof document !== "undefined") {
    return document;
  }
  return null;
}

function resolveWindow(doc) {
  if (doc?.defaultView) return doc.defaultView;
  if (typeof window !== "undefined") return window;
  return null;
}

function findHeroHost(root, doc) {
  if (root && root !== doc) {
    if (root.getAttribute?.("data-fx-canvas") === "hero") {
      return root;
    }
    if (typeof root.matches === "function") {
      try {
        if (root.matches('[data-fx-canvas="hero"]')) return root;
      } catch {
        // Ignore invalid selector engine implementations in mocks.
      }
    }
    const insideRoot = root.querySelector?.('[data-fx-canvas="hero"]');
    if (insideRoot) return insideRoot;
  }
  return doc?.querySelector?.('[data-fx-canvas="hero"]') ?? null;
}

function readTrPx(doc, win) {
  const rootEl = doc?.documentElement;
  if (rootEl && win && typeof win.getComputedStyle === "function") {
    try {
      const raw = win.getComputedStyle(rootEl).getPropertyValue("--tr-px");
      const parsed = Number.parseInt(String(raw || "").trim(), 10);
      if (Number.isFinite(parsed) && parsed >= 1) {
        return clamp(parsed, 1, 8);
      }
    } catch {
      // Ignore getComputedStyle errors in partial mocks.
    }
  }
  return 4;
}

function readThemeColors(doc, win, themeOverride) {
  const rootEl = doc?.documentElement;
  const theme =
    (typeof themeOverride === "string" && themeOverride) ||
    rootEl?.dataset?.theme ||
    rootEl?.getAttribute?.("data-theme") ||
    "night";

  const fallback = THEME_FALLBACK_COLORS[theme] || THEME_FALLBACK_COLORS.night;
  if (!rootEl || !win || typeof win.getComputedStyle !== "function") {
    return fallback;
  }

  try {
    const styles = win.getComputedStyle(rootEl);
    const readVar = (name) =>
      String(styles.getPropertyValue(name) || "").trim();
    const text = readVar("--tr-text");
    const text2 = readVar("--tr-text-2");
    const accent2 = readVar("--tr-accent-2");

    if (theme === "dmg") {
      return {
        base: text || fallback.base,
        accent: text2 || accent2 || fallback.accent,
      };
    }
    if (theme === "day") {
      return {
        base: text || fallback.base,
        accent: accent2 || text2 || fallback.accent,
      };
    }
    return {
      base: text2 || text || fallback.base,
      accent: accent2 || fallback.accent,
    };
  } catch {
    return fallback;
  }
}

function resolveInitialMotion(doc, win, settings) {
  if (
    settings &&
    (settings.motion === "reduced" || settings.motion === "full")
  ) {
    return settings.motion;
  }
  const dsMotion = doc?.documentElement?.dataset?.motion;
  if (dsMotion === "reduced" || dsMotion === "full") {
    return dsMotion;
  }
  try {
    if (win?.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) {
      return "reduced";
    }
  } catch {
    // Ignore restricted matchMedia.
  }
  return "full";
}

function resolveInitialCrt(doc, settings) {
  if (
    settings &&
    typeof settings.crt === "number" &&
    Number.isFinite(settings.crt)
  ) {
    return clamp(settings.crt, 0, 100);
  }
  const dsCrt = doc?.documentElement?.dataset?.crt;
  if (dsCrt !== undefined && dsCrt !== "") {
    const parsed = Number(dsCrt);
    if (Number.isFinite(parsed)) {
      return clamp(parsed, 0, 100);
    }
  }
  return DEFAULT_CRT;
}

function createNoopHandle() {
  return {
    destroy() {},
    setTheme() {},
    setMotion() {},
    setCrt() {},
    resize() {},
  };
}

/**
 * Mount the Tier 1 Canvas-2D starfield and CSS CRT overlay.
 *
 * @param {object} [options]
 * @param {Document|Element|null} [options.root]
 * @param {object} [options.settings]
 * @returns {{ destroy(): void, setTheme(theme?: string): void, setMotion(motion: 'full'|'reduced'): void, setCrt(val: number): void, resize(): void }}
 */
export function mountTier1({ root, settings } = {}) {
  const doc = resolveDoc(root);
  if (!doc) {
    return createNoopHandle();
  }

  const win = resolveWindow(doc);

  // Tear down any prior Tier 1 instance on this document so mounting is idempotent.
  if (activeController && activeController.doc === doc) {
    activeController.destroy();
  }

  let destroyed = false;
  let timerId = null;
  let observer = null;
  let resizeObserver = null;
  let inViewport = true;
  let motion = resolveInitialMotion(doc, win, settings);
  let crtValue = resolveInitialCrt(doc, settings);
  let trPx = readTrPx(doc, win);
  let colors = readThemeColors(doc, win, settings?.theme);
  let tickCursor = 0;

  const stars = createStars();
  const twinkleCount = Math.max(1, Math.round(stars.length * TWINKLE_FRACTION));

  // 1. Mount / reuse idempotent CRT overlay on document.body
  let crtOverlay = null;
  if (doc.body && typeof doc.createElement === "function") {
    crtOverlay = doc.body.querySelector?.(".tr-crt-overlay") ?? null;
    if (!crtOverlay) {
      crtOverlay = doc.createElement("div");
      crtOverlay.className = "tr-crt-overlay";
      crtOverlay.setAttribute?.("aria-hidden", "true");
      doc.body.appendChild?.(crtOverlay);
    }
  }

  function applyCrtStrength(val) {
    const num = Number(val);
    crtValue = Number.isFinite(num) ? clamp(num, 0, 100) : DEFAULT_CRT;
    const strength = crtValue / 100;
    doc.documentElement?.style?.setProperty?.(
      "--tr-crt-strength",
      String(strength),
    );
  }

  applyCrtStrength(crtValue);

  // 2. Mount Canvas-2D starfield inside [data-fx-canvas="hero"] when present
  const heroHost = findHeroHost(root, doc);
  let canvas = null;
  let ctx = null;
  let width = 0;
  let height = 0;

  if (heroHost && typeof doc.createElement === "function") {
    canvas = heroHost.querySelector?.(".tr-fx-stars2d") ?? null;
    if (!canvas) {
      canvas = doc.createElement("canvas");
      canvas.className = "tr-fx-stars2d";
      canvas.setAttribute?.("aria-hidden", "true");
      canvas.setAttribute?.("role", "presentation");
      canvas.setAttribute?.("tabindex", "-1");
      heroHost.appendChild?.(canvas);
    }

    try {
      ctx = canvas.getContext?.("2d") ?? null;
    } catch {
      ctx = null;
    }
  }

  function measureHost() {
    if (!heroHost || !canvas) return;
    trPx = readTrPx(doc, win);
    const rect = heroHost.getBoundingClientRect?.();
    const rawW = heroHost.clientWidth || rect?.width || win?.innerWidth || 960;
    const rawH =
      heroHost.clientHeight || rect?.height || win?.innerHeight || 540;
    width = Math.max(1, Math.floor(rawW));
    height = Math.max(1, Math.floor(rawH));
    canvas.width = width;
    canvas.height = height;
  }

  function drawStars() {
    if (destroyed || !ctx || width <= 0 || height <= 0) return;
    const maxSkyY = Math.max(0, Math.floor(height * SKY_BAND_RATIO) - trPx);
    const maxX = Math.max(0, width - trPx);

    ctx.clearRect(0, 0, width, height);

    for (let i = 0; i < stars.length; i += 1) {
      const star = stars[i];
      const size = star.sizePx * trPx;
      const sx = Math.min(maxX, Math.floor((star.nx * width) / trPx) * trPx);
      const sy = Math.min(
        maxSkyY,
        Math.floor((star.ny * height) / trPx) * trPx,
      );

      ctx.globalAlpha = ALPHA_STEPS[star.alphaIdx];
      ctx.fillStyle = star.accent ? colors.accent : colors.base;
      ctx.fillRect(sx, sy, size, size);
    }

    ctx.globalAlpha = 1;
  }

  function stepTwinkle() {
    if (
      destroyed ||
      !ctx ||
      doc.hidden ||
      !inViewport ||
      motion === "reduced"
    ) {
      return;
    }

    for (let n = 0; n < twinkleCount; n += 1) {
      const idx = (tickCursor + n * 4) % stars.length;
      stars[idx].alphaIdx =
        (stars[idx].alphaIdx + 1 + (n % 2)) % ALPHA_STEPS.length;
    }
    tickCursor = (tickCursor + twinkleCount) % stars.length;

    drawStars();
  }

  function stopTimer() {
    if (timerId !== null) {
      const clearFn = win?.clearInterval ?? clearInterval;
      clearFn(timerId);
      timerId = null;
    }
  }

  function syncTimer() {
    if (destroyed || !ctx) {
      stopTimer();
      return;
    }

    const shouldRun = motion !== "reduced" && !doc.hidden && inViewport;
    if (!shouldRun) {
      stopTimer();
      return;
    }

    if (timerId === null) {
      const setFn = win?.setInterval ?? setInterval;
      timerId = setFn(stepTwinkle, TICK_MS);
    }
  }

  function resize() {
    if (destroyed) return;
    measureHost();
    drawStars();
  }

  function setTheme(themeName) {
    if (destroyed) return;
    trPx = readTrPx(doc, win);
    colors = readThemeColors(doc, win, themeName);
    drawStars();
  }

  function setMotion(nextMotion) {
    if (destroyed) return;
    if (nextMotion === "reduced" || nextMotion === "full") {
      motion = nextMotion;
    }
    drawStars();
    syncTimer();
  }

  function setCrt(val) {
    if (destroyed) return;
    applyCrtStrength(val);
  }

  function onSettings(event) {
    if (destroyed) return;
    const detail = event?.detail;
    if (!detail || typeof detail !== "object") {
      setTheme();
      return;
    }
    if ("crt" in detail) {
      applyCrtStrength(detail.crt);
    }
    if (detail.motion === "reduced" || detail.motion === "full") {
      motion = detail.motion;
    }
    colors = readThemeColors(doc, win, detail.theme);
    trPx = readTrPx(doc, win);
    drawStars();
    syncTimer();
  }

  function onVisibilityChange() {
    if (destroyed) return;
    syncTimer();
  }

  function onWindowResize() {
    resize();
  }

  if (canvas) {
    measureHost();
    drawStars();
  }

  doc.addEventListener?.("tr:settings", onSettings);
  doc.addEventListener?.("visibilitychange", onVisibilityChange);
  win?.addEventListener?.("resize", onWindowResize, { passive: true });

  const IntersectionObs =
    win?.IntersectionObserver ??
    (typeof IntersectionObserver === "function" ? IntersectionObserver : null);

  if (heroHost && typeof IntersectionObs === "function") {
    try {
      observer = new IntersectionObs((entries) => {
        if (destroyed || !entries || entries.length === 0) return;
        const entry = entries[entries.length - 1];
        inViewport = Boolean(entry.isIntersecting);
        syncTimer();
      });
      observer.observe(heroHost);
    } catch {
      observer = null;
      inViewport = true;
    }
  }

  const ResizeObs =
    win?.ResizeObserver ??
    (typeof ResizeObserver === "function" ? ResizeObserver : null);

  if (heroHost && typeof ResizeObs === "function") {
    try {
      resizeObserver = new ResizeObs(() => {
        resize();
      });
      resizeObserver.observe(heroHost);
    } catch {
      resizeObserver = null;
    }
  }

  syncTimer();

  function destroy() {
    if (destroyed) return;
    destroyed = true;

    stopTimer();

    try {
      observer?.disconnect?.();
    } catch {
      // Ignore observer disconnect errors.
    }
    observer = null;

    try {
      resizeObserver?.disconnect?.();
    } catch {
      // Ignore observer disconnect errors.
    }
    resizeObserver = null;

    doc.removeEventListener?.("tr:settings", onSettings);
    doc.removeEventListener?.("visibilitychange", onVisibilityChange);
    win?.removeEventListener?.("resize", onWindowResize);

    if (canvas) {
      if (typeof canvas.remove === "function") {
        canvas.remove();
      } else {
        canvas.parentNode?.removeChild?.(canvas);
      }
      canvas = null;
    }
    ctx = null;

    if (crtOverlay) {
      if (typeof crtOverlay.remove === "function") {
        crtOverlay.remove();
      } else {
        crtOverlay.parentNode?.removeChild?.(crtOverlay);
      }
      crtOverlay = null;
    }

    doc.documentElement?.style?.removeProperty?.("--tr-crt-strength");

    if (activeController === controller) {
      activeController = null;
    }
  }

  const controller = {
    doc,
    destroy,
    setTheme,
    setMotion,
    setCrt,
    resize,
  };

  activeController = controller;

  return {
    destroy,
    setTheme,
    setMotion,
    setCrt,
    resize,
  };
}
