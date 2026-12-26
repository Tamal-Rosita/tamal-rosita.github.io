/**
 * governor.js — Frame-time EMA performance governor (TR-E7).
 * Measures 60-frame EMA after a 1s warm-up and steps levels down (4 -> 0)
 * over consecutive 5s slow windows unless the user forced an explicit override.
 */

export const GOVERNOR_STORAGE_KEY = "tr.fx.governorLevel";

export const LEVELS = Object.freeze({
  4: Object.freeze({
    level: 4,
    tier: 3,
    bloom: true,
    scale: 1,
    particlesScale: 1,
    crt: true,
  }),
  3: Object.freeze({
    level: 3,
    tier: 2,
    bloom: false,
    scale: 1,
    particlesScale: 1,
    crt: true,
  }),
  2: Object.freeze({
    level: 2,
    tier: 2,
    bloom: false,
    scale: 0.75,
    particlesScale: 0.5,
    crt: true,
  }),
  1: Object.freeze({
    level: 1,
    tier: 2,
    bloom: false,
    scale: 0.75,
    particlesScale: 0.5,
    crt: false,
  }),
  0: Object.freeze({
    level: 0,
    tier: 1,
    bloom: false,
    scale: 1,
    particlesScale: 0,
    crt: false,
    fxOff: true,
  }),
});

const WARMUP_MS = 1000;
const WINDOW_MS = 5000;
const EMA_ALPHA = 2 / 61; // 60-frame EMA
const SLOW_MS = 22.0; // < ~45 fps
const FAST_MS = 10.0; // >= 100 fps

function readSavedLevel(storage) {
  if (!storage) return null;
  try {
    const raw = storage.getItem(GOVERNOR_STORAGE_KEY);
    if (raw === null || raw === "") return null;
    const n = Number.parseInt(raw, 10);
    return Number.isFinite(n) && n >= 0 && n <= 4 ? n : null;
  } catch {
    return null;
  }
}

function writeSavedLevel(storage, level) {
  if (!storage) return;
  try {
    storage.setItem(GOVERNOR_STORAGE_KEY, String(level));
  } catch {
    // Ignore blocked storage (FB-8)
  }
}

export function createGovernor({
  initialTier = 2,
  isOverridden = false,
  storage = typeof sessionStorage !== "undefined" ? sessionStorage : null,
  startTimeMs = 0,
  onApplyLevel,
  onFxOff,
} = {}) {
  let maxLevel = initialTier >= 3 ? 4 : 3;
  let overridden = Boolean(isOverridden);
  let level = maxLevel;
  if (!overridden) {
    const saved = readSavedLevel(storage);
    if (saved !== null) {
      level = Math.min(maxLevel, Math.max(0, saved));
    }
  }

  let mountTimeMs = startTimeMs;
  let windowStartMs = startTimeMs + WARMUP_MS;
  let ema = null;
  let slowStreak = 0;
  let fastStreak = 0;
  let hasDowngraded = false;
  let hasSteppedUp = false;

  function applyLevel(nextLevel, reason = "governor") {
    const clamped = Math.max(0, Math.min(4, nextLevel));
    if (clamped === level) return LEVELS[level];
    level = clamped;
    writeSavedLevel(storage, level);
    const cfg = LEVELS[level];
    if (cfg.fxOff) {
      onFxOff?.(reason, cfg);
    } else {
      onApplyLevel?.(cfg, reason);
    }
    return cfg;
  }

  return {
    getLevel() {
      return level;
    },

    getConfig() {
      return LEVELS[level];
    },

    getEma() {
      return ema;
    },

    isOverridden() {
      return overridden;
    },

    setTargetTier(nextTier, nextOverridden = overridden) {
      maxLevel = Number(nextTier) >= 3 ? 4 : 3;
      overridden = Boolean(nextOverridden);
      slowStreak = 0;
      fastStreak = 0;
      const targetLevel = overridden ? maxLevel : Math.min(level || maxLevel, maxLevel);
      if (targetLevel === level) {
        return LEVELS[level];
      }
      return applyLevel(targetLevel, "tier");
    },

    resetWarmup(nowMs = 0) {
      mountTimeMs = nowMs;
      windowStartMs = nowMs + WARMUP_MS;
      ema = null;
      slowStreak = 0;
      fastStreak = 0;
    },

    forceDowngrade() {
      if (level <= 0) return LEVELS[0];
      hasDowngraded = true;
      slowStreak = 0;
      fastStreak = 0;
      return applyLevel(level - 1, "debug");
    },

    recordFrame(dtMs, nowMs) {
      if (level <= 0) return LEVELS[0];
      if (nowMs - mountTimeMs < WARMUP_MS) {
        return LEVELS[level];
      }

      if (dtMs > 0 && dtMs <= 120) {
        ema = ema === null ? dtMs : ema * (1 - EMA_ALPHA) + dtMs * EMA_ALPHA;
      }

      if (ema === null || nowMs - windowStartMs < WINDOW_MS) {
        return LEVELS[level];
      }

      windowStartMs = nowMs;

      if (ema > SLOW_MS) {
        slowStreak += 1;
        fastStreak = 0;
        if (slowStreak >= 3 && !overridden) {
          slowStreak = 0;
          hasDowngraded = true;
          return applyLevel(level - 1, "perf");
        }
      } else if (ema < FAST_MS) {
        fastStreak += 1;
        slowStreak = 0;
        if (
          fastStreak >= 10 &&
          !overridden &&
          !hasDowngraded &&
          !hasSteppedUp &&
          level < maxLevel
        ) {
          fastStreak = 0;
          hasSteppedUp = true;
          return applyLevel(level + 1, "headroom");
        }
      } else {
        slowStreak = 0;
        fastStreak = 0;
      }

      return LEVELS[level];
    },
  };
}
