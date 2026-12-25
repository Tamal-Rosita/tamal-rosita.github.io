/**
 * head-boot.js — Readable, testable mirror of `_includes/head-boot.html`.
 *
 * The inline `<script>` inside `_includes/head-boot.html` is the production
 * source of truth (GitHub Pages `--safe` mode cannot inline files from
 * `assets/`). Keep this module in lockstep with `_includes/head-boot.html`.
 *
 * Defaults follow `04-technical-architecture.md §12 A-05`:
 *   { theme: 'auto', fx: 'auto', motion: 'auto', sound: false, volume: 0.6, text: 'pixel', crt: 60 }
 */

const SETTINGS_KEY = "tr.settings.v1";
const FX_SESSION_KEY = "tr.fx.session";
const THEME_RE = /^(night|dmg|day)$/;
const MOTION_RE = /^(full|reduced)$/;
const FX_RE = /^[0-3]$/;

/**
 * Apply pre-paint boot state to `<html>` (`rootEl`) before first paint.
 * Safe when storage is blocked or APIs are partially unavailable.
 *
 * @param {HTMLElement} [rootEl]
 * @param {Window} [win]
 * @returns {{ theme: string, fx: string, motion: string, sound: string, text: string, crt: string }}
 */
export function runHeadBoot(
  rootEl = typeof document !== "undefined" ? document.documentElement : null,
  win = typeof window !== "undefined" ? window : null,
) {
  if (!rootEl || !win) {
    return null;
  }

  rootEl.classList.remove("no-js");
  rootEl.classList.add("js");

  let params = null;
  let stored = {};

  try {
    params = new URLSearchParams(win.location?.search || "");
    stored = JSON.parse(win.localStorage.getItem(SETTINGS_KEY)) || {};
  } catch {
    // Storage may be blocked in private mode; continue with defaults/URL params.
  }

  if (typeof stored !== "object" || Array.isArray(stored)) {
    stored = {};
  }

  const getParam = (key) => params?.get(key) ?? null;
  const matchesMedia = (query) => Boolean(win.matchMedia?.(query)?.matches);
  const pick = (key, re, fallback) => {
    const paramVal = getParam(key);
    if (re.test(paramVal)) return paramVal;
    if (paramVal !== "auto" && re.test(stored[key])) return String(stored[key]);
    return fallback;
  };

  const fxParam = getParam("fx");
  let fxChoice = FX_RE.test(fxParam) ? fxParam : fxParam === "auto" && "auto";

  try {
    const session = win.sessionStorage;
    if (fxChoice === "auto") {
      session.removeItem(FX_SESSION_KEY);
    } else if (fxChoice) {
      session.setItem(FX_SESSION_KEY, fxChoice);
    } else {
      fxChoice = session.getItem(FX_SESSION_KEY);
    }
  } catch {
    // Ignore blocked sessionStorage.
  }

  const theme = pick(
    "theme",
    THEME_RE,
    matchesMedia("(prefers-color-scheme: light)") ? "day" : "night",
  );

  const motion = pick(
    "motion",
    MOTION_RE,
    matchesMedia("(prefers-reduced-motion: reduce)") ? "reduced" : "full",
  );

  const nav = win.navigator || {};
  const conn = nav.connection;
  let fx;
  if (FX_RE.test(fxChoice)) {
    fx = fxChoice;
  } else if (fxChoice !== "auto" && FX_RE.test(stored.fx)) {
    fx = String(stored.fx);
  } else {
    const constrained =
      motion === "reduced" ||
      Boolean(conn?.saveData) ||
      /2g/.test(conn?.effectiveType) ||
      Boolean(nav.deviceMemory && nav.deviceMemory < 4);
    fx = constrained ? "1" : "2";
  }

  const sound = stored.sound === true ? "on" : "off";
  const text = stored.text === "readable" ? "readable" : "pixel";
  const rawCrt = stored.crt;
  const crt = String(
    Number.isFinite(rawCrt)
      ? Math.max(0, Math.min(100, Math.round(rawCrt)))
      : 60,
  );

  const attrs = rootEl.dataset;
  attrs.theme = theme;
  attrs.fx = fx;
  attrs.motion = motion;
  attrs.sound = sound;
  attrs.text = text;
  attrs.crt = crt;

  return { theme, fx, motion, sound, text, crt };
}

if (typeof document !== "undefined" && typeof window !== "undefined") {
  runHeadBoot(document.documentElement, window);
}
