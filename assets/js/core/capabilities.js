/**
 * capabilities.js — Deterministic rendering-tier & hardware capability detection.
 *
 * Implements `04-technical-architecture.md §2.1`, `§4.4`, and `§12 A-16`.
 */

const SETTINGS_KEY = "tr.settings.v1";
const FX_SESSION_KEY = "tr.fx.session";

function normalizeFx(value) {
  if (value === "auto") return "auto";
  if (typeof value === "number") {
    return Number.isInteger(value) && value >= 0 && value <= 3 ? value : "auto";
  }
  if (typeof value === "string" && /^[0-3]$/.test(value)) {
    return Number(value);
  }
  return "auto";
}

/**
 * Pure tier resolver implementing `04-technical-architecture.md §2.1`.
 *
 * @param {object} [env]
 * @param {'auto'|number|string} [env.requestedFx='auto']
 * @param {'auto'|'full'|'reduced'} [env.motion='auto']
 * @param {boolean} [env.prefersReducedMotion=false]
 * @param {boolean} [env.saveData=false]
 * @param {string|null} [env.effectiveType=null]
 * @param {boolean} [env.webgl2=false]
 * @param {number|null} [env.memory=null]
 * @param {number|null} [env.cores=null]
 * @param {boolean} [env.coarse=false]
 * @param {boolean} [env.js=true]
 * @returns {0|1|2|3}
 */
export function resolveTier(env = {}) {
  if (env.js === false) return 0;

  const requested = normalizeFx(env.requestedFx);
  if (requested !== "auto") {
    return requested;
  }

  let tier = 3;

  const isReducedMotion =
    env.motion && env.motion !== "auto"
      ? env.motion === "reduced"
      : Boolean(env.prefersReducedMotion);

  if (isReducedMotion) {
    tier = Math.min(tier, 1);
  }
  if (
    env.saveData ||
    env.effectiveType === "slow-2g" ||
    env.effectiveType === "2g"
  ) {
    tier = Math.min(tier, 1);
  }
  if (!env.webgl2) {
    tier = Math.min(tier, 1);
  }
  if (typeof env.memory === "number" && env.memory > 0 && env.memory < 4) {
    tier = Math.min(tier, 1);
  }
  if (typeof env.cores === "number" && env.cores > 0 && env.cores < 4) {
    tier = Math.min(tier, 2);
  }
  if (env.coarse) {
    tier = Math.min(tier, 2);
  }

  return tier;
}

/**
 * Check WebGL2 support safely inside a `try/catch`.
 *
 * @returns {boolean}
 */
export function webgl2Supported() {
  if (
    typeof document === "undefined" ||
    typeof document.createElement !== "function"
  ) {
    return false;
  }
  try {
    const canvas = document.createElement("canvas");
    if (!canvas || typeof canvas.getContext !== "function") return false;
    return Boolean(canvas.getContext("webgl2"));
  } catch {
    return false;
  }
}

function readRequestedFxFromEnv() {
  if (typeof window === "undefined") return "auto";

  try {
    const params = new URLSearchParams(window.location?.search || "");
    const urlFx = normalizeFx(params.get("fx"));
    if (params.get("fx") === "auto") return "auto";
    if (urlFx !== "auto") return urlFx;
  } catch {
    // Ignore URL errors.
  }

  try {
    const sessionFx = normalizeFx(
      window.sessionStorage.getItem(FX_SESSION_KEY),
    );
    if (sessionFx !== "auto") return sessionFx;
  } catch {
    // Storage may be blocked.
  }

  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        const storedFx = normalizeFx(parsed.fx);
        if (storedFx !== "auto") return storedFx;
      }
    }
  } catch {
    // Storage may be blocked or malformed.
  }

  return "auto";
}

/**
 * Detect browser capabilities and compute the resolved FX tier.
 * Contract: `04-technical-architecture.md §4.4`
 *
 * @param {object} [overrides]
 * @returns {{ tier: 0|1|2|3, motion: 'full'|'reduced', webgl2: boolean, saveData: boolean, memory: number|null, cores: number|null, coarse: boolean, hidden: boolean }}
 */
export function detect(overrides = {}) {
  const hasWin = typeof window !== "undefined";
  const hasNav = typeof navigator !== "undefined";
  const hasDoc = typeof document !== "undefined";

  const prefersReducedMotion =
    overrides.prefersReducedMotion ??
    (hasWin
      ? Boolean(
          window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches,
        )
      : false);

  const motion =
    overrides.motion && overrides.motion !== "auto"
      ? overrides.motion
      : prefersReducedMotion
        ? "reduced"
        : "full";

  const nav = hasNav ? navigator : {};
  const conn =
    nav.connection || nav.mozConnection || nav.webkitConnection || null;

  const webgl2 = overrides.webgl2 ?? webgl2Supported();
  const saveData = overrides.saveData ?? Boolean(conn?.saveData);
  const effectiveType =
    overrides.effectiveType ?? (conn?.effectiveType || null);
  const memory =
    overrides.memory !== undefined
      ? overrides.memory
      : typeof nav.deviceMemory === "number"
        ? nav.deviceMemory
        : null;
  const cores =
    overrides.cores !== undefined
      ? overrides.cores
      : typeof nav.hardwareConcurrency === "number"
        ? nav.hardwareConcurrency
        : null;
  const coarse =
    overrides.coarse ??
    (hasWin
      ? Boolean(window.matchMedia?.("(pointer: coarse)")?.matches)
      : false);
  const hidden =
    overrides.hidden ?? (hasDoc ? Boolean(document.hidden) : false);

  const requestedFx =
    overrides.requestedFx !== undefined
      ? overrides.requestedFx
      : readRequestedFxFromEnv();

  const tier = resolveTier({
    requestedFx,
    motion,
    prefersReducedMotion,
    saveData,
    effectiveType,
    webgl2,
    memory,
    cores,
    coarse,
  });

  return {
    tier,
    motion,
    webgl2,
    saveData,
    memory,
    cores,
    coarse,
    hidden,
  };
}
