/**
 * tamal-catch.js — "Tamal Catch" 30s Canvas-2D mini-game (TR-G2).
 *
 * Implements:
 * - Theme-reactive 160x144 pixel canvas (reads CSS tokens, refreshes on `tr:settings`)
 * - Fixed-timestep 60 Hz accumulator (frameDt clamped <= 0.05s)
 * - Immediate pause on `document.hidden`, `window` blur, or dialog close
 * - Arcade 30s 3-phase difficulty curve + untimed hazard-free Chill Mode
 * - Reduced-motion 5-row discrete LCD Game & Watch mode (450 ms ticks)
 * - Keyboard (`←/→`, `A/D`, `Space`/`Enter` one-button flip, `P` pause, `Esc` skip),
 *   pointer/touch drag, and mobile touch controls
 * - Procedural pixel-art sprites, SFX (`core/sfx.js`), `recordHiscore('tamalCatch', score)`,
 *   and `tr:minigame-score` event dispatch
 */

import * as settings from '../core/settings.js';
import * as profile from '../core/profile.js';
import { play as playSfx } from '../core/sfx.js';

export const GAME_CONSTANTS = Object.freeze({
  WIDTH: 160,
  HEIGHT: 144,
  FIXED_DT: 1 / 60,
  MAX_FRAME_DT: 0.05,
  ARCADE_DURATION: 30,
  PLATE_WIDTH: 36,
  PLATE_HEIGHT: 8,
  PLATE_Y: 128,
  PLATE_MIN_X: 8,
  PLATE_MAX_X: 152,
  PLATE_SPEED: 110,
  TAMAL_W: 12,
  TAMAL_H: 12,
  CHILE_W: 10,
  CHILE_H: 12,
  LCD_STEP_INTERVAL: 0.45,
  LCD_ROWS_Y: Object.freeze([20, 44, 68, 92, 116]),
  LCD_COLS_X: Object.freeze([14, 38, 62, 86, 110])
});

const PROFILE_STORAGE_KEY = 'tr.profile.v1';

const FALLBACK_PALETTE = Object.freeze({
  theme: 'night',
  bgDeep: '#150E28',
  surface: '#27183A',
  ink50: '#FEFEFC',
  text: '#FEFEFC',
  border: '#402563',
  accent: '#E78889',
  accent2: '#D19574',
  coin400: '#E2E6F3',
  coin: '#E2E6F3',
  ok400: '#8BAC0F',
  ok: '#8BAC0F'
});

// 12x12 Rosa Tamal sprite
const TAMAL_BITMAP = [
  '....2222....',
  '...211112...',
  '..22333322..',
  '.2333113332.',
  '.2333333332.',
  '.2223333222.',
  '.2442222442.',
  '..24444442..',
  '..22444422..',
  '...224422...',
  '....2222....',
  '............'
];

// 12x12 Elote Dorado (Golden Tamal) sprite
const GOLDEN_BITMAP = [
  '.....11.....',
  '....5555....',
  '..55155155..',
  '.5555555555.',
  '.5155555515.',
  '.5552222555.',
  '.2552552552.',
  '..25555552..',
  '..22555522..',
  '...225522...',
  '....2222....',
  '............'
];

// 10x12 Chile Quemado hazard sprite
const CHILE_BITMAP = [
  '....666...',
  '...66.6...',
  '...222....',
  '..03330...',
  '.0331330..',
  '.0333330..',
  '.0033300..',
  '..03300...',
  '..0300....',
  '...00.....',
  '...0......',
  '..........'
];

// 36x8 Plate sprite (generated programmatically so pixel bevel stays crisp)
function buildPlateRows() {
  const w = GAME_CONSTANTS.PLATE_WIDTH;
  const rows = [];
  for (let y = 0; y < GAME_CONSTANTS.PLATE_HEIGHT; y += 1) {
    let row = '';
    for (let x = 0; x < w; x += 1) {
      if (y === 0) {
        row += x >= 2 && x < w - 2 ? '1' : '.';
      } else if (y === 1) {
        row += x === 0 || x === w - 1 ? '.' : x === 1 || x === w - 2 ? '1' : '3';
      } else if (y === 2 || y === 3) {
        row += x === 0 || x === w - 1 ? '1' : '5';
      } else if (y === 4 || y === 5) {
        row += x >= 2 && x < w - 2 ? '2' : '.';
      } else if (y === 6) {
        row += x >= 4 && x < w - 4 ? '7' : '.';
      } else {
        row += x >= 6 && x < w - 6 ? '0' : '.';
      }
    }
    rows.push(row);
  }
  return rows;
}

const PLATE_BITMAP = buildPlateRows();

const STRINGS = {
  en: {
    title: 'Tamal Catch',
    modeLabel: 'Game mode',
    modeArcade: 'Arcade 30s',
    modeChill: 'Chill Mode',
    close: 'Close',
    skip: 'Skip',
    score: 'Score',
    best: 'Best',
    time: 'Time',
    pause: 'Pause',
    resume: 'Resume',
    start: 'Start',
    again: 'Play again',
    left: 'Move left',
    right: 'Move right',
    flip: 'Flip direction (Space)',
    canvasLabel: 'Tamal Catch game stage',
    hint: '←/→ or A/D move · Space flip · P pause · Esc skip',
    ready: 'Press Start or Space to play!',
    playing: 'Catch tamales, dodge burnt chiles!',
    chill: 'Chill Mode: untimed, zero chiles.',
    paused: 'PAUSED',
    gameover: 'Time up! Score: {score}. Best: {best}.',
    newBest: 'New high score: {score}!',
    reduced: 'Reduced-motion LCD mode active.'
  },
  es: {
    title: 'Tamal Catch',
    modeLabel: 'Modo de juego',
    modeArcade: 'Arcade 30s',
    modeChill: 'Modo Chill',
    close: 'Cerrar',
    skip: 'Saltar',
    score: 'Puntos',
    best: 'Mejor',
    time: 'Tiempo',
    pause: 'Pausa',
    resume: 'Seguir',
    start: 'Iniciar',
    again: 'Jugar de nuevo',
    left: 'Mover a la izquierda',
    right: 'Mover a la derecha',
    flip: 'Girar dirección (Espacio)',
    canvasLabel: 'Escenario de Tamal Catch',
    hint: '←/→ o A/D mover · Espacio girar · P pausa · Esc saltar',
    ready: '¡Presiona Iniciar o Espacio para jugar!',
    playing: '¡Atrapa tamales, esquiva chiles quemados!',
    chill: 'Modo Chill: sin reloj y sin chiles.',
    paused: 'PAUSA',
    gameover: '¡Tiempo! Puntos: {score}. Mejor: {best}.',
    newBest: '¡Nuevo récord: {score}!',
    reduced: 'Modo LCD de movimiento reducido.'
  }
};

function getLang() {
  if (typeof document === 'undefined') return 'en';
  const raw = (document.documentElement?.lang || 'en').slice(0, 2).toLowerCase();
  return raw === 'es' ? 'es' : 'en';
}

function getDefaultStrings() {
  return STRINGS[getLang()] || STRINGS.en;
}

function readStringsFromRoot(root) {
  const defaults = getDefaultStrings();
  const ds = root?.dataset;
  if (!ds) return { ...defaults };
  return {
    ...defaults,
    pause: ds.strPause || defaults.pause,
    resume: ds.strResume || defaults.resume,
    start: ds.strStart || defaults.start,
    again: ds.strAgain || defaults.again,
    ready: ds.strReady || defaults.ready,
    playing: ds.strPlaying || defaults.playing,
    chill: ds.strChill || defaults.chill,
    paused: ds.strPaused || defaults.paused,
    gameover: ds.strGameover || defaults.gameover,
    newBest: ds.strNewBest || defaults.newBest,
    reduced: ds.strReduced || defaults.reduced
  };
}

export function isReducedMotionActive() {
  if (typeof document !== 'undefined' && document.documentElement?.dataset?.motion === 'reduced') {
    return true;
  }
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    try {
      return Boolean(window.matchMedia('(prefers-reduced-motion: reduce)')?.matches);
    } catch {
      return false;
    }
  }
  return false;
}

/**
 * Compute Arcade / Chill difficulty phase parameters for a given elapsed time.
 *
 * @param {number} elapsedSec
 * @param {'arcade'|'chill'} mode
 */
export function getPhaseConfig(elapsedSec, mode = 'arcade') {
  if (mode === 'chill') {
    return {
      phase: 0,
      spawnInterval: 1.1,
      minSpeed: 40,
      maxSpeed: 40,
      maxItems: 2,
      goldenChance: elapsedSec >= 6 ? 0.12 : 0,
      chileChance: 0
    };
  }

  if (elapsedSec < 10) {
    return {
      phase: 1,
      spawnInterval: 0.95,
      minSpeed: 42,
      maxSpeed: 52,
      maxItems: 2,
      goldenChance: 0,
      chileChance: 0
    };
  }

  if (elapsedSec < 20) {
    return {
      phase: 2,
      spawnInterval: 0.7,
      minSpeed: 55,
      maxSpeed: 72,
      maxItems: 3,
      goldenChance: 0.12,
      chileChance: 0.15
    };
  }

  return {
    phase: 3,
    spawnInterval: 0.48,
    minSpeed: 75,
    maxSpeed: 96,
    maxItems: 4,
    goldenChance: 0.12,
    chileChance: 0.15
  };
}

function readThemePalette() {
  if (typeof document === 'undefined' || !document.documentElement) {
    return { ...FALLBACK_PALETTE };
  }
  const theme = document.documentElement.dataset?.theme || 'night';
  let cs = null;
  try {
    if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
      cs = window.getComputedStyle(document.documentElement);
    }
  } catch {
    cs = null;
  }

  const readVar = (name, fb) => {
    const val = cs?.getPropertyValue?.(name)?.trim();
    return val || fb;
  };

  const bgDeep = readVar('--tr-bg-deep', FALLBACK_PALETTE.bgDeep);
  const surface = readVar('--tr-surface', FALLBACK_PALETTE.surface);
  const ink50 = readVar('--tr-ink-50', FALLBACK_PALETTE.ink50);
  const text = readVar('--tr-text', ink50);
  const border = readVar('--tr-border', FALLBACK_PALETTE.border);
  const accent = readVar('--tr-accent', FALLBACK_PALETTE.accent);
  const accent2 = readVar('--tr-accent-2', FALLBACK_PALETTE.accent2);
  const coin400 = readVar('--tr-coin-400', FALLBACK_PALETTE.coin400);
  const coin = readVar('--tr-coin', coin400);
  const ok400 = readVar('--tr-ok-400', FALLBACK_PALETTE.ok400);
  const ok = readVar('--tr-ok', ok400);

  return {
    theme,
    bgDeep,
    surface,
    ink50,
    text,
    border,
    accent,
    accent2,
    coin400,
    coin,
    ok400,
    ok
  };
}

function createOffscreenSprite(rows, colorMap) {
  const h = rows.length;
  const w = rows[0]?.length || 0;
  let canvas = null;

  try {
    if (typeof OffscreenCanvas === 'function') {
      canvas = new OffscreenCanvas(w, h);
    } else if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
      canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
    }
  } catch {
    canvas = null;
  }

  const ctx = canvas?.getContext?.('2d') || null;
  if (!ctx) {
    return { canvas: null, rows, colorMap, width: w, height: h };
  }

  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, w, h);
  for (let y = 0; y < h; y += 1) {
    const row = rows[y];
    for (let x = 0; x < w; x += 1) {
      const ch = row[x];
      if (ch === '.') continue;
      const color = colorMap[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
  }

  return { canvas, rows, colorMap, width: w, height: h };
}

function buildSprites(palette) {
  const highContrastInk = palette.theme === 'night' ? palette.ink50 : palette.text;
  const highContrastCoin = palette.theme === 'night' ? palette.coin400 : palette.coin;
  const highContrastOk = palette.theme === 'night' ? palette.ok400 : palette.ok;

  const colorMap = {
    0: palette.bgDeep,
    1: highContrastInk,
    2: palette.accent2,
    3: palette.accent,
    4: palette.surface,
    5: highContrastCoin,
    6: highContrastOk,
    7: palette.border
  };

  return {
    plate: createOffscreenSprite(PLATE_BITMAP, colorMap),
    tamal: createOffscreenSprite(TAMAL_BITMAP, colorMap),
    goldenTamal: createOffscreenSprite(GOLDEN_BITMAP, colorMap),
    chile: createOffscreenSprite(CHILE_BITMAP, colorMap)
  };
}

function drawSprite(ctx, sprite, dx, dy) {
  if (!ctx || !sprite) return;
  const rx = Math.round(dx);
  const ry = Math.round(dy);

  if (sprite.canvas && typeof ctx.drawImage === 'function') {
    ctx.drawImage(sprite.canvas, rx, ry);
    return;
  }

  const { rows, colorMap } = sprite;
  for (let y = 0; y < rows.length; y += 1) {
    const row = rows[y];
    for (let x = 0; x < row.length; x += 1) {
      const ch = row[x];
      if (ch === '.') continue;
      const color = colorMap[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(rx + x, ry + y, 1, 1);
    }
  }
}

function readBestScore() {
  try {
    const p = profile.getProfile();
    const val = Number(p?.hiscores?.tamalCatch || 0);
    if (Number.isFinite(val) && val >= 0) return Math.floor(val);
  } catch {
    // Fallback to direct localStorage read below.
  }

  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const val = Number(parsed?.hiscores?.tamalCatch || 0);
        if (Number.isFinite(val) && val >= 0) return Math.floor(val);
      }
    }
  } catch {
    // Storage blocked.
  }
  return 0;
}

function saveBestScore(score) {
  const cleanScore = Math.max(0, Math.floor(Number(score) || 0));
  let best = readBestScore();

  try {
    const updated = profile.recordHiscore('tamalCatch', cleanScore);
    const recorded = Number(updated?.hiscores?.tamalCatch || 0);
    if (Number.isFinite(recorded)) {
      best = Math.max(best, Math.floor(recorded));
    }
    return best;
  } catch {
    // Fallback to direct localStorage write if profile module throws.
  }

  best = Math.max(best, cleanScore);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      const next = typeof parsed === 'object' && parsed ? parsed : {};
      next.hiscores = typeof next.hiscores === 'object' && next.hiscores ? next.hiscores : {};
      next.hiscores.tamalCatch = best;
      window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    // Storage blocked.
  }
  return best;
}

function dispatchMinigameScore(detail) {
  if (typeof document === 'undefined' || typeof document.dispatchEvent !== 'function') return;
  const EventCtor =
    typeof CustomEvent === 'function'
      ? CustomEvent
      : typeof window !== 'undefined' && typeof window.CustomEvent === 'function'
        ? window.CustomEvent
        : null;
  if (EventCtor) {
    document.dispatchEvent(new EventCtor('tr:minigame-score', { detail }));
  }
}

function safePlaySfx(cue) {
  try {
    playSfx(cue);
  } catch {
    // Ignore unavailable WebAudio in headless environments.
  }
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function formatMessage(tpl, vars = {}) {
  let out = String(tpl || '');
  for (const [k, v] of Object.entries(vars)) {
    out = out.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
  }
  return out;
}

function buildStageMarkupInto(containerEl, strings) {
  const doc = containerEl.ownerDocument || document;
  const root = doc.createElement('div');
  root.className = 'tr-dialog__frame tr-minigame';
  root.setAttribute('data-minigame-root', '');

  const header = doc.createElement('header');
  header.className = 'tr-dialog__header tr-minigame__header';

  const titleWrap = doc.createElement('div');
  titleWrap.className = 'tr-minigame__title-wrap';
  const coinIcon = doc.createElement('span');
  coinIcon.className = 'tr-icon tr-icon--coin';
  coinIcon.setAttribute('aria-hidden', 'true');
  const titleEl = doc.createElement('h2');
  titleEl.id = 'tr-minigame-title';
  titleEl.className = 'tr-dialog__title tr-minigame__title';
  titleEl.textContent = strings.title;
  titleWrap.appendChild(coinIcon);
  titleWrap.appendChild(titleEl);

  const modes = doc.createElement('div');
  modes.className = 'tr-minigame__modes';
  modes.setAttribute('role', 'group');
  modes.setAttribute('aria-label', strings.modeLabel);

  const arcadeBtn = doc.createElement('button');
  arcadeBtn.type = 'button';
  arcadeBtn.className = 'tr-btn tr-btn--sm tr-minigame__mode';
  arcadeBtn.setAttribute('data-minigame-mode', 'arcade');
  arcadeBtn.setAttribute('aria-pressed', 'true');
  arcadeBtn.textContent = strings.modeArcade;

  const chillBtn = doc.createElement('button');
  chillBtn.type = 'button';
  chillBtn.className = 'tr-btn tr-btn--sm tr-minigame__mode';
  chillBtn.setAttribute('data-minigame-mode', 'chill');
  chillBtn.setAttribute('aria-pressed', 'false');
  chillBtn.textContent = strings.modeChill;

  modes.appendChild(arcadeBtn);
  modes.appendChild(chillBtn);

  const closeBtn = doc.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'tr-btn tr-btn--secondary tr-btn--sm tr-minigame__close';
  closeBtn.setAttribute('data-minigame-close', '');
  closeBtn.setAttribute('aria-label', strings.close);
  closeBtn.setAttribute('data-sfx', 'back');
  const closeIcon = doc.createElement('span');
  closeIcon.className = 'tr-icon tr-icon--close';
  closeIcon.setAttribute('aria-hidden', 'true');
  const closeLabel = doc.createElement('span');
  closeLabel.className = 'tr-minigame__close-label';
  closeLabel.textContent = strings.close;
  closeBtn.appendChild(closeIcon);
  closeBtn.appendChild(closeLabel);

  header.appendChild(titleWrap);
  header.appendChild(modes);
  header.appendChild(closeBtn);

  const body = doc.createElement('div');
  body.className = 'tr-minigame__body';

  const hud = doc.createElement('div');
  hud.className = 'tr-minigame__hud';

  const makeStat = (labelText, attrName, initVal) => {
    const stat = doc.createElement('div');
    stat.className = 'tr-minigame__stat';
    const lbl = doc.createElement('span');
    lbl.className = 'tr-minigame__stat-label';
    lbl.textContent = labelText;
    const val = doc.createElement('strong');
    val.className = 'tr-minigame__stat-value';
    val.setAttribute(attrName, '');
    val.textContent = initVal;
    stat.appendChild(lbl);
    stat.appendChild(val);
    return stat;
  };

  hud.appendChild(makeStat(strings.score, 'data-minigame-score', '0'));
  hud.appendChild(makeStat(strings.best, 'data-minigame-best', '0'));
  hud.appendChild(makeStat(strings.time, 'data-minigame-time', '30.0s'));

  const pauseBtn = doc.createElement('button');
  pauseBtn.type = 'button';
  pauseBtn.className = 'tr-btn tr-btn--secondary tr-btn--sm tr-minigame__pause';
  pauseBtn.setAttribute('data-minigame-pause', '');
  pauseBtn.setAttribute('aria-pressed', 'false');
  pauseBtn.disabled = true;
  pauseBtn.textContent = strings.pause;
  hud.appendChild(pauseBtn);

  const statusEl = doc.createElement('p');
  statusEl.className = 'tr-minigame__status';
  statusEl.setAttribute('data-minigame-status', '');
  statusEl.setAttribute('role', 'status');
  statusEl.setAttribute('aria-live', 'polite');
  statusEl.setAttribute('aria-atomic', 'true');
  statusEl.textContent = strings.ready;

  const stage = doc.createElement('div');
  stage.className = 'tr-minigame__stage';

  const viewport = doc.createElement('div');
  viewport.className = 'tr-minigame__viewport';
  const canvas = doc.createElement('canvas');
  canvas.className = 'tr-minigame__canvas tr-pixel';
  canvas.width = GAME_CONSTANTS.WIDTH;
  canvas.height = GAME_CONSTANTS.HEIGHT;
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', strings.canvasLabel);
  canvas.setAttribute('data-minigame-canvas', '');
  viewport.appendChild(canvas);

  const pad = doc.createElement('div');
  pad.className = 'tr-minigame__pad';

  const leftBtn = doc.createElement('button');
  leftBtn.type = 'button';
  leftBtn.className = 'tr-btn tr-btn--secondary tr-minigame__dir';
  leftBtn.setAttribute('data-minigame-left', '');
  leftBtn.setAttribute('aria-label', strings.left);
  const leftIcon = doc.createElement('span');
  leftIcon.className = 'tr-icon tr-icon--arrow-left';
  leftIcon.setAttribute('aria-hidden', 'true');
  leftBtn.appendChild(leftIcon);

  const flipBtn = doc.createElement('button');
  flipBtn.type = 'button';
  flipBtn.className = 'tr-btn tr-btn--primary tr-minigame__tapbar';
  flipBtn.setAttribute('data-minigame-flip', '');
  flipBtn.textContent = strings.flip;

  const rightBtn = doc.createElement('button');
  rightBtn.type = 'button';
  rightBtn.className = 'tr-btn tr-btn--secondary tr-minigame__dir';
  rightBtn.setAttribute('data-minigame-right', '');
  rightBtn.setAttribute('aria-label', strings.right);
  const rightIcon = doc.createElement('span');
  rightIcon.className = 'tr-icon tr-icon--arrow-right';
  rightIcon.setAttribute('aria-hidden', 'true');
  rightBtn.appendChild(rightIcon);

  pad.appendChild(leftBtn);
  pad.appendChild(flipBtn);
  pad.appendChild(rightBtn);

  const actions = doc.createElement('div');
  actions.className = 'tr-minigame__actions';

  const startBtn = doc.createElement('button');
  startBtn.type = 'button';
  startBtn.className = 'tr-btn tr-btn--primary tr-minigame__start';
  startBtn.setAttribute('data-minigame-start', '');
  startBtn.textContent = strings.start;

  const skipBtn = doc.createElement('button');
  skipBtn.type = 'button';
  skipBtn.className = 'tr-btn tr-btn--secondary tr-minigame__skip';
  skipBtn.setAttribute('data-minigame-skip', '');
  skipBtn.setAttribute('data-sfx', 'back');
  const skipText = doc.createElement('span');
  skipText.textContent = strings.skip;
  const escBadge = doc.createElement('span');
  escBadge.className = 'tr-badge';
  escBadge.setAttribute('aria-hidden', 'true');
  escBadge.textContent = 'Esc';
  skipBtn.appendChild(skipText);
  skipBtn.appendChild(escBadge);

  actions.appendChild(startBtn);
  actions.appendChild(skipBtn);

  const hintEl = doc.createElement('p');
  hintEl.className = 'tr-minigame__hint';
  hintEl.textContent = strings.hint;

  stage.appendChild(viewport);
  stage.appendChild(pad);
  stage.appendChild(actions);
  stage.appendChild(hintEl);

  body.appendChild(hud);
  body.appendChild(statusEl);
  body.appendChild(stage);

  root.appendChild(header);
  root.appendChild(body);
  containerEl.appendChild(root);
  return root;
}

const activeMounts = new WeakMap();

/**
 * Mount Tamal Catch inside `containerEl` (enhancing existing DOM from
 * `_includes/components/tamal-catch.html` or creating markup if empty).
 *
 * @param {HTMLElement} containerEl
 * @param {{ random?: () => number, onExit?: () => void }} [options]
 */
export function mountTamalCatch(containerEl, options = {}) {
  if (!containerEl) {
    throw new Error('mountTamalCatch requires a container element');
  }

  if (activeMounts.has(containerEl)) {
    return activeMounts.get(containerEl);
  }

  const existingRoot = containerEl.querySelector?.('[data-minigame-root]') || (
    containerEl.hasAttribute?.('data-minigame-root') ? containerEl : null
  );
  const existingCanvas = containerEl.querySelector?.('[data-minigame-canvas]');

  const defaults = getDefaultStrings();
  const rootEl = existingRoot || (existingCanvas ? containerEl : buildStageMarkupInto(containerEl, defaults));
  const strings = readStringsFromRoot(rootEl);

  const canvas = rootEl.querySelector('[data-minigame-canvas]');
  if (!canvas) {
    throw new Error('Tamal Catch canvas element not found');
  }
  canvas.width = GAME_CONSTANTS.WIDTH;
  canvas.height = GAME_CONSTANTS.HEIGHT;

  let ctx = null;
  try {
    ctx = canvas.getContext?.('2d') || null;
  } catch {
    ctx = null;
  }
  if (ctx) {
    ctx.imageSmoothingEnabled = false;
  }

  const scoreEl = rootEl.querySelector('[data-minigame-score]');
  const bestEl = rootEl.querySelector('[data-minigame-best]');
  const timeEl = rootEl.querySelector('[data-minigame-time]');
  const statusEl = rootEl.querySelector('[data-minigame-status]');
  const pauseBtn = rootEl.querySelector('[data-minigame-pause]');
  const startBtn = rootEl.querySelector('[data-minigame-start]');
  const skipBtn = rootEl.querySelector('[data-minigame-skip]');
  const closeBtn = rootEl.querySelector('[data-minigame-close]');
  const leftBtn = rootEl.querySelector('[data-minigame-left]');
  const rightBtn = rootEl.querySelector('[data-minigame-right]');
  const flipBtn = rootEl.querySelector('[data-minigame-flip]');
  const modeBtns = Array.from(rootEl.querySelectorAll?.('[data-minigame-mode]') || []);

  const rand = typeof options.random === 'function' ? options.random : Math.random;
  const maxPlateLeft = GAME_CONSTANTS.PLATE_MAX_X - GAME_CONSTANTS.PLATE_WIDTH; // 116
  const minPlateLeft = GAME_CONSTANTS.PLATE_MIN_X; // 8

  let palette = readThemePalette();
  let sprites = buildSprites(palette);
  let reducedMotion = isReducedMotionActive();
  let modeChosenManually = false;

  const state = {
    phase: 'idle', // 'idle' | 'playing' | 'paused' | 'gameover'
    mode: reducedMotion ? 'chill' : 'arcade',
    score: 0,
    best: readBestScore(),
    elapsed: 0,
    timeLeft: reducedMotion ? Infinity : GAME_CONSTANTS.ARCADE_DURATION,
    plateLeft: Math.round((GAME_CONSTANTS.WIDTH - GAME_CONSTANTS.PLATE_WIDTH) / 2), // 62
    oneButtonDir: 1,
    autoGlide: false,
    leftHeld: false,
    rightHeld: false,
    pointerDragging: false,
    items: [],
    spawnTimer: 0,
    lcdTimer: 0,
    accumulator: 0,
    lastFrameMs: 0,
    rafId: null,
    destroyed: false
  };

  let lastStatusText = '';

  function setStatus(text) {
    if (!statusEl || text === lastStatusText) return;
    lastStatusText = text;
    statusEl.textContent = text;
  }

  function syncHud() {
    if (scoreEl) scoreEl.textContent = String(state.score);
    if (bestEl) bestEl.textContent = String(state.best);
    if (timeEl) {
      timeEl.textContent = state.mode === 'chill'
        ? '∞'
        : `${Math.max(0, state.timeLeft).toFixed(1)}s`;
    }

    for (const btn of modeBtns) {
      const m = btn.dataset?.minigameMode || btn.getAttribute?.('data-minigame-mode');
      btn.setAttribute('aria-pressed', m === state.mode ? 'true' : 'false');
    }

    if (pauseBtn) {
      const canPause = state.phase === 'playing' || state.phase === 'paused';
      pauseBtn.disabled = !canPause;
      pauseBtn.setAttribute('aria-pressed', state.phase === 'paused' ? 'true' : 'false');
      pauseBtn.textContent = state.phase === 'paused' ? strings.resume : strings.pause;
    }

    if (startBtn) {
      startBtn.textContent = state.phase === 'gameover' ? strings.again : strings.start;
    }
  }

  function stopLoop() {
    if (state.rafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(state.rafId);
    }
    state.rafId = null;
  }

  function refreshPalette() {
    palette = readThemePalette();
    sprites = buildSprites(palette);
    reducedMotion = isReducedMotionActive();
    if (ctx) {
      ctx.imageSmoothingEnabled = false;
    }
    render();
  }

  function snapPlateToClosestLcdColumn(left) {
    const cols = GAME_CONSTANTS.LCD_COLS_X;
    let bestCol = 0;
    let bestDist = Infinity;
    for (let i = 0; i < cols.length; i += 1) {
      const d = Math.abs(cols[i] - left);
      if (d < bestDist) {
        bestDist = d;
        bestCol = i;
      }
    }
    return bestCol;
  }

  function stepPlateLcd(dir) {
    const cols = GAME_CONSTANTS.LCD_COLS_X;
    let idx = snapPlateToClosestLcdColumn(state.plateLeft);
    let nextDir = dir;
    if (idx + nextDir < 0) {
      nextDir = 1;
      idx = Math.min(cols.length - 1, idx + 1);
    } else if (idx + nextDir >= cols.length) {
      nextDir = -1;
      idx = Math.max(0, idx - 1);
    } else {
      idx += nextDir;
    }
    state.plateLeft = clamp(cols[idx], minPlateLeft, maxPlateLeft);
    state.oneButtonDir = nextDir;
  }

  function spawnItem(cfg) {
    if (state.items.length >= cfg.maxItems) return;

    const roll = rand();
    let kind = 'tamal';
    if (state.mode === 'arcade' && roll < cfg.chileChance) {
      kind = 'chile';
    } else if (roll < cfg.chileChance + cfg.goldenChance) {
      kind = 'goldenTamal';
    }

    const width = kind === 'chile' ? GAME_CONSTANTS.CHILE_W : GAME_CONSTANTS.TAMAL_W;
    const height = kind === 'chile' ? GAME_CONSTANTS.CHILE_H : GAME_CONSTANTS.TAMAL_H;

    if (reducedMotion) {
      const colIdx = Math.floor(rand() * GAME_CONSTANTS.LCD_COLS_X.length);
      const colLeft = GAME_CONSTANTS.LCD_COLS_X[colIdx];
      const x = Math.round(colLeft + (GAME_CONSTANTS.PLATE_WIDTH - width) / 2);
      state.items.push({
        kind,
        x: clamp(x, minPlateLeft, GAME_CONSTANTS.PLATE_MAX_X - width),
        y: GAME_CONSTANTS.LCD_ROWS_Y[0],
        row: 0,
        col: colIdx,
        width,
        height,
        speed: 0
      });
      return;
    }

    const minX = GAME_CONSTANTS.PLATE_MIN_X;
    const maxX = GAME_CONSTANTS.PLATE_MAX_X - width;
    const x = Math.round(minX + rand() * (maxX - minX));
    const baseSpeed = cfg.minSpeed + rand() * (cfg.maxSpeed - cfg.minSpeed);
    const speed = kind === 'goldenTamal' ? baseSpeed * 1.25 : baseSpeed;

    state.items.push({
      kind,
      x: clamp(x, minX, maxX),
      y: -height,
      row: 0,
      col: 0,
      width,
      height,
      speed
    });
  }

  function handleCatch(item) {
    if (item.kind === 'chile') {
      state.score = Math.max(0, state.score - 2);
      safePlaySfx('error');
    } else if (item.kind === 'goldenTamal') {
      state.score += 3;
      safePlaySfx('coin');
    } else {
      state.score += 1;
      safePlaySfx('select');
    }

    if (state.mode === 'arcade' && state.score > state.best) {
      state.best = state.score;
    }
  }

  function checkCollision(item) {
    const plateRight = state.plateLeft + GAME_CONSTANTS.PLATE_WIDTH;
    const itemRight = item.x + item.width;
    const itemBottom = item.y + item.height;
    const horizOverlap = itemRight > state.plateLeft + 2 && item.x < plateRight - 2;
    const vertOverlap =
      itemBottom >= GAME_CONSTANTS.PLATE_Y &&
      item.y <= GAME_CONSTANTS.PLATE_Y + GAME_CONSTANTS.PLATE_HEIGHT;
    return horizOverlap && vertOverlap;
  }

  function finishArcadeRound() {
    state.phase = 'gameover';
    state.timeLeft = 0;
    state.autoGlide = false;
    state.leftHeld = false;
    state.rightHeld = false;
    stopLoop();

    const prevBest = readBestScore();
    const recordedBest = saveBestScore(state.score);
    state.best = recordedBest;

    const isNewBest = state.score > prevBest && state.score > 0;
    safePlaySfx(isNewBest ? 'coin' : 'error');

    dispatchMinigameScore({
      game: 'tamalCatch',
      score: state.score,
      mode: 'arcade',
      best: recordedBest
    });

    syncHud();
    setStatus(
      isNewBest
        ? formatMessage(strings.newBest, { score: state.score, best: recordedBest })
        : formatMessage(strings.gameover, { score: state.score, best: recordedBest })
    );
    render();
  }

  function stepContinuous(dt) {
    // 1. Plate movement
    let moveDir = 0;
    if (state.leftHeld && !state.rightHeld) {
      moveDir = -1;
      state.autoGlide = false;
    } else if (state.rightHeld && !state.leftHeld) {
      moveDir = 1;
      state.autoGlide = false;
    } else if (state.autoGlide) {
      moveDir = state.oneButtonDir;
    }

    if (moveDir !== 0) {
      let nextLeft = state.plateLeft + moveDir * GAME_CONSTANTS.PLATE_SPEED * dt;
      if (nextLeft <= minPlateLeft) {
        nextLeft = minPlateLeft;
        if (state.autoGlide) state.oneButtonDir = 1;
      } else if (nextLeft >= maxPlateLeft) {
        nextLeft = maxPlateLeft;
        if (state.autoGlide) state.oneButtonDir = -1;
      }
      state.plateLeft = nextLeft;
    }

    // 2. Spawning
    const cfg = getPhaseConfig(state.elapsed, state.mode);
    state.spawnTimer += dt;
    if (state.spawnTimer >= cfg.spawnInterval) {
      state.spawnTimer -= cfg.spawnInterval;
      spawnItem(cfg);
    }

    // 3. Falling items & catches
    const remaining = [];
    for (const item of state.items) {
      item.y += item.speed * dt;
      if (checkCollision(item)) {
        handleCatch(item);
        continue;
      }
      if (item.y <= GAME_CONSTANTS.HEIGHT) {
        remaining.push(item);
      }
    }
    state.items = remaining;
  }

  function stepReducedMotionLcd(dt) {
    state.lcdTimer += dt;
    if (state.lcdTimer < GAME_CONSTANTS.LCD_STEP_INTERVAL) {
      return;
    }
    state.lcdTimer -= GAME_CONSTANTS.LCD_STEP_INTERVAL;

    if (state.autoGlide) {
      stepPlateLcd(state.oneButtonDir);
    }

    const cfg = getPhaseConfig(state.elapsed, state.mode);
    const remaining = [];
    const rowsY = GAME_CONSTANTS.LCD_ROWS_Y;

    for (const item of state.items) {
      item.row += 1;
      if (item.row >= rowsY.length) {
        // Reached plate level on discrete LCD tick
        const plateRight = state.plateLeft + GAME_CONSTANTS.PLATE_WIDTH;
        const itemRight = item.x + item.width;
        const caught = itemRight > state.plateLeft + 1 && item.x < plateRight - 1;
        if (caught) {
          handleCatch(item);
        }
        continue;
      }
      item.y = rowsY[item.row];
      remaining.push(item);
    }
    state.items = remaining;

    state.spawnTimer += GAME_CONSTANTS.LCD_STEP_INTERVAL;
    if (state.spawnTimer >= cfg.spawnInterval) {
      state.spawnTimer = 0;
      spawnItem(cfg);
    }
  }

  function stepSimulation(dt) {
    if (state.phase !== 'playing') return;

    state.elapsed += dt;
    if (state.mode === 'arcade') {
      state.timeLeft = Math.max(0, GAME_CONSTANTS.ARCADE_DURATION - state.elapsed);
      if (state.timeLeft <= 1e-5) {
        finishArcadeRound();
        return;
      }
    }

    if (reducedMotion) {
      stepReducedMotionLcd(dt);
    } else {
      stepContinuous(dt);
    }

    syncHud();
  }

  function render() {
    if (!ctx) return;
    const W = GAME_CONSTANTS.WIDTH;
    const H = GAME_CONSTANTS.HEIGHT;
    const highContrastInk = palette.theme === 'night' ? palette.ink50 : palette.text;

    ctx.imageSmoothingEnabled = false;

    // Background
    ctx.fillStyle = palette.bgDeep;
    ctx.fillRect(0, 0, W, H);

    // Subtle arcade stage frame / ground band
    ctx.fillStyle = palette.surface;
    ctx.fillRect(4, 4, W - 8, H - 8);
    ctx.fillStyle = palette.bgDeep;
    ctx.fillRect(6, 6, W - 12, H - 12);

    // Horizon / counter floor at y=136
    ctx.fillStyle = palette.surface;
    ctx.fillRect(6, 136, W - 12, 2);

    if (reducedMotion) {
      // Draw 5 subtle LCD Game & Watch row markers
      ctx.fillStyle = palette.surface;
      for (const rowY of GAME_CONSTANTS.LCD_ROWS_Y) {
        for (const colX of GAME_CONSTANTS.LCD_COLS_X) {
          ctx.fillRect(colX + 16, rowY + 5, 4, 2);
        }
      }
    }

    // Items
    for (const item of state.items) {
      const sprite = sprites[item.kind] || sprites.tamal;
      drawSprite(ctx, sprite, item.x, item.y);
    }

    // Player plate
    drawSprite(ctx, sprites.plate, state.plateLeft, GAME_CONSTANTS.PLATE_Y);

    // Pause / Idle / Gameover canvas banner
    if (state.phase === 'paused' || state.phase === 'idle' || state.phase === 'gameover') {
      ctx.fillStyle = palette.surface;
      ctx.fillRect(24, 54, W - 48, 28);
      ctx.fillStyle = palette.border;
      ctx.fillRect(24, 54, W - 48, 2);
      ctx.fillRect(24, 80, W - 48, 2);

      ctx.fillStyle = highContrastInk;
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      let label = strings.title.toUpperCase();
      if (state.phase === 'paused') {
        label = strings.paused;
      } else if (state.phase === 'gameover') {
        label = `${strings.score.toUpperCase()}: ${state.score}`;
      }
      ctx.fillText(label, W / 2, 68);
    }
  }

  function scheduleNextFrame() {
    if (state.destroyed || state.phase !== 'playing') return;
    if (typeof document !== 'undefined' && document.hidden) return;
    if (typeof requestAnimationFrame !== 'function') return;
    state.lastFrameMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    state.rafId = requestAnimationFrame(tick);
  }

  function tick(nowMs) {
    state.rafId = null;
    if (state.destroyed || state.phase !== 'playing') return;
    if (typeof document !== 'undefined' && document.hidden) {
      pause('hidden');
      return;
    }

    const rawDt = Math.max(0, (nowMs - state.lastFrameMs) / 1000);
    state.lastFrameMs = nowMs;
    const frameDt = Math.min(rawDt, GAME_CONSTANTS.MAX_FRAME_DT);
    state.accumulator += frameDt;

    while (state.accumulator >= GAME_CONSTANTS.FIXED_DT) {
      stepSimulation(GAME_CONSTANTS.FIXED_DT);
      state.accumulator -= GAME_CONSTANTS.FIXED_DT;
      if (state.phase !== 'playing') break;
    }

    render();
    if (state.phase === 'playing') {
      scheduleNextFrame();
    }
  }

  function start({ autoGlide = false } = {}) {
    if (state.destroyed) return;
    stopLoop();
    reducedMotion = isReducedMotionActive();
    palette = readThemePalette();
    sprites = buildSprites(palette);

    state.phase = 'playing';
    state.score = 0;
    state.best = readBestScore();
    state.elapsed = 0;
    state.timeLeft = state.mode === 'chill' ? Infinity : GAME_CONSTANTS.ARCADE_DURATION;
    state.plateLeft = reducedMotion
      ? GAME_CONSTANTS.LCD_COLS_X[2]
      : Math.round((GAME_CONSTANTS.WIDTH - GAME_CONSTANTS.PLATE_WIDTH) / 2);
    state.oneButtonDir = 1;
    state.autoGlide = autoGlide;
    state.leftHeld = false;
    state.rightHeld = false;
    state.items = [];
    state.spawnTimer = 0;
    state.lcdTimer = 0;
    state.accumulator = 0;

    // Spawn initial tamal promptly so stage isn't empty on start
    spawnItem(getPhaseConfig(0, state.mode));

    safePlaySfx('boot');
    syncHud();
    if (reducedMotion) {
      setStatus(strings.reduced);
    } else {
      setStatus(state.mode === 'chill' ? strings.chill : strings.playing);
    }
    render();
    scheduleNextFrame();
  }

  function pause(reason = 'manual') {
    if (state.phase !== 'playing') return;
    state.phase = 'paused';
    state.leftHeld = false;
    state.rightHeld = false;
    state.pointerDragging = false;
    stopLoop();
    if (reason === 'manual') {
      safePlaySfx('back');
    }
    syncHud();
    setStatus(strings.paused);
    render();
  }

  function resume() {
    if (state.phase !== 'paused') return;
    if (typeof document !== 'undefined' && document.hidden) return;
    state.phase = 'playing';
    safePlaySfx('select');
    syncHud();
    setStatus(
      reducedMotion
        ? strings.reduced
        : state.mode === 'chill'
          ? strings.chill
          : strings.playing
    );
    render();
    scheduleNextFrame();
  }

  function setMode(nextMode) {
    if (nextMode !== 'arcade' && nextMode !== 'chill') return;
    modeChosenManually = true;
    if (state.mode === nextMode && state.phase === 'idle') return;
    stopLoop();
    state.mode = nextMode;
    state.phase = 'idle';
    state.score = 0;
    state.elapsed = 0;
    state.timeLeft = nextMode === 'chill' ? Infinity : GAME_CONSTANTS.ARCADE_DURATION;
    state.items = [];
    state.spawnTimer = 0;
    state.lcdTimer = 0;
    state.accumulator = 0;
    state.autoGlide = false;
    state.leftHeld = false;
    state.rightHeld = false;
    safePlaySfx('move');
    syncHud();
    setStatus(
      reducedMotion
        ? strings.reduced
        : nextMode === 'chill'
          ? strings.chill
          : strings.ready
    );
    render();
  }

  function flipDirection() {
    if (state.phase === 'idle' || state.phase === 'gameover') {
      start({ autoGlide: true });
      return;
    }
    if (state.phase !== 'playing') return;

    state.oneButtonDir = state.oneButtonDir === 1 ? -1 : 1;
    state.autoGlide = true;
    if (reducedMotion) {
      stepPlateLcd(state.oneButtonDir);
    }
    safePlaySfx('move');
    render();
  }

  function nudgePlate(dir) {
    if (state.phase !== 'playing') return;
    state.autoGlide = false;
    if (reducedMotion) {
      stepPlateLcd(dir);
    } else {
      state.plateLeft = clamp(
        state.plateLeft + dir * 12,
        minPlateLeft,
        maxPlateLeft
      );
    }
    render();
  }

  function resetToIdle() {
    stopLoop();
    reducedMotion = isReducedMotionActive();
    if (!modeChosenManually && reducedMotion) {
      state.mode = 'chill';
    }
    state.phase = 'idle';
    state.score = 0;
    state.best = readBestScore();
    state.elapsed = 0;
    state.timeLeft = state.mode === 'chill' ? Infinity : GAME_CONSTANTS.ARCADE_DURATION;
    state.plateLeft = reducedMotion
      ? GAME_CONSTANTS.LCD_COLS_X[2]
      : Math.round((GAME_CONSTANTS.WIDTH - GAME_CONSTANTS.PLATE_WIDTH) / 2);
    state.items = [];
    state.spawnTimer = 0;
    state.lcdTimer = 0;
    state.accumulator = 0;
    state.autoGlide = false;
    state.leftHeld = false;
    state.rightHeld = false;
    syncHud();
    setStatus(reducedMotion ? strings.reduced : strings.ready);
    render();
  }

  function skip() {
    if (state.phase === 'playing') {
      pause('skip');
    } else {
      stopLoop();
    }
    safePlaySfx('back');
    if (typeof options.onExit === 'function') {
      options.onExit();
    }
  }

  // Manual step helper for deterministic testing (advances simulation by `dtSec` in fixed ticks)
  function step(dtSec) {
    if (state.phase !== 'playing') return;
    const clamped = Math.min(Math.max(0, Number(dtSec) || 0), 60);
    let rem = clamped;
    while (rem > 1e-9) {
      const slice = Math.min(rem, GAME_CONSTANTS.FIXED_DT);
      stepSimulation(slice);
      rem -= slice;
      if (state.phase !== 'playing') break;
    }
    render();
  }

  // -------------------------------------------------------------------------
  // Event handlers
  // -------------------------------------------------------------------------

  const onVisibilityChange = () => {
    if (typeof document !== 'undefined' && document.hidden) {
      pause('hidden');
    }
  };

  const onWindowBlur = () => {
    pause('blur');
  };

  const onSettingsChange = () => {
    refreshPalette();
  };

  const onKeyDown = (event) => {
    const key = event.key;
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    if (key === 'p' || key === 'P') {
      if (state.phase === 'playing') {
        event.preventDefault();
        pause('manual');
      } else if (state.phase === 'paused') {
        event.preventDefault();
        resume();
      }
      return;
    }

    if (key === 'ArrowLeft' || key === 'a' || key === 'A') {
      event.preventDefault();
      if (state.phase === 'playing') {
        if (reducedMotion) {
          if (!event.repeat) nudgePlate(-1);
        } else {
          state.leftHeld = true;
          state.autoGlide = false;
        }
      }
      return;
    }

    if (key === 'ArrowRight' || key === 'd' || key === 'D') {
      event.preventDefault();
      if (state.phase === 'playing') {
        if (reducedMotion) {
          if (!event.repeat) nudgePlate(1);
        } else {
          state.rightHeld = true;
          state.autoGlide = false;
        }
      }
      return;
    }

    if (key === ' ' || key === 'Spacebar' || key === 'Enter') {
      const target = event.target;
      const isActionButton = target?.closest?.(
        '[data-minigame-pause], [data-minigame-skip], [data-minigame-close], [data-minigame-mode], [data-minigame-start], [data-minigame-left], [data-minigame-right]'
      );
      if (isActionButton) return;

      // Avoid double-triggering on flip button (button click already fires on Space/Enter)
      if (target?.closest?.('[data-minigame-flip]')) return;

      event.preventDefault();
      if (!event.repeat) {
        flipDirection();
      }
    }
  };

  const onKeyUp = (event) => {
    const key = event.key;
    if (key === 'ArrowLeft' || key === 'a' || key === 'A') {
      state.leftHeld = false;
    } else if (key === 'ArrowRight' || key === 'd' || key === 'D') {
      state.rightHeld = false;
    }
  };

  const updatePointerX = (clientX) => {
    const rect = canvas.getBoundingClientRect?.();
    if (!rect || rect.width <= 0) return;
    const norm = clamp((clientX - rect.left) / rect.width, 0, 1);
    const stageX = norm * GAME_CONSTANTS.WIDTH;
    if (reducedMotion) {
      const col = snapPlateToClosestLcdColumn(stageX - GAME_CONSTANTS.PLATE_WIDTH / 2);
      state.plateLeft = GAME_CONSTANTS.LCD_COLS_X[col];
    } else {
      state.plateLeft = clamp(
        stageX - GAME_CONSTANTS.PLATE_WIDTH / 2,
        minPlateLeft,
        maxPlateLeft
      );
    }
    state.autoGlide = false;
    render();
  };

  const onCanvasPointerDown = (event) => {
    if (state.phase === 'idle' || state.phase === 'gameover') {
      start();
    }
    if (state.phase !== 'playing') return;
    state.pointerDragging = true;
    canvas.setPointerCapture?.(event.pointerId);
    updatePointerX(event.clientX);
  };

  const onCanvasPointerMove = (event) => {
    if (!state.pointerDragging || state.phase !== 'playing') return;
    updatePointerX(event.clientX);
  };

  const onCanvasPointerUp = () => {
    state.pointerDragging = false;
  };

  const onLeftDown = () => {
    if (state.phase === 'idle' || state.phase === 'gameover') start();
    if (state.phase !== 'playing') return;
    if (reducedMotion) {
      nudgePlate(-1);
    } else {
      state.leftHeld = true;
      state.autoGlide = false;
    }
  };

  const onLeftUp = () => {
    state.leftHeld = false;
  };

  const onRightDown = () => {
    if (state.phase === 'idle' || state.phase === 'gameover') start();
    if (state.phase !== 'playing') return;
    if (reducedMotion) {
      nudgePlate(1);
    } else {
      state.rightHeld = true;
      state.autoGlide = false;
    }
  };

  const onRightUp = () => {
    state.rightHeld = false;
  };

  const onFlipClick = () => {
    flipDirection();
  };

  const onStartClick = () => {
    start();
    canvas.focus?.();
  };

  const onPauseClick = () => {
    if (state.phase === 'playing') pause('manual');
    else if (state.phase === 'paused') resume();
  };

  const onSkipClick = () => {
    skip();
  };

  const modeHandlers = [];
  for (const btn of modeBtns) {
    const handler = () => {
      const m = btn.dataset?.minigameMode || btn.getAttribute?.('data-minigame-mode');
      setMode(m);
    };
    btn.addEventListener('click', handler);
    modeHandlers.push([btn, handler]);
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibilityChange);
    document.addEventListener('tr:settings', onSettingsChange);
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('blur', onWindowBlur);
  }

  rootEl.addEventListener('keydown', onKeyDown);
  rootEl.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onCanvasPointerDown);
  canvas.addEventListener('pointermove', onCanvasPointerMove);
  canvas.addEventListener('pointerup', onCanvasPointerUp);
  canvas.addEventListener('pointercancel', onCanvasPointerUp);

  leftBtn?.addEventListener('pointerdown', onLeftDown);
  leftBtn?.addEventListener('pointerup', onLeftUp);
  leftBtn?.addEventListener('pointerleave', onLeftUp);
  leftBtn?.addEventListener('pointercancel', onLeftUp);

  rightBtn?.addEventListener('pointerdown', onRightDown);
  rightBtn?.addEventListener('pointerup', onRightUp);
  rightBtn?.addEventListener('pointerleave', onRightUp);
  rightBtn?.addEventListener('pointercancel', onRightUp);

  flipBtn?.addEventListener('click', onFlipClick);
  startBtn?.addEventListener('click', onStartClick);
  pauseBtn?.addEventListener('click', onPauseClick);
  skipBtn?.addEventListener('click', onSkipClick);
  closeBtn?.addEventListener('click', onSkipClick);

  syncHud();
  setStatus(reducedMotion ? strings.reduced : strings.ready);
  render();

  const controller = {
    root: rootEl,
    canvas,
    start,
    pause,
    resume,
    skip,
    reset: resetToIdle,
    setMode,
    flipDirection,
    step,
    refreshPalette,
    render,
    setInput(dir) {
      state.leftHeld = dir < 0;
      state.rightHeld = dir > 0;
      if (dir !== 0) state.autoGlide = false;
    },
    spawnTestItem(item) {
      state.items.push({
        kind: item.kind || 'tamal',
        x: item.x ?? state.plateLeft + 10,
        y: item.y ?? 20,
        row: item.row ?? 0,
        col: item.col ?? 0,
        width: item.kind === 'chile' ? GAME_CONSTANTS.CHILE_W : GAME_CONSTANTS.TAMAL_W,
        height: item.kind === 'chile' ? GAME_CONSTANTS.CHILE_H : GAME_CONSTANTS.TAMAL_H,
        speed: item.speed ?? 45
      });
    },
    getState() {
      return {
        phase: state.phase,
        mode: state.mode,
        score: state.score,
        best: state.best,
        elapsed: state.elapsed,
        timeLeft: state.timeLeft,
        plateLeft: state.plateLeft,
        plateRight: state.plateLeft + GAME_CONSTANTS.PLATE_WIDTH,
        plateX: state.plateLeft + GAME_CONSTANTS.PLATE_WIDTH / 2,
        oneButtonDir: state.oneButtonDir,
        autoGlide: state.autoGlide,
        reducedMotion,
        palette: { ...palette },
        items: state.items.map((i) => ({ ...i }))
      };
    },
    destroy() {
      if (state.destroyed) return;
      state.destroyed = true;
      stopLoop();
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibilityChange);
        document.removeEventListener('tr:settings', onSettingsChange);
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('blur', onWindowBlur);
      }
      rootEl.removeEventListener('keydown', onKeyDown);
      rootEl.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('pointerdown', onCanvasPointerDown);
      canvas.removeEventListener('pointermove', onCanvasPointerMove);
      canvas.removeEventListener('pointerup', onCanvasPointerUp);
      canvas.removeEventListener('pointercancel', onCanvasPointerUp);
      leftBtn?.removeEventListener('pointerdown', onLeftDown);
      leftBtn?.removeEventListener('pointerup', onLeftUp);
      leftBtn?.removeEventListener('pointerleave', onLeftUp);
      leftBtn?.removeEventListener('pointercancel', onLeftUp);
      rightBtn?.removeEventListener('pointerdown', onRightDown);
      rightBtn?.removeEventListener('pointerup', onRightUp);
      rightBtn?.removeEventListener('pointerleave', onRightUp);
      rightBtn?.removeEventListener('pointercancel', onRightUp);
      flipBtn?.removeEventListener('click', onFlipClick);
      startBtn?.removeEventListener('click', onStartClick);
      pauseBtn?.removeEventListener('click', onPauseClick);
      skipBtn?.removeEventListener('click', onSkipClick);
      closeBtn?.removeEventListener('click', onSkipClick);
      for (const [btn, handler] of modeHandlers) {
        btn.removeEventListener('click', handler);
      }
      activeMounts.delete(containerEl);
    }
  };

  activeMounts.set(containerEl, controller);
  return controller;
}

// ---------------------------------------------------------------------------
// Dialog management & global launcher delegation
// ---------------------------------------------------------------------------

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not(:disabled)',
  'input:not(:disabled)',
  'select:not(:disabled)',
  'textarea:not(:disabled)',
  '[tabindex]:not([tabindex="-1"])'
].join(', ');

const dialogBindings = new WeakMap();
let launcherCleanup = null;

function isElementVisible(el) {
  if (!el || el.closest?.('[hidden]')) return false;
  if (typeof el.getClientRects === 'function') {
    return el.getClientRects().length > 0;
  }
  return true;
}

function getFocusableElements(container) {
  const nodes = container.querySelectorAll?.(FOCUSABLE_SELECTOR) || [];
  const result = [];
  for (const node of nodes) {
    if (isElementVisible(node)) result.push(node);
  }
  return result;
}

function ensureMinigameDialog() {
  if (typeof document === 'undefined') return null;
  let dialog = document.querySelector('[data-minigame-dialog]');
  if (dialog) return dialog;

  dialog = document.createElement('dialog');
  dialog.className = 'tr-dialog tr-minigame-dialog tr-panel js-only';
  dialog.setAttribute('data-minigame-dialog', '');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-labelledby', 'tr-minigame-title');
  buildStageMarkupInto(dialog, getDefaultStrings());
  document.body?.appendChild(dialog);
  return dialog;
}

function bindDialog(dialog) {
  if (dialogBindings.has(dialog)) {
    return dialogBindings.get(dialog);
  }

  let lastFocused = null;
  let gameController = null;

  function close() {
    if (!dialog.open && !dialog.hasAttribute('open')) return;
    if (typeof dialog.close === 'function') {
      dialog.close();
    } else {
      dialog.removeAttribute('open');
      handleClose();
    }
  }

  function handleClose() {
    if (gameController?.getState().phase === 'playing') {
      gameController.pause('close');
    }
    const target = lastFocused;
    lastFocused = null;
    if (target && typeof target.focus === 'function' && target.isConnected !== false) {
      target.focus();
    }
  }

  gameController = mountTamalCatch(dialog, {
    onExit: close
  });

  function onDialogKeydown(event) {
    if (event.key === 'Escape') {
      if (typeof dialog.close !== 'function') {
        event.preventDefault();
        close();
      }
      return;
    }

    if (event.key !== 'Tab' || (!dialog.open && !dialog.hasAttribute('open'))) return;

    const focusables = getFocusableElements(dialog);
    if (focusables.length === 0) {
      event.preventDefault();
      return;
    }

    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = document.activeElement;

    if (event.shiftKey) {
      if (active === first || !dialog.contains?.(active)) {
        event.preventDefault();
        last.focus();
      }
    } else if (active === last || !dialog.contains?.(active)) {
      event.preventDefault();
      first.focus();
    }
  }

  function onBackdropClick(event) {
    if (event.target !== dialog) return;
    const rect = typeof dialog.getBoundingClientRect === 'function'
      ? dialog.getBoundingClientRect()
      : null;
    if (
      !rect ||
      rect.width === 0 ||
      rect.height === 0 ||
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    ) {
      close();
    }
  }

  dialog.addEventListener('close', handleClose);
  dialog.addEventListener('keydown', onDialogKeydown);
  dialog.addEventListener('click', onBackdropClick);

  const binding = {
    dialog,
    controller: gameController,
    open(trigger = null) {
      if (dialog.open || dialog.hasAttribute('open')) {
        return gameController;
      }
      lastFocused = trigger || document.activeElement || null;
      gameController.reset();

      if (typeof dialog.showModal === 'function') {
        dialog.showModal();
      } else {
        dialog.setAttribute('open', '');
      }

      const startBtn = dialog.querySelector('[data-minigame-start]');
      const focusTarget = startBtn || getFocusableElements(dialog)[0] || gameController.canvas;
      focusTarget?.focus?.();
      return gameController;
    },
    close
  };

  dialogBindings.set(dialog, binding);
  return binding;
}

/**
 * Open the Tamal Catch `<dialog>`, mounting or creating it if needed.
 *
 * @param {HTMLElement|null} [triggerEl]
 */
export function openTamalCatchDialog(triggerEl = null) {
  if (typeof document === 'undefined') return null;
  const dialog = ensureMinigameDialog();
  if (!dialog) return null;
  const binding = bindDialog(dialog);
  return binding.open(triggerEl);
}

/**
 * Attach delegated click handling for `[data-game-launch="tamal-catch"]` triggers.
 */
export function initTamalCatchLauncher() {
  if (typeof document === 'undefined') return () => {};
  if (launcherCleanup) return launcherCleanup;

  const onDocumentClick = (event) => {
    const trigger = event.target?.closest?.('[data-game-launch="tamal-catch"]');
    if (!trigger) return;
    if (trigger.disabled || trigger.getAttribute?.('aria-disabled') === 'true') return;
    event.preventDefault();
    openTamalCatchDialog(trigger);
  };

  document.addEventListener('click', onDocumentClick);
  launcherCleanup = () => {
    document.removeEventListener('click', onDocumentClick);
    launcherCleanup = null;
  };
  return launcherCleanup;
}
