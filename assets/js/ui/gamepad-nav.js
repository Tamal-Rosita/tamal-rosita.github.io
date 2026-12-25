/**
 * gamepad-nav.js — EmulationStation-style desktop button-hint bar and
 * Standard Gamepad API navigation (`TR-B3`).
 */

import { getCarousel } from "./carousel.js";
import { play as defaultPlaySfx } from "../core/sfx.js";
import { showToast as defaultShowToast } from "./toast.js";

export const DEADZONE = 0.35;
export const REPEAT_DELAY = 360;
export const REPEAT_INTERVAL = 110;

const CAROUSEL_SELECTOR = "[data-carousel-region], [data-carousel]";
const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "summary",
  '[tabindex]:not([tabindex="-1"])',
].join(", ");

const DEFAULT_PAD_TOAST = {
  en: "Controller connected — use D-pad to navigate.",
  es: "Mando conectado — usa la cruceta para navegar.",
};

function isReducedMotion() {
  if (
    typeof document !== "undefined" &&
    document.documentElement?.dataset?.motion === "reduced"
  ) {
    return true;
  }
  if (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function"
  ) {
    return Boolean(
      window.matchMedia("(prefers-reduced-motion: reduce)")?.matches,
    );
  }
  return false;
}

function isButtonPressed(btn) {
  if (!btn) return false;
  if (typeof btn === "object") {
    return (
      Boolean(btn.pressed) || (typeof btn.value === "number" && btn.value > 0.5)
    );
  }
  return Boolean(btn);
}

function getTopOpenDialog() {
  if (typeof document === "undefined") return null;
  const dialogs = Array.from(document.querySelectorAll("dialog[open]"));
  return dialogs.length > 0 ? dialogs[dialogs.length - 1] : null;
}

function isVisibleFocusable(el) {
  if (!el || el.hidden) return false;
  if (el.disabled) return false;
  if (
    typeof el.getAttribute === "function" &&
    el.getAttribute("aria-disabled") === "true"
  ) {
    return false;
  }
  if (typeof el.closest === "function") {
    if (el.closest('[hidden], [inert], [aria-hidden="true"]')) return false;
    const closedDetails = el.closest("details:not([open])");
    if (closedDetails && el.tagName !== "SUMMARY") return false;
  }
  if (
    typeof window !== "undefined" &&
    typeof window.getComputedStyle === "function"
  ) {
    try {
      const style = window.getComputedStyle(el);
      if (
        style &&
        (style.display === "none" || style.visibility === "hidden")
      ) {
        return false;
      }
    } catch {
      // Ignore partial getComputedStyle mocks.
    }
  }
  if (typeof el.getClientRects === "function") {
    const rects = el.getClientRects();
    if (rects && rects.length === 0) return false;
  }
  return true;
}

function getFocusableElements(scopeRoot) {
  if (!scopeRoot || typeof scopeRoot.querySelectorAll !== "function") return [];
  const candidates = Array.from(scopeRoot.querySelectorAll(FOCUSABLE_SELECTOR));
  return candidates.filter(isVisibleFocusable);
}

function isCarouselElement(el) {
  return Boolean(
    el && typeof el.closest === "function" && el.closest(CAROUSEL_SELECTOR),
  );
}

function getNow() {
  if (
    typeof performance !== "undefined" &&
    typeof performance.now === "function"
  ) {
    return performance.now();
  }
  return Date.now();
}

function dispatchArrowFallback(target, key) {
  if (!target || typeof target.dispatchEvent !== "function") return;
  const Ctor =
    typeof KeyboardEvent === "function"
      ? KeyboardEvent
      : typeof window !== "undefined" &&
          typeof window.KeyboardEvent === "function"
        ? window.KeyboardEvent
        : null;
  if (Ctor) {
    target.dispatchEvent(
      new Ctor("keydown", { key, bubbles: true, cancelable: true }),
    );
    return;
  }
  if (typeof Event === "function") {
    const ev = new Event("keydown", { bubbles: true, cancelable: true });
    ev.key = key;
    target.dispatchEvent(ev);
  }
}

function closeDialogCleanly(dialog) {
  if (!dialog) return;
  if (typeof dialog.close === "function") {
    dialog.close();
    return;
  }
  dialog.removeAttribute?.("open");
  if (
    typeof Event === "function" &&
    typeof dialog.dispatchEvent === "function"
  ) {
    dialog.dispatchEvent(new Event("close"));
  }
}

function activateElement(el) {
  if (!el) return;
  if (typeof el.click === "function") {
    el.click();
    return;
  }
  if (typeof el.dispatchEvent === "function" && typeof Event === "function") {
    el.dispatchEvent(new Event("click", { bubbles: true, cancelable: true }));
  }
}

function getConnectedPads(nav) {
  if (!nav || typeof nav.getGamepads !== "function") return [];
  let raw;
  try {
    raw = nav.getGamepads();
  } catch {
    return [];
  }
  if (!raw) return [];
  const pads = [];
  for (let i = 0; i < raw.length; i += 1) {
    const pad = raw[i];
    if (pad && pad.connected !== false) {
      pads.push(pad);
    }
  }
  return pads;
}

function readPadInputs(pads) {
  let left = false;
  let right = false;
  let up = false;
  let down = false;
  let a = false;
  let b = false;
  let start = false;

  for (const pad of pads) {
    const buttons = pad.buttons || [];
    const axes = pad.axes || [];

    if (isButtonPressed(buttons[0])) a = true;
    if (isButtonPressed(buttons[1])) b = true;
    if (isButtonPressed(buttons[9])) start = true;

    const dLeft = isButtonPressed(buttons[14]);
    const dRight = isButtonPressed(buttons[15]);
    const dUp = isButtonPressed(buttons[12]);
    const dDown = isButtonPressed(buttons[13]);

    const ax =
      typeof axes[0] === "number" && Number.isFinite(axes[0]) ? axes[0] : 0;
    const ay =
      typeof axes[1] === "number" && Number.isFinite(axes[1]) ? axes[1] : 0;
    const absX = Math.abs(ax);
    const absY = Math.abs(ay);

    let stickLeft = false;
    let stickRight = false;
    let stickUp = false;
    let stickDown = false;

    if (absX >= DEADZONE || absY >= DEADZONE) {
      if (absX >= absY) {
        if (absX >= DEADZONE) {
          if (ax < 0) stickLeft = true;
          else stickRight = true;
        }
      } else if (absY >= DEADZONE) {
        if (ay < 0) stickUp = true;
        else stickDown = true;
      }
    }

    if (dLeft || stickLeft) left = true;
    if (dRight || stickRight) right = true;
    if (dUp || stickUp) up = true;
    if (dDown || stickDown) down = true;
  }

  if (left && right) {
    left = false;
    right = false;
  }
  if (up && down) {
    up = false;
    down = false;
  }

  return { left, right, up, down, a, b, start };
}

/**
 * Initialize button-hint bar visibility and Gamepad API navigation.
 *
 * @param {{ playSfx?: Function, showToast?: Function }} [options]
 * @returns {{ destroy: Function } | null}
 */
export function initGamepadNav(options = {}) {
  if (typeof document === "undefined" || typeof window === "undefined") {
    return null;
  }

  const nav = typeof navigator !== "undefined" ? navigator : window.navigator;
  const playSfx =
    typeof options.playSfx === "function" ? options.playSfx : defaultPlaySfx;
  const showToast =
    typeof options.showToast === "function"
      ? options.showToast
      : defaultShowToast;

  const hasGamepadApi = Boolean(nav && typeof nav.getGamepads === "function");

  let destroyed = false;
  let rafId = null;
  let hasShownConnectToast = false;
  let knownConnected = 0;

  const dirState = {
    left: { held: false, nextAt: 0 },
    right: { held: false, nextAt: 0 },
    up: { held: false, nextAt: 0 },
    down: { held: false, nextAt: 0 },
  };

  const prevButtons = {
    a: false,
    b: false,
    start: false,
  };

  function safePlay(cue) {
    try {
      playSfx(cue);
    } catch {
      // Ignore audio failures in headless/restricted contexts.
    }
  }

  function getHintsEl() {
    return document.querySelector("[data-button-hints]");
  }

  function setHintsVisible(visible) {
    const hintsEl = getHintsEl();
    if (!hintsEl) return;
    if (hintsEl.dataset) {
      hintsEl.dataset.visible = visible ? "true" : "false";
    } else {
      hintsEl.setAttribute("data-visible", visible ? "true" : "false");
    }
  }

  function currentPadCount() {
    if (!hasGamepadApi) return 0;
    const polled = getConnectedPads(nav).length;
    return Math.max(polled, knownConnected);
  }

  function syncHintsVisibility() {
    const padPresent = currentPadCount() > 0;
    const inCarousel = isCarouselElement(document.activeElement);
    setHintsVisible(padPresent || inCarousel);
  }

  function resetInputState() {
    for (const key of Object.keys(dirState)) {
      dirState[key].held = false;
      dirState[key].nextAt = 0;
    }
    prevButtons.a = false;
    prevButtons.b = false;
    prevButtons.start = false;
  }

  function stepFocus(delta) {
    const openDialog = getTopOpenDialog();
    const scopeRoot = openDialog || document;
    const focusables = getFocusableElements(scopeRoot);

    if (focusables.length === 0) {
      if (!openDialog && typeof window.scrollBy === "function") {
        window.scrollBy({
          top: delta * 240,
          behavior: isReducedMotion() ? "auto" : "smooth",
        });
        safePlay("move");
      }
      return;
    }

    const active = document.activeElement;
    const currentIdx = focusables.indexOf(active);
    let nextIdx;

    if (currentIdx === -1) {
      nextIdx = delta > 0 ? 0 : focusables.length - 1;
    } else {
      nextIdx = (currentIdx + delta + focusables.length) % focusables.length;
    }

    const nextEl = focusables[nextIdx];
    nextEl?.focus?.();
    if (typeof nextEl?.scrollIntoView === "function") {
      try {
        nextEl.scrollIntoView({
          block: "nearest",
          inline: "nearest",
          behavior: isReducedMotion() ? "auto" : "smooth",
        });
      } catch {
        nextEl.scrollIntoView(false);
      }
    }
    safePlay("move");
  }

  function handleHorizontal(dir) {
    const openDialog = getTopOpenDialog();
    if (!openDialog) {
      const active = document.activeElement;
      const carouselRoot = active?.closest?.(CAROUSEL_SELECTOR);
      if (carouselRoot) {
        const ctrl = getCarousel(carouselRoot);
        if (ctrl && typeof (dir < 0 ? ctrl.prev : ctrl.next) === "function") {
          const prevState =
            typeof ctrl.getState === "function" ? ctrl.getState() : null;
          if (dir < 0) {
            ctrl.prev("pad");
          } else {
            ctrl.next("pad");
          }
          const nextState =
            typeof ctrl.getState === "function" ? ctrl.getState() : null;

          if (active.closest?.(".tr-carousel__item")) {
            const selectedLink = carouselRoot.querySelector(
              ".tr-carousel__item.is-selected .tr-game-card__link, .tr-carousel__item.is-selected a[href]",
            );
            selectedLink?.focus?.({ preventScroll: true });
          }

          if (prevState && nextState && prevState.index === nextState.index) {
            safePlay("move");
          }
          return;
        }

        dispatchArrowFallback(
          active || carouselRoot,
          dir < 0 ? "ArrowLeft" : "ArrowRight",
        );
        safePlay("move");
        return;
      }
    }

    stepFocus(dir);
  }

  function handleActionA() {
    safePlay("select");
    const openDialog = getTopOpenDialog();
    const active = document.activeElement;

    if (openDialog && (!active || !openDialog.contains?.(active))) {
      const first = getFocusableElements(openDialog)[0];
      if (first) {
        first.focus?.();
        activateElement(first);
      }
      return;
    }

    if (
      !active ||
      active === document.body ||
      active === document.documentElement
    ) {
      return;
    }

    if (!openDialog && active.closest?.("[data-carousel]")) {
      const selectedLink = active
        .closest("[data-carousel]")
        .querySelector(
          ".tr-carousel__item.is-selected .tr-game-card__link, .tr-carousel__item.is-selected a[href]",
        );
      if (selectedLink && active.closest(".tr-carousel__track") === active) {
        activateElement(selectedLink);
        return;
      }
    }

    activateElement(active);
  }

  function handleActionB() {
    safePlay("back");
    const openDialog = getTopOpenDialog();
    if (openDialog) {
      closeDialogCleanly(openDialog);
      return;
    }

    const active = document.activeElement;
    if (isCarouselElement(active)) {
      active?.blur?.();
      syncHintsVisibility();
      return;
    }

    const hist = window.history;
    if (
      hist &&
      typeof hist.back === "function" &&
      (hist.length == null || hist.length > 1)
    ) {
      hist.back();
    }
  }

  function handleActionStart() {
    safePlay("select");
    const settingsDialog = document.querySelector("[data-settings-dialog]");
    if (
      settingsDialog &&
      (settingsDialog.open || settingsDialog.hasAttribute?.("open"))
    ) {
      closeDialogCleanly(settingsDialog);
      return;
    }

    const trigger = document.querySelector("[data-settings-open]");
    if (
      trigger &&
      !trigger.disabled &&
      trigger.getAttribute?.("aria-disabled") !== "true"
    ) {
      activateElement(trigger);
      return;
    }

    if (settingsDialog) {
      if (typeof settingsDialog.showModal === "function") {
        settingsDialog.showModal();
      } else {
        settingsDialog.setAttribute?.("open", "");
      }
    }
  }

  function processDirection(key, active, now, callback) {
    const state = dirState[key];
    if (!active) {
      state.held = false;
      state.nextAt = 0;
      return;
    }

    if (!state.held) {
      state.held = true;
      state.nextAt = now + REPEAT_DELAY;
      callback();
      return;
    }

    if (now >= state.nextAt) {
      state.nextAt = now + REPEAT_INTERVAL;
      callback();
    }
  }

  function stopPolling() {
    if (rafId !== null && typeof window.cancelAnimationFrame === "function") {
      window.cancelAnimationFrame(rafId);
    }
    rafId = null;
  }

  function pollFrame(ts) {
    rafId = null;
    if (destroyed || !hasGamepadApi || document.hidden) {
      return;
    }

    const pads = getConnectedPads(nav);
    if (pads.length === 0) {
      knownConnected = 0;
      resetInputState();
      syncHintsVisibility();
      return;
    }

    knownConnected = pads.length;
    const now = typeof ts === "number" && Number.isFinite(ts) ? ts : getNow();
    const input = readPadInputs(pads);

    processDirection("left", input.left, now, () => handleHorizontal(-1));
    processDirection("right", input.right, now, () => handleHorizontal(1));
    processDirection("up", input.up, now, () => stepFocus(-1));
    processDirection("down", input.down, now, () => stepFocus(1));

    if (input.a && !prevButtons.a) {
      handleActionA();
    }
    if (input.b && !prevButtons.b) {
      handleActionB();
    }
    if (input.start && !prevButtons.start) {
      handleActionStart();
    }

    prevButtons.a = input.a;
    prevButtons.b = input.b;
    prevButtons.start = input.start;

    if (
      !destroyed &&
      !document.hidden &&
      typeof window.requestAnimationFrame === "function"
    ) {
      rafId = window.requestAnimationFrame(pollFrame);
    }
  }

  function startPolling() {
    if (destroyed || !hasGamepadApi || document.hidden || rafId !== null)
      return;
    if (typeof window.requestAnimationFrame === "function") {
      rafId = window.requestAnimationFrame(pollFrame);
    }
  }

  const onFocusIn = (event) => {
    if (isCarouselElement(event?.target)) {
      setHintsVisible(true);
    }
  };

  const onFocusOut = (event) => {
    if (!isCarouselElement(event?.target)) return;
    if (isCarouselElement(event?.relatedTarget)) return;
    if (currentPadCount() === 0) {
      setHintsVisible(false);
    }
  };

  document.addEventListener("focusin", onFocusIn);
  document.addEventListener("focusout", onFocusOut);

  let onGamepadConnected = null;
  let onGamepadDisconnected = null;
  let onVisibilityChange = null;

  if (hasGamepadApi) {
    onGamepadConnected = () => {
      const polled = getConnectedPads(nav).length;
      knownConnected = Math.max(
        polled,
        knownConnected + (polled === 0 ? 1 : 0),
      );
      setHintsVisible(true);

      if (!hasShownConnectToast) {
        hasShownConnectToast = true;
        const hintsEl = getHintsEl();
        const lang = (document.documentElement?.lang || "en").slice(0, 2);
        const msg =
          hintsEl?.dataset?.padConnectedMsg ||
          hintsEl?.getAttribute?.("data-pad-connected-msg") ||
          DEFAULT_PAD_TOAST[lang] ||
          DEFAULT_PAD_TOAST.en;
        try {
          showToast(msg);
        } catch {
          // Ignore toast errors in headless tests without toast region.
        }
      }

      startPolling();
    };

    onGamepadDisconnected = () => {
      const polled = getConnectedPads(nav).length;
      knownConnected = polled > 0 ? polled : Math.max(0, knownConnected - 1);
      if (knownConnected === 0) {
        stopPolling();
        resetInputState();
        if (!isCarouselElement(document.activeElement)) {
          setHintsVisible(false);
        }
      }
    };

    onVisibilityChange = () => {
      if (document.hidden) {
        stopPolling();
        resetInputState();
      } else if (currentPadCount() > 0) {
        startPolling();
      }
    };

    window.addEventListener("gamepadconnected", onGamepadConnected);
    window.addEventListener("gamepaddisconnected", onGamepadDisconnected);
    document.addEventListener("visibilitychange", onVisibilityChange);

    const initialPads = getConnectedPads(nav);
    if (initialPads.length > 0) {
      knownConnected = initialPads.length;
      setHintsVisible(true);
      startPolling();
    }
  } else {
    syncHintsVisibility();
  }

  return {
    destroy() {
      if (destroyed) return;
      destroyed = true;
      stopPolling();
      resetInputState();
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
      if (onGamepadConnected) {
        window.removeEventListener("gamepadconnected", onGamepadConnected);
      }
      if (onGamepadDisconnected) {
        window.removeEventListener(
          "gamepaddisconnected",
          onGamepadDisconnected,
        );
      }
      if (onVisibilityChange) {
        document.removeEventListener("visibilitychange", onVisibilityChange);
      }
    },
  };
}
