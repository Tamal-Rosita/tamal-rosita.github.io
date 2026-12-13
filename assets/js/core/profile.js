/**
 * profile.js — Local studio profile persistence (`tr.profile.v1`).
 *
 * Implements `04-technical-architecture.md §4.2, §4.4, §12 A-06` and `WS-G TR-G1`:
 * - Every `localStorage` and `sessionStorage` operation is `try/catch` wrapped
 *   with an in-memory fallback (`FB-8`).
 * - Captures `previousVisit` at the session boundary before overwriting
 *   `lastVisit` (clamped `<= Date.now()`) and incrementing `visits`.
 * - Wipes cleanly on `resetProfile()` or `settings.reset({ all: true })` and
 *   dispatches `tr:profile-reset`.
 */

export const STORAGE_KEY = 'tr.profile.v1';
const SESSION_ACTIVE_KEY = 'tr.session.active';
const SESSION_PREV_KEY = 'tr.session.prevVisit';

const VALID_THEMES = new Set(['night', 'dmg', 'day']);

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function clampIsoTimestamp(rawValue, nowMs = Date.now()) {
  if (typeof rawValue !== 'string' || rawValue.trim().length === 0) {
    return null;
  }
  const parsed = Date.parse(rawValue);
  if (Number.isNaN(parsed)) {
    return null;
  }
  const clamped = Math.min(parsed, nowMs);
  return new Date(clamped).toISOString();
}

function createEmptyProfile(nowMs = Date.now(), visits = 0) {
  const nowIso = new Date(nowMs).toISOString();
  return {
    firstVisit: nowIso,
    lastVisit: nowIso,
    visits,
    trophies: {},
    hiscores: { tamalCatch: 0 },
    seen: {},
    themes: {},
    sections: {}
  };
}

function cloneProfile(profile) {
  return {
    firstVisit: profile.firstVisit,
    lastVisit: profile.lastVisit,
    visits: profile.visits,
    trophies: { ...profile.trophies },
    hiscores: { ...profile.hiscores },
    seen: { ...profile.seen },
    themes: { ...profile.themes },
    sections: { ...profile.sections }
  };
}

function sanitizeBoolMap(raw) {
  const out = {};
  if (!isPlainObject(raw)) return out;
  for (const [k, v] of Object.entries(raw)) {
    if (k && v === true) {
      out[k] = true;
    }
  }
  return out;
}

function sanitizeTrophies(raw, nowMs) {
  const out = {};
  if (!isPlainObject(raw)) return out;
  for (const [k, v] of Object.entries(raw)) {
    if (!k) continue;
    const ts = clampIsoTimestamp(v, nowMs);
    if (ts) {
      out[k] = ts;
    }
  }
  return out;
}

function sanitizeHiscores(raw) {
  const out = { tamalCatch: 0 };
  if (!isPlainObject(raw)) return out;
  for (const [k, v] of Object.entries(raw)) {
    if (!k) continue;
    const num = Number(v);
    if (Number.isFinite(num) && num >= 0) {
      out[k] = Math.floor(num);
    }
  }
  if (!Number.isFinite(out.tamalCatch) || out.tamalCatch < 0) {
    out.tamalCatch = 0;
  }
  return out;
}

function normalizeProfile(raw, nowMs = Date.now()) {
  const nowIso = new Date(nowMs).toISOString();
  if (!isPlainObject(raw)) {
    return createEmptyProfile(nowMs, 0);
  }

  const firstVisit = clampIsoTimestamp(raw.firstVisit, nowMs) || nowIso;
  const lastVisit = clampIsoTimestamp(raw.lastVisit, nowMs) || nowIso;
  const rawVisits = Number(raw.visits);
  const visits = Number.isFinite(rawVisits) && rawVisits >= 0 ? Math.floor(rawVisits) : 0;

  return {
    firstVisit,
    lastVisit,
    visits,
    trophies: sanitizeTrophies(raw.trophies, nowMs),
    hiscores: sanitizeHiscores(raw.hiscores),
    seen: sanitizeBoolMap(raw.seen),
    themes: sanitizeBoolMap(raw.themes),
    sections: sanitizeBoolMap(raw.sections)
  };
}

function getLocalStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Storage getter may throw SecurityError when blocked (FB-8).
  }
  return null;
}

function getSessionStorage() {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return window.sessionStorage;
    }
  } catch {
    // Storage getter may throw SecurityError when blocked (FB-8).
  }
  return null;
}

function readStoredProfileRaw() {
  const ls = getLocalStorage();
  if (!ls) return { exists: false, raw: null, blocked: true };
  try {
    const json = ls.getItem(STORAGE_KEY);
    if (json === null) {
      return { exists: false, raw: null, blocked: false };
    }
    try {
      const parsed = JSON.parse(json);
      return { exists: isPlainObject(parsed), raw: parsed, blocked: false };
    } catch {
      return { exists: false, raw: null, blocked: false };
    }
  } catch {
    return { exists: false, raw: null, blocked: true };
  }
}

let memoryProfile = createEmptyProfile(Date.now(), 1);
let previousVisitSnapshot = null;
let sessionInitialized = false;
let persistedToLocalStorage = false;
let isResetting = false;

function writeProfileToStorage(profile) {
  memoryProfile = cloneProfile(profile);
  const ls = getLocalStorage();
  if (!ls) return false;
  try {
    ls.setItem(STORAGE_KEY, JSON.stringify(memoryProfile));
    persistedToLocalStorage = true;
    return true;
  } catch {
    // Storage blocked or quota exceeded; in-memory fallback retains session state.
    return false;
  }
}

function readSessionFlag(key) {
  const ss = getSessionStorage();
  if (!ss) return null;
  try {
    return ss.getItem(key);
  } catch {
    return null;
  }
}

function writeSessionFlag(key, value) {
  const ss = getSessionStorage();
  if (!ss) return false;
  try {
    if (value === null || value === undefined || value === '') {
      ss.removeItem(key);
    } else {
      ss.setItem(key, String(value));
    }
    return true;
  } catch {
    return false;
  }
}

function ensureInitialized() {
  if (sessionInitialized) return;
  sessionInitialized = true;

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const sessionActive = readSessionFlag(SESSION_ACTIVE_KEY) === '1';
  const stored = readStoredProfileRaw();

  if (!sessionActive) {
    if (stored.exists && stored.raw) {
      previousVisitSnapshot = clampIsoTimestamp(stored.raw.lastVisit, nowMs);
      const normalized = normalizeProfile(stored.raw, nowMs);
      normalized.lastVisit = nowIso;
      normalized.visits = Math.max(1, normalized.visits + 1);
      memoryProfile = normalized;
    } else {
      previousVisitSnapshot = null;
      memoryProfile = createEmptyProfile(nowMs, 1);
    }

    writeSessionFlag(SESSION_ACTIVE_KEY, '1');
    writeSessionFlag(SESSION_PREV_KEY, previousVisitSnapshot || '');
    writeProfileToStorage(memoryProfile);
    return;
  }

  // Already active session (e.g. intra-session navigation).
  previousVisitSnapshot = clampIsoTimestamp(readSessionFlag(SESSION_PREV_KEY), nowMs);
  if (stored.exists && stored.raw) {
    memoryProfile = normalizeProfile(stored.raw, nowMs);
    if (memoryProfile.visits < 1) {
      memoryProfile.visits = 1;
    }
    persistedToLocalStorage = true;
  } else {
    memoryProfile = createEmptyProfile(nowMs, 1);
    writeProfileToStorage(memoryProfile);
  }
}

function dispatchProfileReset() {
  if (typeof document === 'undefined' || typeof document.dispatchEvent !== 'function') return;
  const EventCtor =
    typeof CustomEvent === 'function'
      ? CustomEvent
      : typeof window !== 'undefined' && typeof window.CustomEvent === 'function'
        ? window.CustomEvent
        : null;
  if (EventCtor) {
    document.dispatchEvent(new EventCtor('tr:profile-reset'));
  } else if (typeof Event === 'function') {
    document.dispatchEvent(new Event('tr:profile-reset'));
  }
}

/**
 * Return a safe clone of the current local profile.
 */
export function getProfile() {
  ensureInitialized();
  return cloneProfile(memoryProfile);
}

/**
 * Return the ISO timestamp of the user's previous visit (captured at session start),
 * or `null` on a first visit / invalid prior timestamp.
 */
export function getPreviousVisit() {
  ensureInitialized();
  return previousVisitSnapshot;
}

/**
 * Record a resolved theme (`night` | `dmg` | `day`) in `profile.themes`.
 */
export function recordTheme(theme) {
  ensureInitialized();
  if (typeof theme !== 'string' || !VALID_THEMES.has(theme)) {
    return cloneProfile(memoryProfile);
  }
  if (memoryProfile.themes[theme] !== true) {
    memoryProfile.themes[theme] = true;
    writeProfileToStorage(memoryProfile);
  }
  return cloneProfile(memoryProfile);
}

/**
 * Record an inspected game slug in `profile.seen`.
 */
export function recordGameSeen(slug) {
  ensureInitialized();
  const clean = typeof slug === 'string' ? slug.trim() : '';
  if (!clean) {
    return cloneProfile(memoryProfile);
  }
  if (memoryProfile.seen[clean] !== true) {
    memoryProfile.seen[clean] = true;
    writeProfileToStorage(memoryProfile);
  }
  return cloneProfile(memoryProfile);
}

/**
 * Record a visited core site section (`home` | `library` | `console` | `about` | etc.).
 */
export function recordSectionSeen(section) {
  ensureInitialized();
  const clean = typeof section === 'string' ? section.trim() : '';
  if (!clean) {
    return cloneProfile(memoryProfile);
  }
  if (memoryProfile.sections[clean] !== true) {
    memoryProfile.sections[clean] = true;
    writeProfileToStorage(memoryProfile);
  }
  return cloneProfile(memoryProfile);
}

/**
 * Record a mini-game high score if higher than the current best.
 */
export function recordHiscore(gameId, score) {
  ensureInitialized();
  const cleanId = typeof gameId === 'string' ? gameId.trim() : '';
  const num = Number(score);
  if (!cleanId || !Number.isFinite(num) || num < 0) {
    return cloneProfile(memoryProfile);
  }
  const cleanScore = Math.floor(num);
  const current = Number(memoryProfile.hiscores[cleanId] || 0);
  if (cleanScore > current) {
    memoryProfile.hiscores[cleanId] = cleanScore;
    writeProfileToStorage(memoryProfile);
  }
  return cloneProfile(memoryProfile);
}

/**
 * Unlock a trophy by id. Returns `true` only on first unlock, `false` otherwise.
 */
export function unlockTrophy(id) {
  ensureInitialized();
  const cleanId = typeof id === 'string' ? id.trim() : '';
  if (!cleanId) return false;
  if (typeof memoryProfile.trophies[cleanId] === 'string' && memoryProfile.trophies[cleanId]) {
    return false;
  }
  memoryProfile.trophies[cleanId] = new Date().toISOString();
  writeProfileToStorage(memoryProfile);
  return true;
}

/**
 * Clear stored profile data (`tr.profile.v1` and session snapshot), reset
 * in-memory state, and emit `tr:profile-reset`.
 */
export function resetProfile() {
  if (isResetting) return cloneProfile(memoryProfile);
  isResetting = true;
  try {
    sessionInitialized = true;
    previousVisitSnapshot = null;
    persistedToLocalStorage = false;
    memoryProfile = createEmptyProfile(Date.now(), 0);

    const ls = getLocalStorage();
    if (ls) {
      try {
        ls.removeItem(STORAGE_KEY);
      } catch {
        // Storage may be blocked.
      }
    }
    writeSessionFlag(SESSION_PREV_KEY, null);
    dispatchProfileReset();
    return cloneProfile(memoryProfile);
  } finally {
    isResetting = false;
  }
}

function bindSettingsResetSync() {
  if (typeof document === 'undefined' || typeof document.addEventListener !== 'function') return;
  document.addEventListener('tr:settings-reset', (event) => {
    if (isResetting || !event?.detail?.all) return;
    resetProfile();
  });
  document.addEventListener('tr:settings', () => {
    if (isResetting || !persistedToLocalStorage) return;
    const ls = getLocalStorage();
    if (!ls) return;
    try {
      const profileGone = ls.getItem(STORAGE_KEY) === null;
      const sessionActive = readSessionFlag(SESSION_ACTIVE_KEY);
      if (profileGone && sessionActive === null) {
        resetProfile();
      }
    } catch {
      // Storage blocked; never treat as a wipe.
    }
  });
}

ensureInitialized();
bindSettingsResetSync();
