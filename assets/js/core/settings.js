/**
 * settings.js — Reactive settings store (`tr.settings.v1`).
 *
 * Implements `04-technical-architecture.md §4.1–4.4` and `§12 A-05, A-07, A-16`.
 */

import { detect, resolveTier, webgl2Supported } from "./capabilities.js";

export const STORAGE_KEY = "tr.settings.v1";
export const FX_SESSION_KEY = "tr.fx.session";

export const DEFAULTS = Object.freeze({
  theme: "auto",
  fx: "auto",
  motion: "auto",
  sound: false,
  volume: 0.6,
  text: "pixel",
  crt: 60,
});

const VALID_THEMES = new Set(["auto", "night", "dmg", "day"]);
const VALID_MOTIONS = new Set(["auto", "full", "reduced"]);
const VALID_TEXTS = new Set(["pixel", "readable"]);

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function sanitizeFxValue(value) {
  if (value === "auto") return "auto";
  if (typeof value === "number") {
    return Number.isInteger(value) && value >= 0 && value <= 3
      ? value
      : undefined;
  }
  if (typeof value === "string" && /^[0-3]$/.test(value)) {
    return Number(value);
  }
  return undefined;
}

/**
 * Validate and clamp a partial settings update object.
 * Unrecognized keys or invalid values are omitted.
 *
 * @param {unknown} patch
 * @returns {Partial<typeof DEFAULTS>}
 */
export function sanitizePatch(patch) {
  if (!isPlainObject(patch)) return {};

  const out = {};

  if (typeof patch.theme === "string" && VALID_THEMES.has(patch.theme)) {
    out.theme = patch.theme;
  }

  if ("fx" in patch) {
    const cleanFx = sanitizeFxValue(patch.fx);
    if (cleanFx !== undefined) {
      out.fx = cleanFx;
    }
  }

  if (typeof patch.motion === "string" && VALID_MOTIONS.has(patch.motion)) {
    out.motion = patch.motion;
  }

  if (typeof patch.sound === "boolean") {
    out.sound = patch.sound;
  }

  if (typeof patch.volume === "number" && Number.isFinite(patch.volume)) {
    out.volume = Math.round(Math.max(0, Math.min(1, patch.volume)) * 100) / 100;
  }

  if (typeof patch.text === "string" && VALID_TEXTS.has(patch.text)) {
    out.text = patch.text;
  }

  if (typeof patch.crt === "number" && Number.isFinite(patch.crt)) {
    out.crt = Math.max(0, Math.min(100, Math.round(patch.crt)));
  }

  return out;
}

/**
 * Parse raw JSON string (or object) into a complete, sanitized settings object.
 * Never throws on malformed input.
 *
 * @param {string|object|null|undefined} rawJson
 * @returns {typeof DEFAULTS}
 */
export function parseSettings(rawJson) {
  let parsed = rawJson;
  if (typeof rawJson === "string") {
    try {
      parsed = JSON.parse(rawJson);
    } catch {
      parsed = null;
    }
  }
  return {
    ...DEFAULTS,
    ...sanitizePatch(parsed),
  };
}

/**
 * Resolve stored settings against URL params, sessionStorage FX override,
 * OS media queries, and hardware capabilities.
 *
 * @param {object|null|undefined} stored
 * @param {object} [env]
 * @returns {{ theme: 'night'|'dmg'|'day', fx: 0|1|2|3, motion: 'full'|'reduced', sound: boolean, volume: number, text: 'pixel'|'readable', crt: number, debug: boolean, raw: typeof DEFAULTS }}
 */
export function resolveSettings(stored, env = {}) {
  const raw = {
    ...DEFAULTS,
    ...sanitizePatch(stored),
  };

  let params = null;
  try {
    params = new URLSearchParams(env.search || "");
  } catch {
    params = new URLSearchParams();
  }

  const pTheme = params.get("theme");
  const urlTheme = pTheme && VALID_THEMES.has(pTheme) ? pTheme : null;

  const pMotion = params.get("motion");
  const urlMotion = pMotion && VALID_MOTIONS.has(pMotion) ? pMotion : null;

  const pFx = params.get("fx");
  const urlFx = pFx !== null ? (sanitizeFxValue(pFx) ?? null) : null;

  const sessionFx =
    urlFx === "auto"
      ? null
      : env.sessionFx !== undefined && env.sessionFx !== null
        ? (sanitizeFxValue(env.sessionFx) ?? null)
        : null;

  const pDebug = params.get("debug");
  const debug = pDebug === "1" || pDebug === "fx";

  const effectiveThemeChoice = urlTheme ?? raw.theme;
  const theme =
    effectiveThemeChoice !== "auto"
      ? effectiveThemeChoice
      : env.prefersLight
        ? "day"
        : "night";

  const effectiveMotionChoice = urlMotion ?? raw.motion;
  const motion =
    effectiveMotionChoice !== "auto"
      ? effectiveMotionChoice
      : env.prefersReducedMotion
        ? "reduced"
        : "full";

  const requestedFx =
    urlFx !== null
      ? urlFx
      : sessionFx !== null && sessionFx !== "auto"
        ? sessionFx
        : raw.fx;

  const fx = resolveTier({
    requestedFx,
    motion,
    prefersReducedMotion: Boolean(env.prefersReducedMotion),
    webgl2: env.webgl2 !== undefined ? Boolean(env.webgl2) : true,
    saveData: Boolean(env.saveData),
    effectiveType: env.effectiveType ?? null,
    memory: env.memory ?? null,
    cores: env.cores ?? null,
    coarse: Boolean(env.coarse),
    js: env.js,
  });

  return {
    theme,
    fx,
    motion,
    sound: raw.sound,
    volume: raw.volume,
    text: raw.text,
    crt: raw.crt,
    debug,
    raw: { ...raw },
  };
}

// ---------------------------------------------------------------------------
// Stateful browser store
// ---------------------------------------------------------------------------

let memoryFallback = { ...DEFAULTS };
let storageWriteFailed = false;
let cachedWebgl2 = null;

function getWebgl2() {
  if (cachedWebgl2 === null) {
    cachedWebgl2 = webgl2Supported();
  }
  return cachedWebgl2;
}

function readStoredFromBrowser() {
  if (typeof window === "undefined") return { ...memoryFallback };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null) {
      if (!storageWriteFailed) {
        memoryFallback = { ...DEFAULTS };
      }
      return { ...memoryFallback };
    }
    const parsed = parseSettings(raw);
    memoryFallback = parsed;
    return parsed;
  } catch {
    return { ...memoryFallback };
  }
}

function writeStoredToBrowser(next) {
  memoryFallback = { ...next };
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    storageWriteFailed = false;
  } catch {
    storageWriteFailed = true;
    // Storage may be blocked; in-memory fallback preserves per-page-load state.
  }
}

function readSessionFx() {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage.getItem(FX_SESSION_KEY);
  } catch {
    return null;
  }
}

function buildBrowserEnv() {
  if (typeof window === "undefined") return {};
  const nav = typeof navigator !== "undefined" ? navigator : {};
  const conn =
    nav.connection || nav.mozConnection || nav.webkitConnection || null;

  return {
    search: window.location?.search || "",
    sessionFx: readSessionFx(),
    prefersLight: Boolean(
      window.matchMedia?.("(prefers-color-scheme: light)")?.matches,
    ),
    prefersReducedMotion: Boolean(
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches,
    ),
    webgl2: getWebgl2(),
    saveData: Boolean(conn?.saveData),
    effectiveType: conn?.effectiveType ?? null,
    memory: typeof nav.deviceMemory === "number" ? nav.deviceMemory : null,
    cores:
      typeof nav.hardwareConcurrency === "number"
        ? nav.hardwareConcurrency
        : null,
    coarse: Boolean(window.matchMedia?.("(pointer: coarse)")?.matches),
  };
}

function applyToDocument(resolved) {
  if (typeof document === "undefined" || !document.documentElement) return;
  const ds = document.documentElement.dataset;
  ds.theme = resolved.theme;
  ds.fx = String(resolved.fx);
  ds.motion = resolved.motion;
  ds.sound = resolved.sound ? "on" : "off";
  ds.text = resolved.text;
  ds.crt = String(resolved.crt);
}

function dispatchSettings(resolved) {
  if (
    typeof document === "undefined" ||
    typeof document.dispatchEvent !== "function"
  )
    return;
  const EventCtor =
    typeof CustomEvent === "function"
      ? CustomEvent
      : typeof window !== "undefined" &&
          typeof window.CustomEvent === "function"
        ? window.CustomEvent
        : null;
  if (!EventCtor) return;
  document.dispatchEvent(new EventCtor("tr:settings", { detail: resolved }));
}

function clearKeysWithPrefix(storage, prefix, fallbackKeys = []) {
  if (!storage) return;
  if (typeof storage.length === "number" && typeof storage.key === "function") {
    const keysToRemove = [];
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i);
      if (typeof key === "string" && key.startsWith(prefix)) {
        keysToRemove.push(key);
      }
    }
    for (const key of keysToRemove) {
      storage.removeItem(key);
    }
  } else {
    for (const key of fallbackKeys) {
      storage.removeItem(key);
    }
  }
}

/**
 * Return the current fully resolved settings plus `raw` stored values.
 */
export function get() {
  return resolveSettings(readStoredFromBrowser(), buildBrowserEnv());
}

/**
 * Validate and persist a partial settings update, update `<html>` attributes,
 * and dispatch `tr:settings` on `document`.
 *
 * @param {Partial<typeof DEFAULTS>} patch
 */
export function set(patch) {
  const clean = sanitizePatch(patch);
  const current = readStoredFromBrowser();
  const next = { ...current, ...clean };

  if ("fx" in clean && typeof window !== "undefined") {
    try {
      window.sessionStorage.removeItem(FX_SESSION_KEY);
    } catch {
      // Ignore blocked sessionStorage.
    }
  }

  writeStoredToBrowser(next);

  const resolved = resolveSettings(next, buildBrowserEnv());
  applyToDocument(resolved);
  dispatchSettings(resolved);
  return resolved;
}

/**
 * Subscribe to `tr:settings` changes on `document`.
 *
 * @param {(settings: ReturnType<typeof get>) => void} fn
 * @returns {() => void} unsubscribe callback
 */
export function subscribe(fn) {
  if (typeof fn !== "function" || typeof document === "undefined") {
    return () => {};
  }
  const handler = (event) => {
    fn(event.detail);
  };
  document.addEventListener("tr:settings", handler);
  return () => {
    document.removeEventListener("tr:settings", handler);
  };
}

/**
 * Reset settings to defaults. When `all` is true, clear every `tr.*` key
 * in both `localStorage` and `sessionStorage`.
 *
 * @param {{ all?: boolean }} [options]
 */
export function reset({ all = false } = {}) {
  memoryFallback = { ...DEFAULTS };
  storageWriteFailed = false;

  if (typeof window !== "undefined") {
    try {
      if (all) {
        clearKeysWithPrefix(window.localStorage, "tr.", [STORAGE_KEY]);
      } else {
        window.localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // Storage may be blocked.
    }

    if (all) {
      try {
        clearKeysWithPrefix(window.sessionStorage, "tr.", [FX_SESSION_KEY]);
      } catch {
        // Storage may be blocked.
      }
    }
  }

  const resolved = get();
  applyToDocument(resolved);
  if (
    all &&
    typeof document !== "undefined" &&
    typeof document.dispatchEvent === "function"
  ) {
    const EventCtor =
      typeof CustomEvent === "function"
        ? CustomEvent
        : typeof window !== "undefined" &&
            typeof window.CustomEvent === "function"
          ? window.CustomEvent
          : null;
    if (EventCtor) {
      document.dispatchEvent(
        new EventCtor("tr:settings-reset", { detail: { all: true } }),
      );
    }
  }
  dispatchSettings(resolved);
  return resolved;
}

function initBrowserBindings() {
  if (typeof window === "undefined" || typeof document === "undefined") return;

  // Sync debug global strictly when `?debug=1` or `?debug=fx`.
  const initial = get();
  if (initial.debug) {
    window.TR = {
      settings: { get, set, subscribe, reset },
      capabilities: { detect, resolveTier, webgl2Supported },
    };
  }

  // Keep `'auto'` choices live when OS color-scheme or reduced-motion changes.
  if (typeof window.matchMedia === "function") {
    const queries = [
      "(prefers-color-scheme: light)",
      "(prefers-reduced-motion: reduce)",
    ];
    for (const q of queries) {
      try {
        const mql = window.matchMedia(q);
        const onChange = () => {
          const resolved = get();
          applyToDocument(resolved);
          dispatchSettings(resolved);
        };
        if (typeof mql.addEventListener === "function") {
          mql.addEventListener("change", onChange);
        } else if (typeof mql.addListener === "function") {
          mql.addListener(onChange);
        }
      } catch {
        // Ignore matchMedia listener errors in restricted environments.
      }
    }
  }
}

initBrowserBindings();
