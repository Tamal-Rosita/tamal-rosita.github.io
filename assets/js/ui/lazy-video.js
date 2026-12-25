/**
 * lazy-video.js — Progressive viewport-gated video hydration for `[data-lazy-video]`.
 *
 * Honors `data-motion="reduced"`, OS `prefers-reduced-motion`, `Save-Data`,
 * page visibility, and `[data-video-toggle]` play/pause controls.
 */

function isMotionReduced() {
  if (typeof document === "undefined" || typeof window === "undefined")
    return true;
  if (document.documentElement?.dataset?.motion === "reduced") return true;
  return Boolean(
    window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches,
  );
}

function isSaveData() {
  if (typeof navigator === "undefined") return false;
  const conn =
    navigator.connection ||
    navigator.mozConnection ||
    navigator.webkitConnection;
  return Boolean(conn?.saveData);
}

export function initLazyVideos() {
  if (typeof document === "undefined" || typeof window === "undefined") {
    return null;
  }

  const videos = Array.from(document.querySelectorAll("[data-lazy-video]"));
  if (videos.length === 0) {
    return null;
  }

  const cleanups = [];
  const skipAutoOnInit = isMotionReduced() || isSaveData();

  for (const video of videos) {
    const frame =
      video.closest("[data-lazy-video-frame]") ||
      video.closest(".tr-crt-frame") ||
      video.parentElement;
    const section =
      video.closest(".tr-station, .tr-section") || frame?.parentElement;
    const toggleBtn =
      section?.querySelector("[data-video-toggle]") ||
      frame?.parentElement?.querySelector("[data-video-toggle]");

    let hydrated = false;
    let userPaused = false;
    let inView = false;
    let observing = false;

    const updateToggle = (paused) => {
      if (!toggleBtn) return;
      toggleBtn.setAttribute("aria-pressed", paused ? "true" : "false");
      const nextLabel = paused
        ? toggleBtn.dataset.labelPlay || "Play clip"
        : toggleBtn.dataset.labelPause || "Pause clip";
      const labelEl = toggleBtn.querySelector("[data-video-toggle-label]");
      if (labelEl) {
        labelEl.textContent = nextLabel;
      } else {
        toggleBtn.textContent = nextLabel;
      }
    };

    const hydrate = () => {
      if (hydrated) return;
      const sources = video.querySelectorAll("source[data-src]");
      for (const srcEl of sources) {
        if (srcEl.dataset.src && !srcEl.getAttribute("src")) {
          srcEl.setAttribute("src", srcEl.dataset.src);
        }
      }
      if (typeof video.load === "function") {
        video.load();
      }
      hydrated = true;
      frame?.classList.add("has-video-ready");
      video.classList.add("has-video-ready");
    };

    const tryPlay = ({ force = false } = {}) => {
      if (!hydrated || document.hidden) return;
      if (!force && (userPaused || isMotionReduced())) return;
      if (typeof video.play === "function") {
        const result = video.play();
        if (result && typeof result.catch === "function") {
          result.catch(() => {});
        }
      }
    };

    const startObserving = () => {
      if (observing) return;
      observing = true;
      if (typeof window.IntersectionObserver === "function") {
        const observer = new window.IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              if (entry.target !== video) continue;
              if (entry.isIntersecting) {
                inView = true;
                hydrate();
                tryPlay();
              } else {
                inView = false;
                if (hydrated && typeof video.pause === "function") {
                  video.pause();
                }
              }
            }
          },
          { rootMargin: "200px" },
        );
        observer.observe(video);
        cleanups.push(() => observer.disconnect());
      } else {
        inView = true;
        hydrate();
        tryPlay();
      }
    };

    if (skipAutoOnInit) {
      userPaused = true;
      updateToggle(true);
    } else {
      startObserving();
    }

    const onVisibilityChange = () => {
      if (document.hidden) {
        if (hydrated && typeof video.pause === "function") {
          video.pause();
        }
      } else if (inView) {
        tryPlay();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    cleanups.push(() =>
      document.removeEventListener("visibilitychange", onVisibilityChange),
    );

    const onSettingsChange = (event) => {
      if (event?.detail?.motion === "reduced") {
        if (hydrated && typeof video.pause === "function") {
          video.pause();
        }
        frame?.classList.remove("has-video-ready");
        video.classList.remove("has-video-ready");
        updateToggle(true);
      } else if (!isSaveData()) {
        if (!observing) {
          userPaused = false;
          updateToggle(false);
          startObserving();
        } else if (hydrated && !userPaused) {
          frame?.classList.add("has-video-ready");
          video.classList.add("has-video-ready");
          if (inView) {
            tryPlay();
          }
        }
      }
    };
    document.addEventListener("tr:settings", onSettingsChange);
    cleanups.push(() =>
      document.removeEventListener("tr:settings", onSettingsChange),
    );

    if (toggleBtn) {
      const onToggleClick = () => {
        if (!hydrated) {
          userPaused = false;
          hydrate();
          tryPlay({ force: true });
          updateToggle(false);
          return;
        }
        if (video.paused) {
          userPaused = false;
          tryPlay({ force: true });
          updateToggle(false);
        } else {
          userPaused = true;
          if (typeof video.pause === "function") {
            video.pause();
          }
          updateToggle(true);
        }
      };
      toggleBtn.addEventListener("click", onToggleClick);
      cleanups.push(() =>
        toggleBtn.removeEventListener("click", onToggleClick),
      );
    }
  }

  return {
    destroy() {
      for (const fn of cleanups) {
        fn();
      }
    },
  };
}
