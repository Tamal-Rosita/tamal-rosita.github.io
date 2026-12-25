/**
 * console-boot.js — Lazy boot video playback + accessible range scrubber
 * and click-to-load YouTube Shorts facades for `/console/` & `/es/console/`.
 */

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

function hasSaveData() {
  if (typeof navigator === "undefined") return false;
  const conn =
    navigator.connection ||
    navigator.mozConnection ||
    navigator.webkitConnection;
  return Boolean(conn?.saveData);
}

function initShortsFacades(root) {
  const facades = root.querySelectorAll("[data-short-facade]");
  const cleanups = [];

  for (const stage of facades) {
    const thumb = stage.querySelector(".tr-short-card__thumb");
    if (thumb) {
      const hideThumb = () => {
        thumb.hidden = true;
      };
      if (thumb.complete && thumb.naturalWidth === 0) hideThumb();
      else thumb.addEventListener("error", hideThumb, { once: true });
    }

    const playBtn = stage.querySelector("[data-short-play]");
    const id = stage.dataset.shortId;
    const title = stage.dataset.shortTitle || "Tamal Station Short";
    if (!playBtn || !id) continue;

    const onClick = () => {
      const iframe = document.createElement("iframe");
      iframe.className = "tr-short-card__iframe";
      iframe.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0`;
      iframe.title = title;
      iframe.loading = "lazy";
      iframe.setAttribute(
        "allow",
        "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture",
      );
      iframe.setAttribute("allowfullscreen", "");

      stage.replaceChildren(iframe);
      iframe.focus?.();
    };

    playBtn.addEventListener("click", onClick);
    cleanups.push(() => playBtn.removeEventListener("click", onClick));
  }

  return () => {
    for (const fn of cleanups) fn();
  };
}

export function initConsoleBoot({
  root = typeof document !== "undefined" ? document : null,
} = {}) {
  if (
    typeof document === "undefined" ||
    typeof window === "undefined" ||
    !root
  ) {
    return () => {};
  }

  const video = root.querySelector("[data-console-video]");
  if (!video) {
    return () => {};
  }

  const cleanupShorts = initShortsFacades(root);

  const playBtn = root.querySelector("[data-console-play]");
  const playBtnText = playBtn?.querySelector("[data-console-play-text]");
  const scrub = root.querySelector("[data-console-scrub]");
  const pctEl = root.querySelector("[data-console-pct]");

  const labelPlay = playBtn?.dataset?.labelPlay || "Play boot video";
  const labelPause = playBtn?.dataset?.labelPause || "Pause boot video";

  let userControlled = false;
  let scrubbing = false;
  let observer = null;

  function syncPlayState() {
    const playing = !video.paused && !video.ended;
    if (playBtn) {
      playBtn.setAttribute("aria-pressed", playing ? "true" : "false");
      if (playBtnText) {
        playBtnText.textContent = playing ? labelPause : labelPlay;
      }
    }
  }

  function syncScrubber() {
    if (scrubbing) return;
    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    const pct =
      duration > 0 ? Math.round((video.currentTime / duration) * 100) : 0;
    if (scrub) {
      scrub.value = String(pct);
      scrub.setAttribute("aria-valuetext", `${pct}%`);
    }
    if (pctEl) {
      pctEl.textContent = `${pct}%`;
    }
  }

  function safePlay() {
    try {
      const promise = video.play();
      if (promise && typeof promise.catch === "function") {
        promise.catch(() => {});
      }
    } catch {
      // Ignore autoplay restrictions cleanly.
    }
  }

  const onPlayBtnClick = () => {
    userControlled = true;
    if (video.paused || video.ended) {
      safePlay();
    } else {
      video.pause();
    }
  };
  playBtn?.addEventListener("click", onPlayBtnClick);

  const onScrubStart = () => {
    scrubbing = true;
    userControlled = true;
  };
  const onScrubInput = () => {
    if (!scrub) return;
    const pct = Math.max(0, Math.min(100, Number(scrub.value) || 0));
    scrub.setAttribute("aria-valuetext", `${pct}%`);
    if (pctEl) pctEl.textContent = `${pct}%`;
    if (Number.isFinite(video.duration) && video.duration > 0) {
      video.currentTime = (pct / 100) * video.duration;
    }
  };
  const onScrubEnd = () => {
    scrubbing = false;
  };

  scrub?.addEventListener("pointerdown", onScrubStart);
  scrub?.addEventListener("input", onScrubInput);
  scrub?.addEventListener("change", onScrubEnd);
  scrub?.addEventListener("pointerup", onScrubEnd);

  video.addEventListener("play", syncPlayState);
  video.addEventListener("pause", syncPlayState);
  video.addEventListener("timeupdate", syncScrubber);
  video.addEventListener("loadedmetadata", syncScrubber);

  if (
    typeof window.IntersectionObserver === "function" &&
    !isReducedMotion() &&
    !hasSaveData()
  ) {
    observer = new window.IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.target !== video) continue;
          if (userControlled || isReducedMotion() || document.hidden) continue;
          if (entry.isIntersecting && entry.intersectionRatio >= 0.35) {
            safePlay();
          } else {
            video.pause();
          }
        }
      },
      { threshold: [0, 0.35, 0.75] },
    );
    observer.observe(video);
  }

  const onVisibilityChange = () => {
    if (document.hidden && !video.paused) {
      video.pause();
    }
  };
  document.addEventListener("visibilitychange", onVisibilityChange);

  const onSettingsChange = (event) => {
    if (event?.detail?.motion === "reduced" && !video.paused) {
      video.pause();
    }
  };
  document.addEventListener("tr:settings", onSettingsChange);

  syncPlayState();
  syncScrubber();

  return () => {
    cleanupShorts();
    observer?.disconnect();
    playBtn?.removeEventListener("click", onPlayBtnClick);
    scrub?.removeEventListener("pointerdown", onScrubStart);
    scrub?.removeEventListener("input", onScrubInput);
    scrub?.removeEventListener("change", onScrubEnd);
    scrub?.removeEventListener("pointerup", onScrubEnd);
    video.removeEventListener("play", syncPlayState);
    video.removeEventListener("pause", syncPlayState);
    video.removeEventListener("timeupdate", syncScrubber);
    video.removeEventListener("loadedmetadata", syncScrubber);
    document.removeEventListener("visibilitychange", onVisibilityChange);
    document.removeEventListener("tr:settings", onSettingsChange);
  };
}
