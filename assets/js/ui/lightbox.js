/**
 * lightbox.js — Accessible native <dialog> screenshot viewer (TR-D5).
 *
 * Features:
 * - Intercepts `[data-lightbox-trigger]` clicks and opens `[data-lightbox]` via `showModal()`
 * - Integer-scale pixel-art rendering for `pixel === true` screenshots
 * - Keyboard navigation (`Esc`, `ArrowLeft`, `ArrowRight`, `Home`, `End`)
 * - Touch swipe navigation on `[data-lightbox-stage]`
 * - Backdrop click close, SFX cues (`select`, `move`, `back`), and focus restoration
 */

import { play } from "../core/sfx.js";

const controllers = new WeakMap();
const SWIPE_MIN_X = 40;
const SWIPE_RATIO = 1.5;

export function computeIntegerScale(natW, natH, stageW, stageH) {
  if (
    !Number.isFinite(natW) ||
    !Number.isFinite(natH) ||
    natW <= 0 ||
    natH <= 0
  ) {
    return 1;
  }
  if (
    !Number.isFinite(stageW) ||
    !Number.isFinite(stageH) ||
    stageW <= 0 ||
    stageH <= 0
  ) {
    return 1;
  }
  return Math.max(1, Math.floor(Math.min(stageW / natW, stageH / natH)));
}

function readTriggerItem(trigger, index) {
  const imgChild = trigger.querySelector?.("img") || null;
  const src =
    trigger.dataset?.src ||
    trigger.getAttribute?.("data-src") ||
    trigger.getAttribute?.("href") ||
    imgChild?.getAttribute?.("src") ||
    "";

  const altAttr = trigger.dataset?.alt ?? trigger.getAttribute?.("data-alt");
  const alt =
    altAttr !== null && altAttr !== undefined
      ? String(altAttr)
      : String(imgChild?.getAttribute?.("alt") ?? "");

  const rawPixel =
    trigger.dataset?.pixel ?? trigger.getAttribute?.("data-pixel");
  const pixel =
    rawPixel === "true" ||
    (rawPixel == null && Boolean(imgChild?.classList?.contains("tr-pixel")));

  return {
    trigger,
    index,
    src,
    alt,
    pixel,
  };
}

function measureStageBox(matEl, stageEl) {
  const target = matEl || stageEl;
  if (!target) return { width: 0, height: 0 };

  let width = 0;
  let height = 0;

  if (typeof target.getBoundingClientRect === "function") {
    const rect = target.getBoundingClientRect();
    width = rect?.width || 0;
    height = rect?.height || 0;
  }

  if (width <= 0 && Number.isFinite(target.clientWidth)) {
    width = target.clientWidth;
  }
  if (height <= 0 && Number.isFinite(target.clientHeight)) {
    height = target.clientHeight;
  }

  if (
    typeof window !== "undefined" &&
    typeof window.getComputedStyle === "function"
  ) {
    try {
      const cs = window.getComputedStyle(target);
      const padX =
        (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
      const padY =
        (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
      const borderX =
        (parseFloat(cs.borderLeftWidth) || 0) +
        (parseFloat(cs.borderRightWidth) || 0);
      const borderY =
        (parseFloat(cs.borderTopWidth) || 0) +
        (parseFloat(cs.borderBottomWidth) || 0);
      width = Math.max(0, width - padX - borderX);
      height = Math.max(0, height - padY - borderY);
    } catch {
      // Ignore synthetic elements unsupported by getComputedStyle.
    }
  }

  return { width, height };
}

export function initLightbox({
  root = typeof document !== "undefined" ? document : null,
} = {}) {
  if (typeof document === "undefined" || !root) return null;

  const dialog = root.querySelector?.("[data-lightbox]") || null;
  const triggers = Array.from(
    root.querySelectorAll?.("[data-lightbox-trigger]") || [],
  );
  if (!dialog || triggers.length === 0) return null;

  if (controllers.has(dialog)) {
    return controllers.get(dialog);
  }

  const titleEl = dialog.querySelector("[data-lightbox-title]");
  const counterEl = dialog.querySelector("[data-lightbox-counter]");
  const counterShortEl =
    counterEl?.querySelector("[data-lightbox-counter-short]") || null;
  const counterSrEl =
    counterEl?.querySelector("[data-lightbox-counter-sr]") || null;
  const closeBtn = dialog.querySelector("[data-lightbox-close]");
  const prevBtn = dialog.querySelector("[data-lightbox-prev]");
  const nextBtn = dialog.querySelector("[data-lightbox-next]");
  const stageEl = dialog.querySelector("[data-lightbox-stage]");
  const matEl = dialog.querySelector("[data-lightbox-mat]");
  const imgEl = dialog.querySelector("[data-lightbox-img]");
  const captionEl = dialog.querySelector("[data-lightbox-caption]");

  const items = triggers.map((trigger, i) => readTriggerItem(trigger, i));
  const defaultTitle = titleEl?.textContent?.trim() || "Screenshots";
  const counterPattern =
    counterEl?.dataset?.counterPattern ||
    counterEl?.getAttribute?.("data-counter-pattern") ||
    "";

  let currentIndex = 0;
  let lastFocusedEl = null;
  let renderToken = 0;
  let activeLoadCleanup = null;
  let destroyed = false;
  let activeGesture = null;
  let lastPointerGestureAt = 0;

  function isOpen() {
    return Boolean(dialog.open || dialog.hasAttribute?.("open"));
  }

  function clearPendingLoad() {
    if (activeLoadCleanup) {
      activeLoadCleanup();
      activeLoadCleanup = null;
    }
  }

  function updateCounter(index) {
    if (!counterEl) return;
    const current = index + 1;
    const total = items.length;
    const shortText = `${current} / ${total}`;
    const formatted = counterPattern
      ? counterPattern
          .replace("{current}", String(current))
          .replace("{total}", String(total))
      : shortText;

    if (counterShortEl || counterSrEl) {
      if (counterShortEl) counterShortEl.textContent = shortText;
      if (counterSrEl) counterSrEl.textContent = formatted;
    } else {
      counterEl.textContent = formatted;
    }
  }

  function applyPixelScale() {
    if (!imgEl || !isOpen()) return;
    const item = items[currentIndex];
    if (!item || !item.pixel) return;

    const natW = imgEl.naturalWidth || 0;
    const natH = imgEl.naturalHeight || 0;
    if (natW <= 0 || natH <= 0) return;

    const box = measureStageBox(matEl, stageEl);
    const scale = computeIntegerScale(natW, natH, box.width, box.height);
    imgEl.style.width = `${natW * scale}px`;
    imgEl.style.height = `${natH * scale}px`;
  }

  function resetImageSizing() {
    if (!imgEl) return;
    imgEl.style.width = "";
    imgEl.style.height = "";
  }

  function renderCurrent() {
    const item = items[currentIndex];
    if (!item) return;

    clearPendingLoad();
    const token = ++renderToken;

    if (titleEl) {
      titleEl.textContent = item.alt || defaultTitle;
    }
    if (captionEl) {
      captionEl.textContent = item.alt || "";
    }
    updateCounter(currentIndex);

    const single = items.length <= 1;
    if (prevBtn) prevBtn.disabled = single;
    if (nextBtn) nextBtn.disabled = single;

    if (!imgEl) return;

    resetImageSizing();
    if (item.pixel) {
      imgEl.classList.add("tr-pixel");
    } else {
      imgEl.classList.remove("tr-pixel");
    }

    imgEl.alt = item.alt || "";
    imgEl.src = item.src;

    if (!item.pixel) return;

    const finalizeScale = () => {
      if (destroyed || token !== renderToken || !isOpen()) return;
      applyPixelScale();
    };

    if (typeof imgEl.decode === "function") {
      Promise.resolve()
        .then(() => imgEl.decode())
        .then(finalizeScale)
        .catch(() => {
          if (imgEl.naturalWidth > 0 && imgEl.naturalHeight > 0) {
            finalizeScale();
          }
        });
    }

    if (imgEl.complete && imgEl.naturalWidth > 0 && imgEl.naturalHeight > 0) {
      finalizeScale();
    } else if (typeof imgEl.addEventListener === "function") {
      const onLoad = () => {
        clearPendingLoad();
        finalizeScale();
      };
      const onError = () => {
        clearPendingLoad();
      };
      imgEl.addEventListener("load", onLoad, { once: true });
      imgEl.addEventListener("error", onError, { once: true });
      activeLoadCleanup = () => {
        imgEl.removeEventListener("load", onLoad);
        imgEl.removeEventListener("error", onError);
      };
    }
  }

  function goTo(index, { silent = false } = {}) {
    if (items.length === 0) return;
    const normalized = ((index % items.length) + items.length) % items.length;
    currentIndex = normalized;
    if (!silent) {
      play("move");
    }
    renderCurrent();
  }

  function next() {
    if (items.length <= 1) return;
    goTo(currentIndex + 1);
  }

  function prev() {
    if (items.length <= 1) return;
    goTo(currentIndex - 1);
  }

  function open(index = 0, triggerEl = null) {
    if (destroyed || items.length === 0) return;
    const normalized = ((index % items.length) + items.length) % items.length;
    currentIndex = normalized;
    lastFocusedEl =
      triggerEl || items[normalized]?.trigger || document.activeElement || null;

    if (!isOpen()) {
      if (typeof dialog.showModal === "function") {
        dialog.showModal();
      } else {
        dialog.setAttribute("open", "");
      }
    }

    renderCurrent();
    play("select");

    const focusTarget = closeBtn || nextBtn || dialog;
    if (typeof focusTarget?.focus === "function") {
      focusTarget.focus();
    }
  }

  function handleDialogClose() {
    clearPendingLoad();
    renderToken += 1;
    activeGesture = null;
    play("back");

    const target = lastFocusedEl;
    lastFocusedEl = null;
    if (
      target &&
      typeof target.focus === "function" &&
      target.isConnected !== false
    ) {
      target.focus();
    }
  }

  function close() {
    if (!isOpen()) return;
    if (typeof dialog.close === "function") {
      dialog.close();
    } else {
      dialog.removeAttribute("open");
      handleDialogClose();
    }
  }

  function onRootClick(event) {
    const trigger = event.target?.closest?.("[data-lightbox-trigger]");
    if (!trigger) return;

    const index = items.findIndex((item) => item.trigger === trigger);
    if (index === -1) return;

    event.preventDefault();
    open(index, trigger);
  }

  function onDialogKeydown(event) {
    if (!isOpen()) return;

    if (event.key === "Escape") {
      if (typeof dialog.close !== "function") {
        event.preventDefault();
        close();
      }
      return;
    }

    if (event.metaKey || event.ctrlKey || event.altKey) return;

    switch (event.key) {
      case "ArrowLeft":
        event.preventDefault();
        prev();
        break;
      case "ArrowRight":
        event.preventDefault();
        next();
        break;
      case "Home":
        if (items.length > 1) {
          event.preventDefault();
          goTo(0);
        }
        break;
      case "End":
        if (items.length > 1) {
          event.preventDefault();
          goTo(items.length - 1);
        }
        break;
      default:
        break;
    }
  }

  function onBackdropClick(event) {
    if (event.target !== dialog) return;
    const rect =
      typeof dialog.getBoundingClientRect === "function"
        ? dialog.getBoundingClientRect()
        : null;
    const hasCoords =
      typeof event.clientX === "number" && typeof event.clientY === "number";

    if (
      !hasCoords ||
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

  function handleSwipeDelta(dx, dy) {
    if (
      Math.abs(dx) >= SWIPE_MIN_X &&
      Math.abs(dx) > Math.abs(dy) * SWIPE_RATIO
    ) {
      if (dx < 0) {
        next();
      } else {
        prev();
      }
    }
  }

  function onStagePointerDown(event) {
    if (!isOpen()) return;
    if (event.pointerType === "mouse") return;
    if (typeof event.clientX !== "number" || typeof event.clientY !== "number")
      return;
    activeGesture = {
      source: "pointer",
      id: event.pointerId ?? "p",
      x: event.clientX,
      y: event.clientY,
    };
  }

  function onStagePointerUp(event) {
    if (!activeGesture || activeGesture.source !== "pointer") return;
    if (event.pointerId !== undefined && event.pointerId !== activeGesture.id)
      return;
    const startX = activeGesture.x;
    const startY = activeGesture.y;
    activeGesture = null;
    lastPointerGestureAt = Date.now();
    if (typeof event.clientX !== "number" || typeof event.clientY !== "number")
      return;
    handleSwipeDelta(event.clientX - startX, event.clientY - startY);
  }

  function onStageTouchStart(event) {
    if (!isOpen() || activeGesture) return;
    const touch = event.changedTouches?.[0] || event.touches?.[0];
    if (!touch) return;
    activeGesture = {
      source: "touch",
      id: touch.identifier ?? "t",
      x: touch.clientX,
      y: touch.clientY,
    };
  }

  function onStageTouchEnd(event) {
    if (!activeGesture || activeGesture.source !== "touch") return;
    const touch = event.changedTouches?.[0] || event.touches?.[0];
    const startX = activeGesture.x;
    const startY = activeGesture.y;
    activeGesture = null;
    if (!touch || Date.now() - lastPointerGestureAt < 80) return;
    handleSwipeDelta(touch.clientX - startX, touch.clientY - startY);
  }

  function onGestureCancel() {
    activeGesture = null;
  }

  function onWindowResize() {
    if (!isOpen()) return;
    if (items[currentIndex]?.pixel) {
      applyPixelScale();
    }
  }

  function onCloseClick() {
    close();
  }

  function onPrevClick() {
    prev();
  }

  function onNextClick() {
    next();
  }

  root.addEventListener("click", onRootClick);
  dialog.addEventListener("close", handleDialogClose);
  dialog.addEventListener("keydown", onDialogKeydown);
  dialog.addEventListener("click", onBackdropClick);
  closeBtn?.addEventListener("click", onCloseClick);
  prevBtn?.addEventListener("click", onPrevClick);
  nextBtn?.addEventListener("click", onNextClick);
  stageEl?.addEventListener("pointerdown", onStagePointerDown);
  stageEl?.addEventListener("pointerup", onStagePointerUp);
  stageEl?.addEventListener("pointercancel", onGestureCancel);
  stageEl?.addEventListener("touchstart", onStageTouchStart, { passive: true });
  stageEl?.addEventListener("touchend", onStageTouchEnd, { passive: true });
  stageEl?.addEventListener("touchcancel", onGestureCancel);
  if (typeof window !== "undefined") {
    window.addEventListener("resize", onWindowResize);
  }

  const controller = {
    open,
    close,
    next,
    prev,
    goTo,
    getState() {
      return {
        open: isOpen(),
        index: currentIndex,
        total: items.length,
        item: items[currentIndex] || null,
      };
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      clearPendingLoad();
      root.removeEventListener("click", onRootClick);
      dialog.removeEventListener("close", handleDialogClose);
      dialog.removeEventListener("keydown", onDialogKeydown);
      dialog.removeEventListener("click", onBackdropClick);
      closeBtn?.removeEventListener("click", onCloseClick);
      prevBtn?.removeEventListener("click", onPrevClick);
      nextBtn?.removeEventListener("click", onNextClick);
      stageEl?.removeEventListener("pointerdown", onStagePointerDown);
      stageEl?.removeEventListener("pointerup", onStagePointerUp);
      stageEl?.removeEventListener("pointercancel", onGestureCancel);
      stageEl?.removeEventListener("touchstart", onStageTouchStart);
      stageEl?.removeEventListener("touchend", onStageTouchEnd);
      stageEl?.removeEventListener("touchcancel", onGestureCancel);
      if (typeof window !== "undefined") {
        window.removeEventListener("resize", onWindowResize);
      }
      controllers.delete(dialog);
    },
  };

  controllers.set(dialog, controller);
  return controller;
}
