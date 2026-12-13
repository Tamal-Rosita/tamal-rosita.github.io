/**
 * gameover-404.js — Runtime localization, accessible countdown, and
 * Tamal Catch soft-launch for `/404.html`.
 */

import { showToast } from '../ui/toast.js';

function isReducedMotion() {
  if (typeof document !== 'undefined' && document.documentElement?.dataset?.motion === 'reduced') {
    return true;
  }
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return Boolean(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  return false;
}

function formatCountdown(template, seconds) {
  return String(template || '{seconds}').replace(/\{seconds\}/g, String(seconds));
}

function applySpanishLocalization(root) {
  const ds = root.dataset;
  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.lang = 'es';
  }

  const titleEl = root.querySelector('[data-gameover-title]');
  if (titleEl && ds.esHeading) titleEl.textContent = ds.esHeading;

  const msgEl = root.querySelector('[data-gameover-msg]');
  if (msgEl && ds.esMessage) msgEl.textContent = ds.esMessage;

  const homeEl = root.querySelector('[data-gameover-home]');
  if (homeEl) {
    if (ds.esContinue) homeEl.textContent = ds.esContinue;
    if (ds.esHome) homeEl.setAttribute('href', ds.esHome);
  }

  const gamesEl = root.querySelector('[data-gameover-games]');
  if (gamesEl) {
    if (ds.esGames) gamesEl.textContent = ds.esGames;
    if (ds.esProjects) gamesEl.setAttribute('href', ds.esProjects);
  }

  const coinLabelEl = root.querySelector('[data-gameover-coin-label]');
  if (coinLabelEl && ds.esCoin) coinLabelEl.textContent = ds.esCoin;

  const pauseBtn = root.querySelector('[data-countdown-pause]');
  if (pauseBtn && ds.esPause) pauseBtn.textContent = ds.esPause;

  const esHint = root.querySelector('[data-gameover-es-hint]');
  if (esHint) esHint.setAttribute('hidden', '');
}

async function playOptionalSfx(cue) {
  try {
    const mod = await import('../core/sfx.js');
    mod?.play?.(cue);
  } catch {
    // sfx.js is optional (TR-F8); ignore when not yet present.
  }
}

export function initGameOver404({ root: providedRoot } = {}) {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return () => {};
  }

  const root = providedRoot || document.querySelector('[data-gameover]');
  if (!root) {
    return () => {};
  }

  const ds = root.dataset;
  const pathname = window.location?.pathname || '';
  const isEs = pathname === '/es' || pathname.startsWith('/es/');

  if (isEs) {
    applySpanishLocalization(root);
  }

  const copy = {
    countdown: isEs ? ds.esCountdown : ds.enCountdown,
    pause: isEs ? ds.esPause : ds.enPause,
    resume: isEs ? ds.esResume : ds.enResume,
    paused: isEs ? ds.esPaused : ds.enPaused,
    comingSoon: isEs ? ds.esComingSoon : ds.enComingSoon
  };

  const homeEl = root.querySelector('[data-gameover-home]');
  const homeUrl = homeEl?.getAttribute('href') || (isEs ? '/es/' : '/');
  const countdownWrap = root.querySelector('[data-countdown-wrap]');
  const countdownLabelEl = root.querySelector('[data-countdown-label]');
  const countdownDigitsEl = root.querySelector('[data-countdown]');
  const pauseBtn = root.querySelector('[data-countdown-pause]');
  const coinBtn = root.querySelector('[data-game-launch="tamal-catch"]');

  let secondsLeft = 9;
  let paused = false;
  let timerId = null;

  function stopTimer() {
    if (timerId !== null) {
      window.clearInterval(timerId);
      timerId = null;
    }
  }

  function renderCountdown() {
    if (countdownDigitsEl) {
      countdownDigitsEl.textContent = String(secondsLeft);
    }
    if (countdownLabelEl) {
      countdownLabelEl.textContent = paused && copy.paused
        ? copy.paused
        : formatCountdown(copy.countdown, secondsLeft);
    }
    if (pauseBtn) {
      pauseBtn.setAttribute('aria-pressed', paused ? 'true' : 'false');
      pauseBtn.textContent = paused ? (copy.resume || 'Resume') : (copy.pause || 'Pause');
    }
  }

  function pauseCountdown() {
    if (paused) return;
    paused = true;
    stopTimer();
    renderCountdown();
  }

  function startCountdown() {
    if (isReducedMotion() || paused) return;
    stopTimer();
    renderCountdown();
    timerId = window.setInterval(() => {
      if (paused || isReducedMotion() || document.hidden || document.querySelector('dialog[open]')) {
        return;
      }
      secondsLeft = Math.max(0, secondsLeft - 1);
      renderCountdown();
      if (secondsLeft <= 0) {
        stopTimer();
        window.location.assign(homeUrl);
      }
    }, 1000);
  }

  if (isReducedMotion()) {
    if (countdownWrap) {
      countdownWrap.setAttribute('hidden', '');
    }
  } else {
    startCountdown();
  }

  const onPauseClick = () => {
    if (paused) {
      paused = false;
      startCountdown();
    } else {
      pauseCountdown();
    }
  };
  pauseBtn?.addEventListener('click', onPauseClick);

  const onSettingsOrDialog = () => {
    if (document.querySelector('dialog[open]')) {
      pauseCountdown();
    }
  };
  document.addEventListener('click', onSettingsOrDialog);

  const onSettingsChange = (event) => {
    if (event?.detail?.motion === 'reduced') {
      pauseCountdown();
      if (countdownWrap) countdownWrap.setAttribute('hidden', '');
    }
  };
  document.addEventListener('tr:settings', onSettingsChange);

  const onCoinClick = async () => {
    pauseCountdown();
    void playOptionalSfx('coin');
    try {
      const mod = await import('../games/tamal-catch.js');
      if (typeof mod?.openTamalCatchDialog === 'function') {
        mod.openTamalCatchDialog(coinBtn);
        return;
      }
    } catch {
      // TR-G2 tamal-catch.js not yet implemented; fall back to toast.
    }
    showToast(copy.comingSoon || 'Tamal Catch mini-game coming soon!');
  };
  coinBtn?.addEventListener('click', onCoinClick);

  return () => {
    stopTimer();
    pauseBtn?.removeEventListener('click', onPauseClick);
    document.removeEventListener('click', onSettingsOrDialog);
    document.removeEventListener('tr:settings', onSettingsChange);
    coinBtn?.removeEventListener('click', onCoinClick);
  };
}
