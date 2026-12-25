/**
 * settings-dialog.js — Accessible native <dialog> Options controller (TR-A6).
 *
 * Connects `[data-settings-dialog]` and `[data-settings-open]` triggers to
 * `core/settings.js`, `core/fx-loader.js`, and `ui/toast.js`.
 */

import * as settings from "../core/settings.js";
import { maybeLoadFX } from "../core/fx-loader.js";
import { showToast } from "./toast.js";

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not(:disabled)",
  "input:not(:disabled)",
  "select:not(:disabled)",
  "textarea:not(:disabled)",
  "details > summary",
  '[tabindex]:not([tabindex="-1"])',
].join(", ");

const IGNORED_SHORTCUT_SELECTOR =
  'input, textarea, select, [contenteditable]:not([contenteditable="false"])';

const activeControllers = new WeakMap();

function isElementVisible(el) {
  if (!el || el.closest?.("[hidden]")) return false;
  if (typeof el.getClientRects === "function") {
    return el.getClientRects().length > 0;
  }
  return true;
}

function getFocusableElements(container) {
  const nodes = container.querySelectorAll(FOCUSABLE_SELECTOR);
  const result = [];
  for (const node of nodes) {
    if (isElementVisible(node)) {
      result.push(node);
    }
  }
  return result;
}

function isEditableElement(el) {
  if (!el || typeof el.closest !== "function") return false;
  if (el.isContentEditable) return true;
  return Boolean(el.closest(IGNORED_SHORTCUT_SELECTOR));
}

export function initSettingsDialog() {
  if (typeof document === "undefined") return null;

  const dialog = document.querySelector("[data-settings-dialog]");
  if (!dialog) return null;

  if (activeControllers.has(dialog)) {
    return activeControllers.get(dialog);
  }

  const closeBtn = dialog.querySelector("[data-settings-close]");
  const form = dialog.querySelector("[data-settings-form]");
  const retryBanner = dialog.querySelector("[data-fx-retry]");
  const retryBtn = dialog.querySelector("[data-fx-retry-btn]");
  const resetBtn = dialog.querySelector("[data-settings-reset]");
  const resetCancelBtn = dialog.querySelector("[data-settings-reset-cancel]");
  const statusEl = dialog.querySelector("[data-settings-status]");

  const soundBadge = dialog.querySelector('[data-setting-output="sound"]');
  const volumeOutput = dialog.querySelector('[data-setting-output="volume"]');
  const crtOutput = dialog.querySelector('[data-setting-output="crt"]');

  const soundInput = dialog.querySelector('[data-setting="sound"]');
  const volumeInput = dialog.querySelector('[data-setting="volume"]');
  const crtInput = dialog.querySelector('[data-setting="crt"]');

  let lastFocused = null;
  let destroyed = false;

  function disarmReset({ clearStatus = true } = {}) {
    if (!resetBtn) return;
    delete resetBtn.dataset.armed;
    resetBtn.textContent = resetBtn.dataset.resetLabel || resetBtn.textContent;
    if (resetCancelBtn) {
      resetCancelBtn.hidden = true;
    }
    if (clearStatus && statusEl) {
      statusEl.textContent = "";
    }
  }

  function syncControls(resolved = settings.get()) {
    const raw = resolved?.raw || resolved || {};

    const themeValue = String(raw.theme ?? "auto");
    for (const radio of dialog.querySelectorAll(
      'input[data-setting="theme"]',
    )) {
      radio.checked = radio.value === themeValue;
    }

    const fxValue = String(raw.fx ?? "auto");
    for (const radio of dialog.querySelectorAll('input[data-setting="fx"]')) {
      radio.checked = radio.value === fxValue;
    }

    const motionValue = String(raw.motion ?? "auto");
    for (const radio of dialog.querySelectorAll(
      'input[data-setting="motion"]',
    )) {
      radio.checked = radio.value === motionValue;
    }

    const textValue = String(resolved?.text ?? "pixel");
    for (const radio of dialog.querySelectorAll('input[data-setting="text"]')) {
      radio.checked = radio.value === textValue;
    }

    const soundOn = Boolean(resolved?.sound);
    if (soundInput) {
      soundInput.checked = soundOn;
    }
    if (soundBadge) {
      soundBadge.textContent = soundOn
        ? soundBadge.dataset.onLabel || "On"
        : soundBadge.dataset.offLabel || "Off";
    }

    const volumePct = Math.max(
      0,
      Math.min(100, Math.round((resolved?.volume ?? 0.6) * 100)),
    );
    if (volumeInput) {
      volumeInput.value = String(volumePct);
      volumeInput.disabled = !soundOn;
    }
    if (volumeOutput) {
      volumeOutput.textContent = `${volumePct}%`;
    }

    const crtPct = Math.max(0, Math.min(100, Math.round(resolved?.crt ?? 60)));
    if (crtInput) {
      crtInput.value = String(crtPct);
    }
    if (crtOutput) {
      crtOutput.textContent = `${crtPct}%`;
    }
  }

  function open(trigger = null) {
    if (destroyed || dialog.open) return;

    lastFocused = trigger || document.activeElement || null;
    syncControls(settings.get());
    disarmReset();

    if (typeof dialog.showModal === "function") {
      dialog.showModal();
    } else {
      dialog.setAttribute("open", "");
    }

    const focusTarget = closeBtn || getFocusableElements(dialog)[0] || dialog;
    if (typeof focusTarget?.focus === "function") {
      focusTarget.focus();
    }
  }

  function close() {
    if (!dialog.open && !dialog.hasAttribute("open")) return;
    if (typeof dialog.close === "function") {
      dialog.close();
    } else {
      dialog.removeAttribute("open");
      handleDialogClose();
    }
  }

  function handleDialogClose() {
    disarmReset();
    const target = lastFocused;
    lastFocused = null;
    if (
      target &&
      typeof target.focus === "function" &&
      target.isConnected !== false
    ) {
      target.focus();
    }
  }

  function handleDocumentClick(event) {
    const trigger = event.target?.closest?.("[data-settings-open]");
    if (!trigger) return;
    if (trigger.disabled || trigger.getAttribute("aria-disabled") === "true")
      return;
    event.preventDefault();
    open(trigger);
  }

  function handleDocumentKeydown(event) {
    if (event.defaultPrevented) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key !== "o" && event.key !== "O") return;
    if (
      isEditableElement(document.activeElement) ||
      isEditableElement(event.target)
    )
      return;

    if (dialog.open) {
      event.preventDefault();
      close();
      return;
    }

    const otherOpen = document.querySelector("dialog[open]");
    if (otherOpen && otherOpen !== dialog) return;

    event.preventDefault();
    open(document.activeElement);
  }

  function handleDialogKeydown(event) {
    if (event.key === "Escape") {
      if (typeof dialog.close !== "function") {
        event.preventDefault();
        close();
      }
      return;
    }

    if (event.key !== "Tab" || !dialog.open) return;

    const focusables = getFocusableElements(dialog);
    if (focusables.length === 0) {
      event.preventDefault();
      return;
    }

    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = document.activeElement;

    if (event.shiftKey) {
      if (active === first || !dialog.contains(active)) {
        event.preventDefault();
        last.focus();
      }
    } else if (active === last || !dialog.contains(active)) {
      event.preventDefault();
      first.focus();
    }
  }

  function handleBackdropClick(event) {
    if (event.target !== dialog) return;
    const rect =
      typeof dialog.getBoundingClientRect === "function"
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

  function handleFormInput(event) {
    const target = event.target;
    if (!target || !target.dataset) return;
    const key = target.dataset.setting;
    if (!key) return;

    if (key === "theme" || key === "motion" || key === "text") {
      settings.set({ [key]: target.value });
      return;
    }

    if (key === "fx") {
      const fxVal = target.value === "auto" ? "auto" : Number(target.value);
      settings.set({ fx: fxVal });
      return;
    }

    if (key === "sound") {
      settings.set({ sound: Boolean(target.checked) });
      return;
    }

    if (key === "volume") {
      const pct = Number(target.value);
      if (Number.isFinite(pct)) {
        settings.set({ volume: Math.max(0, Math.min(1, pct / 100)) });
      }
      return;
    }

    if (key === "crt") {
      const crtVal = Number(target.value);
      if (Number.isFinite(crtVal)) {
        settings.set({ crt: Math.max(0, Math.min(100, Math.round(crtVal))) });
      }
    }
  }

  function handleRetryClick(event) {
    if (
      retryBtn &&
      event.target !== retryBanner &&
      !event.target?.closest?.("[data-fx-retry-btn]")
    ) {
      return;
    }
    if (retryBanner) {
      retryBanner.hidden = true;
    }
    void maybeLoadFX({ force: true });
  }

  function handleFxFail() {
    if (retryBanner) {
      retryBanner.hidden = false;
    }
  }

  function handleFxReady() {
    if (retryBanner) {
      retryBanner.hidden = true;
    }
  }

  function handleResetClick() {
    if (!resetBtn) return;

    if (resetBtn.dataset.armed !== "true") {
      resetBtn.dataset.armed = "true";
      resetBtn.textContent =
        resetBtn.dataset.confirmLabel || resetBtn.textContent;
      if (resetCancelBtn) {
        resetCancelBtn.hidden = false;
      }
      if (statusEl) {
        statusEl.textContent = resetBtn.dataset.confirmMessage || "";
      }
      return;
    }

    const doneMsg = resetBtn.dataset.doneMessage || "Local data cleared.";
    disarmReset({ clearStatus: false });
    settings.reset({ all: true });
    if (statusEl) {
      statusEl.textContent = doneMsg;
    }
    showToast(doneMsg);
  }

  function handleResetCancel() {
    disarmReset();
    resetBtn?.focus();
  }

  function handleCloseBtnClick() {
    close();
  }

  syncControls(settings.get());
  const unsubscribe = settings.subscribe(syncControls);

  document.addEventListener("click", handleDocumentClick);
  document.addEventListener("keydown", handleDocumentKeydown);
  document.addEventListener("tr:fxfail", handleFxFail);
  document.addEventListener("tr:fxready", handleFxReady);

  dialog.addEventListener("close", handleDialogClose);
  dialog.addEventListener("keydown", handleDialogKeydown);
  dialog.addEventListener("click", handleBackdropClick);
  closeBtn?.addEventListener("click", handleCloseBtnClick);
  form?.addEventListener("input", handleFormInput);
  form?.addEventListener("change", handleFormInput);
  retryBanner?.addEventListener("click", handleRetryClick);
  resetBtn?.addEventListener("click", handleResetClick);
  resetCancelBtn?.addEventListener("click", handleResetCancel);

  const controller = {
    open,
    close,
    destroy() {
      if (destroyed) return;
      destroyed = true;
      unsubscribe();
      document.removeEventListener("click", handleDocumentClick);
      document.removeEventListener("keydown", handleDocumentKeydown);
      document.removeEventListener("tr:fxfail", handleFxFail);
      document.removeEventListener("tr:fxready", handleFxReady);
      dialog.removeEventListener("close", handleDialogClose);
      dialog.removeEventListener("keydown", handleDialogKeydown);
      dialog.removeEventListener("click", handleBackdropClick);
      closeBtn?.removeEventListener("click", handleCloseBtnClick);
      form?.removeEventListener("input", handleFormInput);
      form?.removeEventListener("change", handleFormInput);
      retryBanner?.removeEventListener("click", handleRetryClick);
      resetBtn?.removeEventListener("click", handleResetClick);
      resetCancelBtn?.removeEventListener("click", handleResetCancel);
      activeControllers.delete(dialog);
    },
  };

  activeControllers.set(dialog, controller);
  return controller;
}
