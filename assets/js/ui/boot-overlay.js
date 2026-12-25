/**
 * boot-overlay.js — First-visit-per-session Tamal Station boot overlay (TR-C1).
 *
 * Dynamically injects `.tr-boot` after `window` `load` + `requestAnimationFrame`
 * so static HTML and LCP stay untouched. Zero automatic boot audio (D-26).
 */

const BOOT_SEEN_KEY = "tr.boot.seen";
const BEAT_EXIT_DELAY_MS = 2100;
const EXIT_DURATION_MS = 350;
const HARD_CLEANUP_MS = 2550;

const DEFAULT_STRINGS = {
  aria: "Studio boot screen",
  typed: "TAMAL ROSITA",
  hint: "Press any key to skip",
  skip: "Skip boot",
};

const DEFAULT_MASCOT_SRC = "/assets/img/brand/mascot-tamal-256.webp";
const DEFAULT_WORDMARK_SRC = "/assets/img/brand/logo-wordmark.webp";

function readAttr(el, attrName, fallback) {
  const value = el?.getAttribute?.(attrName);
  if (typeof value === "string" && value.trim().length > 0) {
    return value.trim();
  }
  return fallback;
}

function getRootDatasetValue(rootEl, key) {
  if (!rootEl) return undefined;
  if (rootEl.dataset && rootEl.dataset[key] !== undefined) {
    return rootEl.dataset[key];
  }
  const attr = `data-${key.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}`;
  return rootEl.getAttribute?.(attr) ?? undefined;
}

function isEnvironmentGuarded(doc, win) {
  const rootEl = doc?.documentElement;
  if (!rootEl) return true;

  const fx = getRootDatasetValue(rootEl, "fx");
  if (String(fx) === "0") return true;

  const motion = getRootDatasetValue(rootEl, "motion");
  if (motion === "reduced") return true;

  if (typeof win?.matchMedia === "function") {
    try {
      if (win.matchMedia("(prefers-reduced-motion: reduce)")?.matches) {
        return true;
      }
    } catch {
      // Ignore partial matchMedia mocks.
    }
  }

  return false;
}

function isBootForced(win) {
  try {
    const search = win?.location?.search || "";
    return new URLSearchParams(search).get("boot") === "1";
  } catch {
    return false;
  }
}

function readBootSeen(win) {
  try {
    return win?.sessionStorage?.getItem(BOOT_SEEN_KEY) === "1";
  } catch {
    return false;
  }
}

function writeBootSeen(win) {
  try {
    win?.sessionStorage?.setItem(BOOT_SEEN_KEY, "1");
  } catch {
    // Storage may be blocked (private mode / security policy); degrade silently.
  }
}

function addClass(el, token) {
  if (!el) return;
  if (el.classList && typeof el.classList.add === "function") {
    el.classList.add(token);
    return;
  }
  const current = String(el.className || "")
    .split(/\s+/)
    .filter(Boolean);
  if (!current.includes(token)) {
    current.push(token);
    el.className = current.join(" ");
  }
}

function removeNode(node) {
  if (!node) return;
  if (typeof node.remove === "function") {
    node.remove();
  } else if (
    node.parentNode &&
    typeof node.parentNode.removeChild === "function"
  ) {
    node.parentNode.removeChild(node);
  }
}

function prependToBody(body, node) {
  if (!body || !node) return;
  if (typeof body.prepend === "function") {
    body.prepend(node);
  } else if (typeof body.insertBefore === "function") {
    body.insertBefore(node, body.firstChild || null);
  } else {
    body.appendChild(node);
  }
}

function buildOverlayDom(doc, host) {
  const ariaLabel = readAttr(host, "data-boot-aria", DEFAULT_STRINGS.aria);
  const typedText = readAttr(host, "data-boot-typed", DEFAULT_STRINGS.typed);
  const hintText = readAttr(host, "data-boot-hint", DEFAULT_STRINGS.hint);
  const skipText = readAttr(host, "data-boot-skip", DEFAULT_STRINGS.skip);
  const mascotSrc = readAttr(host, "data-boot-mascot-src", DEFAULT_MASCOT_SRC);
  const wordmarkSrc = readAttr(
    host,
    "data-boot-wordmark-src",
    DEFAULT_WORDMARK_SRC,
  );

  const overlay = doc.createElement("div");
  overlay.className = "tr-boot";
  overlay.setAttribute("role", "region");
  overlay.setAttribute("aria-label", ariaLabel);
  overlay.setAttribute("data-boot-overlay", "");

  const crtLine = doc.createElement("div");
  crtLine.className = "tr-boot__crt-line";
  crtLine.setAttribute("aria-hidden", "true");

  const noise = doc.createElement("div");
  noise.className = "tr-boot__noise";
  noise.setAttribute("aria-hidden", "true");

  const stage = doc.createElement("div");
  stage.className = "tr-boot__stage";

  const mascot = doc.createElement("img");
  mascot.className = "tr-boot__mascot";
  mascot.setAttribute("src", mascotSrc);
  mascot.setAttribute("width", "256");
  mascot.setAttribute("height", "143");
  mascot.setAttribute("alt", "");
  mascot.setAttribute("aria-hidden", "true");
  mascot.setAttribute("decoding", "async");

  const wordmark = doc.createElement("img");
  wordmark.className = "tr-boot__wordmark";
  wordmark.setAttribute("src", wordmarkSrc);
  wordmark.setAttribute("width", "196");
  wordmark.setAttribute("height", "98");
  wordmark.setAttribute("alt", "");
  wordmark.setAttribute("aria-hidden", "true");
  wordmark.setAttribute("decoding", "async");

  const typed = doc.createElement("p");
  typed.className = "tr-boot__typed";
  typed.setAttribute("aria-hidden", "true");
  typed.textContent = typedText;

  stage.appendChild(mascot);
  stage.appendChild(wordmark);
  stage.appendChild(typed);

  const footer = doc.createElement("div");
  footer.className = "tr-boot__footer";

  const hint = doc.createElement("span");
  hint.className = "tr-boot__hint";
  hint.setAttribute("aria-hidden", "true");
  hint.textContent = hintText;

  const skipBtn = doc.createElement("button");
  skipBtn.setAttribute("type", "button");
  skipBtn.className = "tr-btn tr-btn--secondary tr-boot__skip";
  skipBtn.setAttribute("data-boot-skip", "");
  skipBtn.setAttribute("data-sfx", "select");
  skipBtn.textContent = skipText;

  footer.appendChild(hint);
  footer.appendChild(skipBtn);

  overlay.appendChild(crtLine);
  overlay.appendChild(noise);
  overlay.appendChild(stage);
  overlay.appendChild(footer);

  return { overlay, skipBtn };
}

export function initBootOverlay(options = {}) {
  const doc =
    options.document || (typeof document !== "undefined" ? document : null);
  const win = options.window || (typeof window !== "undefined" ? window : null);

  if (!doc || !win) {
    return null;
  }

  if (isEnvironmentGuarded(doc, win)) {
    return null;
  }

  const scope = options.root || doc;
  const host =
    scope?.querySelector?.("[data-boot-host]") ||
    doc.querySelector?.("[data-boot-host]");
  if (!host) {
    return null;
  }

  const forceBoot = isBootForced(win);
  if (readBootSeen(win) && !forceBoot) {
    return null;
  }

  if (doc.querySelector?.("[data-boot-overlay]")) {
    return null;
  }

  let destroyed = false;
  let finalized = false;
  let exiting = false;

  let loadHandler = null;
  let rafId = null;
  let rafUsesTimeout = false;
  let exitTimerId = null;
  let finishTimerId = null;
  let safetyTimerId = null;

  let overlay = null;
  let skipBtn = null;
  let boundKeyDown = null;
  let boundPointerDown = null;
  let boundSkipClick = null;
  let boundTransitionEnd = null;
  let boundSettings = null;

  const clearScheduledFrame = () => {
    if (rafId === null) return;
    if (rafUsesTimeout) {
      win.clearTimeout?.(rafId);
    } else if (typeof win.cancelAnimationFrame === "function") {
      win.cancelAnimationFrame(rafId);
    }
    rafId = null;
    rafUsesTimeout = false;
  };

  const clearRuntimeTimers = () => {
    if (exitTimerId !== null) {
      win.clearTimeout?.(exitTimerId);
      exitTimerId = null;
    }
    if (finishTimerId !== null) {
      win.clearTimeout?.(finishTimerId);
      finishTimerId = null;
    }
    if (safetyTimerId !== null) {
      win.clearTimeout?.(safetyTimerId);
      safetyTimerId = null;
    }
  };

  const detachRuntimeListeners = () => {
    if (loadHandler) {
      win.removeEventListener?.("load", loadHandler);
      loadHandler = null;
    }
    if (boundKeyDown) {
      doc.removeEventListener?.("keydown", boundKeyDown);
      boundKeyDown = null;
    }
    if (boundPointerDown && overlay) {
      overlay.removeEventListener?.("pointerdown", boundPointerDown);
      boundPointerDown = null;
    }
    if (boundSkipClick && skipBtn) {
      skipBtn.removeEventListener?.("click", boundSkipClick);
      boundSkipClick = null;
    }
    if (boundTransitionEnd && overlay) {
      overlay.removeEventListener?.("transitionend", boundTransitionEnd);
      boundTransitionEnd = null;
    }
    if (boundSettings) {
      doc.removeEventListener?.("tr:settings", boundSettings);
      boundSettings = null;
    }
  };

  const finalize = ({ skipped = false, emitEvent = true } = {}) => {
    if (finalized) return;
    finalized = true;

    clearScheduledFrame();
    clearRuntimeTimers();
    detachRuntimeListeners();

    if (emitEvent) {
      writeBootSeen(win);
    }

    const activeEl = doc.activeElement;
    const skipHadFocus = Boolean(
      skipBtn &&
      activeEl &&
      (activeEl === skipBtn || skipBtn.contains?.(activeEl)),
    );

    if (overlay) {
      removeNode(overlay);
      overlay = null;
      skipBtn = null;
    }

    if (skipHadFocus) {
      const mainEl =
        doc.getElementById?.("main") || doc.querySelector?.("#main");
      if (mainEl && typeof mainEl.focus === "function") {
        try {
          mainEl.focus({ preventScroll: true });
        } catch {
          mainEl.focus();
        }
      }
    }

    if (
      emitEvent &&
      typeof doc.dispatchEvent === "function" &&
      typeof CustomEvent === "function"
    ) {
      doc.dispatchEvent(
        new CustomEvent("tr:bootdone", {
          detail: { skipped: Boolean(skipped) },
        }),
      );
    }
  };

  const dismiss = () => {
    if (destroyed || finalized) return;
    finalize({ skipped: true, emitEvent: true });
  };

  const startNaturalExit = () => {
    if (destroyed || finalized || exiting || !overlay) return;
    exiting = true;
    writeBootSeen(win);
    addClass(overlay, "is-exiting");
    finishTimerId = win.setTimeout(() => {
      finalize({ skipped: false, emitEvent: true });
    }, EXIT_DURATION_MS);
  };

  const mount = () => {
    if (destroyed || finalized) return;
    if (!doc.body || isEnvironmentGuarded(doc, win)) return;
    if (!forceBoot && readBootSeen(win)) return;
    if (doc.querySelector?.("[data-boot-overlay]")) return;

    const built = buildOverlayDom(doc, host);
    overlay = built.overlay;
    skipBtn = built.skipBtn;

    prependToBody(doc.body, overlay);

    boundKeyDown = (event) => {
      if (!event || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key === " " || event.key === "Enter") {
        event.preventDefault?.();
      }
      dismiss();
    };

    boundPointerDown = (event) => {
      const target = event?.target;
      if (
        target &&
        skipBtn &&
        (target === skipBtn || target.closest?.("[data-boot-skip]") === skipBtn)
      ) {
        return;
      }
      event?.preventDefault?.();
      dismiss();
    };

    boundSkipClick = () => {
      dismiss();
    };

    boundTransitionEnd = (event) => {
      if (!exiting) return;
      if (event?.target && event.target !== overlay) return;
      if (event?.propertyName && event.propertyName !== "transform") return;
      finalize({ skipped: false, emitEvent: true });
    };

    boundSettings = (event) => {
      const detail = event?.detail;
      if (!detail) return;
      if (detail.motion === "reduced" || Number(detail.fx) === 0) {
        dismiss();
      }
    };

    doc.addEventListener?.("keydown", boundKeyDown);
    overlay.addEventListener?.("pointerdown", boundPointerDown);
    skipBtn.addEventListener?.("click", boundSkipClick);
    overlay.addEventListener?.("transitionend", boundTransitionEnd);
    doc.addEventListener?.("tr:settings", boundSettings);

    exitTimerId = win.setTimeout(startNaturalExit, BEAT_EXIT_DELAY_MS);
    safetyTimerId = win.setTimeout(() => {
      finalize({ skipped: false, emitEvent: true });
    }, HARD_CLEANUP_MS);
  };

  const scheduleAfterPaint = () => {
    if (destroyed) return;
    if (typeof win.requestAnimationFrame === "function") {
      rafUsesTimeout = false;
      rafId = win.requestAnimationFrame(() => {
        rafId = null;
        mount();
      });
    } else {
      rafUsesTimeout = true;
      rafId = win.setTimeout(() => {
        rafId = null;
        mount();
      }, 0);
    }
  };

  if (doc.readyState === "complete") {
    scheduleAfterPaint();
  } else if (typeof win.addEventListener === "function") {
    loadHandler = () => {
      loadHandler = null;
      scheduleAfterPaint();
    };
    win.addEventListener("load", loadHandler, { once: true });
  } else {
    scheduleAfterPaint();
  }

  return {
    dismiss,
    destroy() {
      if (destroyed) return;
      destroyed = true;
      finalize({ skipped: false, emitEvent: false });
    },
  };
}
