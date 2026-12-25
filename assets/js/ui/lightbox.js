/**
 * lightbox.js — Normalized fixed-size inline storefront gallery + fullscreen <dialog> viewer.
 *
 * Features:
 * - Drives `[data-game-gallery]` inline stage switcher (fixed 16:10 frame, zero button shift,
 *   non-circular Prev/Next, animated GIF badge, keyboard & touch swipe support).
 * - Opens `[data-lightbox]` fullscreen modal via `[data-gallery-open]` or standalone
 *   `[data-lightbox-trigger]` with fixed stage dimensions and non-circular start/end boundaries.
 * - Integer-scale pixel-art rendering for `pixel === true` screenshots & animated GIFs.
 */

import { play } from "../core/sfx.js";

const controllers = new WeakMap();
const SWIPE_MIN_X = 36;
const SWIPE_RATIO = 1.4;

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

function clampIndex(index, length) {
  if (length <= 0) return 0;
  return Math.max(0, Math.min(length - 1, index));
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

  const rawAnim =
    trigger.dataset?.animated ?? trigger.getAttribute?.("data-animated");
  const animated = rawAnim === "true" || /\.gif(?:$|\?)/i.test(src);

  return {
    trigger,
    index,
    src,
    alt,
    pixel,
    animated,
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

  // Inline Storefront Gallery elements (if present on Game Page)
  const inlineGallery = root.querySelector?.("[data-game-gallery]") || null;
  const inlineImg = inlineGallery?.querySelector("[data-gallery-img]") || null;
  const inlineOpenLink =
    inlineGallery?.querySelector("[data-gallery-main]") || null;
  const inlinePrevBtn =
    inlineGallery?.querySelector("[data-gallery-prev]") || null;
  const inlineNextBtn =
    inlineGallery?.querySelector("[data-gallery-next]") || null;
  const inlineExpandBtn =
    inlineGallery?.querySelector("[data-gallery-expand]") || null;
  const inlineCounterEl =
    inlineGallery?.querySelector("[data-gallery-counter]") || null;
  const inlineGifBadge =
    inlineGallery?.querySelector("[data-gallery-gif-badge]") || null;
  const inlineViewport =
    inlineGallery?.querySelector("[data-gallery-viewport]") || null;

  const items = triggers.map((trigger, i) => readTriggerItem(trigger, i));
  const defaultTitle = titleEl?.textContent?.trim() || "Screenshots";
  const counterPattern =
    counterEl?.dataset?.counterPattern ||
    counterEl?.getAttribute?.("data-counter-pattern") ||
    "";

  let inlineIndex = 0;
  let currentIndex = 0;
  let lastFocusedEl = null;
  let renderToken = 0;
  let activeLoadCleanup = null;
  let destroyed = false;
  let activeGesture = null;
  let inlineGesture = null;
  let lastPointerGestureAt = 0;

  function renderInline(index, { silent = true } = {}) {
    if (!inlineGallery || items.length === 0) return;
    const clamped = clampIndex(index, items.length);
    if (clamped === inlineIndex && !silent) return;
    inlineIndex = clamped;
    const item = items[inlineIndex];
    if (!item) return;

    if (!silent) {
      play("move");
    }

    if (inlineImg) {
      inlineImg.src = item.src;
      inlineImg.alt = item.alt || "";
      inlineImg.classList.toggle("tr-pixel", Boolean(item.pixel));
    }
    if (inlineOpenLink) {
      inlineOpenLink.setAttribute("href", item.src);
    }
    if (inlineCounterEl) {
      inlineCounterEl.textContent = `${inlineIndex + 1} / ${items.length}`;
    }
    if (inlineGifBadge) {
      inlineGifBadge.hidden = !item.animated;
    }
    if (inlinePrevBtn) {
      inlinePrevBtn.disabled = inlineIndex <= 0;
    }
    if (inlineNextBtn) {
      inlineNextBtn.disabled = inlineIndex >= items.length - 1;
    }

    items.forEach((it, idx) => {
      const active = idx === inlineIndex;
      it.trigger.classList?.toggle("is-active", active);
      if (active) {
        it.trigger.setAttribute?.("aria-current", "true");
      } else {
        it.trigger.removeAttribute?.("aria-current");
      }
    });
  }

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

    // Non-circular boundaries: disable Prev at index 0 and Next at last index
    if (prevBtn) prevBtn.disabled = currentIndex <= 0;
    if (nextBtn) nextBtn.disabled = currentIndex >= items.length - 1;

    // Keep inline storefront stage synced with lightbox selection
    if (inlineGallery && inlineIndex !== currentIndex) {
      renderInline(currentIndex, { silent: true });
    }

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
    const clamped = clampIndex(index, items.length);
    if (clamped === currentIndex) return;
    currentIndex = clamped;
    if (!silent) {
      play("move");
    }
    renderCurrent();
  }

  function next() {
    if (currentIndex >= items.length - 1) return;
    goTo(currentIndex + 1);
  }

  function prev() {
    if (currentIndex <= 0) return;
    goTo(currentIndex - 1);
  }

  function open(index = 0, triggerEl = null) {
    if (destroyed || items.length === 0) return;
    const clamped = clampIndex(index, items.length);
    currentIndex = clamped;
    lastFocusedEl =
      triggerEl || items[clamped]?.trigger || document.activeElement || null;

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
    // 1. Expand / Main Stage click -> open fullscreen lightbox at current inline slide
    const openBtn = event.target?.closest?.("[data-gallery-open]");
    if (openBtn && inlineGallery?.contains(openBtn)) {
      event.preventDefault();
      open(inlineIndex, openBtn);
      return;
    }

    // 2. Thumbnail or standalone lightbox trigger click
    const trigger = event.target?.closest?.("[data-lightbox-trigger]");
    if (!trigger) return;

    const index = items.findIndex((item) => item.trigger === trigger);
    if (index === -1) return;

    event.preventDefault();
    if (trigger.hasAttribute("data-gallery-thumb") && inlineGallery) {
      renderInline(index, { silent: false });
    } else {
      open(index, trigger);
    }
  }

  function onInlinePrevClick() {
    if (inlineIndex > 0) renderInline(inlineIndex - 1, { silent: false });
  }

  function onInlineNextClick() {
    if (inlineIndex < items.length - 1) {
      renderInline(inlineIndex + 1, { silent: false });
    }
  }

  function onInlineKeydown(event) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      onInlinePrevClick();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      onInlineNextClick();
    }
  }

  function onInlineTouchStart(event) {
    const touch = event.changedTouches?.[0] || event.touches?.[0];
    if (!touch) return;
    inlineGesture = { x: touch.clientX, y: touch.clientY };
  }

  function onInlineTouchEnd(event) {
    if (!inlineGesture) return;
    const touch = event.changedTouches?.[0] || event.touches?.[0];
    const start = inlineGesture;
    inlineGesture = null;
    if (!touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (
      Math.abs(dx) >= SWIPE_MIN_X &&
      Math.abs(dx) > Math.abs(dy) * SWIPE_RATIO
    ) {
      if (dx < 0) onInlineNextClick();
      else onInlinePrevClick();
    }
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

  // Initialize inline gallery state immediately
  if (inlineGallery) {
    renderInline(0, { silent: true });
    inlinePrevBtn?.addEventListener("click", onInlinePrevClick);
    inlineNextBtn?.addEventListener("click", onInlineNextClick);
    inlineGallery.addEventListener("keydown", onInlineKeydown);
    inlineViewport?.addEventListener("touchstart", onInlineTouchStart, {
      passive: true,
    });
    inlineViewport?.addEventListener("touchend", onInlineTouchEnd, {
      passive: true,
    });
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
        inlineIndex,
        total: items.length,
        item: items[currentIndex] || null,
      };
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      clearPendingLoad();
      if (inlineGallery) {
        inlinePrevBtn?.removeEventListener("click", onInlinePrevClick);
        inlineNextBtn?.removeEventListener("click", onInlineNextClick);
        inlineGallery.removeEventListener("keydown", onInlineKeydown);
        inlineViewport?.removeEventListener("touchstart", onInlineTouchStart);
        inlineViewport?.removeEventListener("touchend", onInlineTouchEnd);
      }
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
