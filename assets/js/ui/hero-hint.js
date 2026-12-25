/**
 * hero-hint.js — Press-any-key / tap hint jump from the title screen to `#games`.
 *
 * Implements `TR-C2` (`WS-C-home.md`):
 * - Clicking `[data-hero-hint-btn]` scrolls to `#games` (respecting reduced motion)
 *   and moves focus gently to `#games`.
 * - Pressing a key while the hero is visible, `[data-boot-overlay]` is absent,
 *   no `<dialog open>` is open, `document.activeElement === document.body`, and
 *   the key is not a modifier, `Tab`, `Escape`, `Arrow*`, `o`/`O`, or `?`,
 *   scrolls to `#games` and moves focus to `#games`.
 */

const EXCLUDED_KEYS = new Set([
  "Shift",
  "Control",
  "Alt",
  "Meta",
  "CapsLock",
  "NumLock",
  "ScrollLock",
  "Tab",
  "Escape",
  "Esc",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "o",
  "O",
  "?",
  "PageUp",
  "PageDown",
  "Home",
  "End",
  "ContextMenu",
  "Unidentified",
]);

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
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    );
  }
  return false;
}

function isExcludedKey(event) {
  if (!event || event.defaultPrevented || event.repeat) return true;
  if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey)
    return true;

  const key = event.key;
  if (!key) return true;
  if (EXCLUDED_KEYS.has(key)) return true;
  if (key.startsWith("Arrow")) return true;
  if (/^F\d{1,2}$/.test(key)) return true;

  return false;
}

function isHeroVisible(hero) {
  if (!hero || hero.hidden) return false;

  if (typeof window.getComputedStyle === "function") {
    try {
      const style = window.getComputedStyle(hero);
      if (style.display === "none" || style.visibility === "hidden") {
        return false;
      }
    } catch {
      // Ignore partial getComputedStyle mocks.
    }
  }

  if (typeof hero.getBoundingClientRect === "function") {
    const rect = hero.getBoundingClientRect();
    if (rect.width > 0 || rect.height > 0) {
      const vh =
        window.innerHeight || document.documentElement?.clientHeight || 800;
      return rect.bottom > 80 && rect.top < vh;
    }
  }

  return (window.scrollY || 0) < 200;
}

async function playOptionalSfx(cue) {
  try {
    const mod = await import("../core/sfx.js");
    mod?.play?.(cue);
  } catch {
    // sfx.js is optional; ignore if unavailable.
  }
}

function jumpToGames(target) {
  if (!target) return;
  const behavior = isReducedMotion() ? "auto" : "smooth";

  if (typeof target.scrollIntoView === "function") {
    target.scrollIntoView({ behavior, block: "start" });
  } else if (typeof target.getBoundingClientRect === "function") {
    const top = target.getBoundingClientRect().top + (window.scrollY || 0);
    window.scrollTo?.({ top, behavior });
  }

  if (!target.hasAttribute("tabindex")) {
    target.setAttribute("tabindex", "-1");
  }
  target.focus?.({ preventScroll: true });
}

export function initHeroHint({ root } = {}) {
  if (typeof document === "undefined" || typeof window === "undefined") {
    return () => {};
  }

  const scope = root || document;
  const hero =
    scope.getElementById?.("title-screen") || scope.querySelector?.(".tr-hero");
  if (!hero) {
    return () => {};
  }

  const hintBtn = hero.querySelector("[data-hero-hint-btn]");

  const resolveGamesTarget = () =>
    document.getElementById("games") || scope.querySelector?.("#games") || null;

  const onHintClick = () => {
    const target = resolveGamesTarget();
    if (!target) return;
    jumpToGames(target);
  };

  const onKeyDown = (event) => {
    if (isExcludedKey(event)) return;
    if (document.activeElement !== document.body) return;
    if (document.querySelector("[data-boot-overlay]")) return;
    if (document.querySelector("dialog[open]")) return;
    if (!isHeroVisible(hero)) return;

    const target = resolveGamesTarget();
    if (!target) return;

    if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
    }

    void playOptionalSfx("select");
    jumpToGames(target);
  };

  hintBtn?.addEventListener("click", onHintClick);
  document.addEventListener("keydown", onKeyDown);

  return () => {
    hintBtn?.removeEventListener("click", onHintClick);
    document.removeEventListener("keydown", onKeyDown);
  };
}
