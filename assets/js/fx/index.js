/**
 * index.js — Lazy-loaded Tier 2/3 WebGL2 FX orchestrator (TR-E1..E7).
 */

import * as THREE from "../../vendor/three/three.module.min.js";
import {
  createRenderer,
  createShaderMaterial,
  attachShaderErrorHandler,
} from "./util/renderer.js";
import {
  createLowResPipeline,
  readArtPixelSize,
} from "./util/lowres-target.js";
import { createPaletteBridge } from "./util/palette.js";
import { create as createHeroScene } from "./scenes/hero.js";
import { create as createCarousel3dScene } from "./scenes/carousel3d.js";
import { create as createBgDitherScene } from "./scenes/bg-dither.js";
import { create as createTransitionScene } from "./scenes/transition.js";
import { createGovernor } from "./governor.js";
import crtShader from "./shaders/crt.glsl.js";
import * as settingsStore from "../core/settings.js";
import { showToast } from "../ui/toast.js";

function getDebugConfig() {
  if (typeof window === "undefined")
    return { enabled: false, frozenTime: null };
  const params = new URLSearchParams(window.location.search || "");
  const debugParam = params.get("debug");
  const enabled = debugParam === "fx" || debugParam === "1";
  const tRaw = params.get("t");
  const tParsed = tRaw !== null && tRaw !== "" ? Number.parseFloat(tRaw) : NaN;
  return {
    enabled,
    frozenTime: Number.isFinite(tParsed) ? tParsed : null,
  };
}

function isUserOverridden(settings) {
  if (typeof window !== "undefined") {
    const params = new URLSearchParams(window.location.search || "");
    const fxParam = params.get("fx");
    if (fxParam !== null && fxParam !== "auto" && fxParam !== "") {
      return true;
    }
  }
  return settings?.raw?.fx !== "auto";
}

function computeSceneRegion(el, targetSize) {
  if (!el || typeof el.getBoundingClientRect !== "function") return null;
  const rect = el.getBoundingClientRect();
  const vw = Math.max(1, window.innerWidth || targetSize.width);
  const vh = Math.max(1, window.innerHeight || targetSize.height);

  if (
    rect.width <= 0 ||
    rect.height <= 0 ||
    rect.right <= 0 ||
    rect.bottom <= 0 ||
    rect.left >= vw ||
    rect.top >= vh
  ) {
    return null;
  }

  // Unclipped viewport rect in WebGL bottom-up target coords
  const vx = Math.round((rect.left / vw) * targetSize.width);
  const vy = Math.round(((vh - rect.bottom) / vh) * targetSize.height);
  const vwRt = Math.max(1, Math.round((rect.width / vw) * targetSize.width));
  const vhRt = Math.max(1, Math.round((rect.height / vh) * targetSize.height));

  // Clamped scissor intersection with [0, targetSize.width] x [0, targetSize.height]
  const sx = Math.max(0, vx);
  const sy = Math.max(0, vy);
  const sx2 = Math.min(targetSize.width, vx + vwRt);
  const sy2 = Math.min(targetSize.height, vy + vhRt);
  const sw = sx2 - sx;
  const sh = sy2 - sy;
  if (sw <= 0 || sh <= 0) return null;

  return { vx, vy, vw: vwRt, vh: vhRt, sx, sy, sw, sh };
}

export async function mount({
  root = document,
  tier = 2,
  settings = settingsStore.get(),
} = {}) {
  const doc =
    root?.ownerDocument || (typeof document !== "undefined" ? document : null);
  if (!doc?.body) {
    throw new Error("webgl2-unavailable");
  }

  // Remove any leftover canvas before mounting so shared canvas count is always 1.
  for (const stale of doc.querySelectorAll(".tr-fx-canvas, .tr-fx-debug")) {
    stale.remove();
  }

  const canvas = doc.createElement("canvas");
  canvas.className = "tr-fx-canvas";
  canvas.setAttribute("aria-hidden", "true");
  canvas.setAttribute("role", "presentation");
  canvas.setAttribute("tabindex", "-1");

  let renderer;
  try {
    renderer = createRenderer({ canvas, tier });
  } catch (err) {
    canvas.remove();
    throw err;
  }

  const heroContainer = doc.querySelector('[data-fx-canvas="hero"]');
  const carouselEl = doc.querySelector("[data-carousel]");
  const carouselStageEl = carouselEl
    ? doc.querySelector('[data-fx-canvas="carousel"]') || carouselEl
    : null;
  const bgContainer = doc.querySelector('[data-fx-canvas="bg"]');

  if (!heroContainer && !carouselEl && !bgContainer) {
    renderer.dispose?.();
    canvas.remove();
    return {
      destroy() {},
      setTier() {},
      setTheme() {},
      resize() {},
    };
  }

  const isBgMode = Boolean(!heroContainer && !carouselEl && bgContainer);
  if (isBgMode) {
    canvas.classList.add("tr-fx-canvas--bg");
  }

  // Append canvas only after WebGL2 context succeeds.
  doc.body.appendChild(canvas);

  const debugCfg = getDebugConfig();
  let currentSettings = settings || settingsStore.get();
  let destroyed = false;
  let rafId = null;
  let lastFrameMs = 0;
  let startTimeMs = typeof performance !== "undefined" ? performance.now() : 0;
  let heroVisible = Boolean(heroContainer);
  let carouselVisible = Boolean(carouselStageEl);
  let bgVisible = Boolean(bgContainer);
  let tabHidden = Boolean(doc.hidden);
  let hasDrawnFirstFrame = false;
  let hasDrawnCarouselFrame = false;
  let crtEnabledByGov = true;

  let observer = null;
  let paletteBridge = null;
  let heroScene = null;
  let carouselScene = null;
  let bgScene = null;
  let transitionScene = null;
  let crtMaterial = null;
  let governor = null;
  let debugEl = null;

  const anyVisible = () => heroVisible || carouselVisible || bgVisible;

  function getActiveSceneNames() {
    const names = [];
    if (heroScene) names.push("hero");
    if (carouselScene) names.push("carousel");
    if (bgScene) names.push("bg");
    return names;
  }

  function updateDebugOverlay(pausedReason = "") {
    if (!debugEl) return;
    const sz = pipeline.getSize();
    const ema = governor?.getEma?.() ?? null;
    const info = renderer.info;
    const sceneText =
      getActiveSceneNames().join("+") || (isBgMode ? "bg" : "hero");
    const stateLabel =
      pausedReason ||
      (currentSettings?.motion === "reduced"
        ? "static-reduced"
        : debugCfg.frozenTime !== null
          ? "frozen"
          : "running");
    debugEl.textContent = [
      `Tier: ${governor?.getConfig?.().tier ?? tier} (Gov L${governor?.getLevel?.() ?? 0})`,
      `EMA: ${ema === null ? "warmup" : `${ema.toFixed(1)} ms (${Math.round(1000 / Math.max(ema, 1))} fps)`}`,
      `Internal: ${sz.width}x${sz.height} @ ${sz.trPx}px`,
      `Calls: ${info.render.calls} | Geo: ${info.memory.geometries} | Tex: ${info.memory.textures}`,
      `Scene: ${sceneText} | State: ${stateLabel}`,
    ].join("\n");
  }

  function stopLoop(reason = "paused") {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    updateDebugOverlay(reason);
  }

  const pipeline = createLowResPipeline(renderer);

  let detachShaderErr = () => {};
  let onVisibilityChange = () => {};
  let onResize = () => {};
  let onScrollStatic = () => {};
  let onSelectStatic = () => {};
  let onSettings = () => {};
  let onContextLost = () => {};
  let onContextRestored = () => {};
  let onPageHide = () => {};
  let onPageShow = () => {};

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    stopLoop("destroyed");
    observer?.disconnect();
    doc.removeEventListener("visibilitychange", onVisibilityChange);
    doc.removeEventListener("tr:settings", onSettings);
    doc.removeEventListener("tr:select", onSelectStatic);
    window.removeEventListener("resize", onResize);
    window.removeEventListener("scroll", onScrollStatic);
    window.removeEventListener("pagehide", onPageHide);
    window.removeEventListener("pageshow", onPageShow);
    canvas.removeEventListener("webglcontextlost", onContextLost);
    canvas.removeEventListener("webglcontextrestored", onContextRestored);
    detachShaderErr();
    heroScene?.dispose?.();
    carouselScene?.dispose?.();
    bgScene?.dispose?.();
    transitionScene?.dispose?.();
    crtMaterial?.dispose?.();
    pipeline?.dispose?.();
    paletteBridge?.dispose?.();
    renderer?.dispose?.();
    canvas.remove();
    debugEl?.remove();
    doc.documentElement.removeAttribute("data-fx-ready");
    doc.documentElement.classList.remove(
      "is-hero-fx-ready",
      "is-carousel-fx-ready",
    );
    for (const el of doc.querySelectorAll("[data-fx-fallback]")) {
      el.removeAttribute("hidden");
    }
    if (typeof window !== "undefined" && window.TR?.fx) {
      delete window.TR.fx;
    }
  }

  function failToTier1(reason) {
    if (destroyed) return;
    destroy();
    doc.documentElement.dataset.fx = "1";
    for (const el of doc.querySelectorAll("[data-fx-fallback]")) {
      el.removeAttribute("hidden");
    }
    doc.dispatchEvent(new CustomEvent("tr:fxfail", { detail: { reason } }));
    if (reason === "perf") {
      showToast("Effects lowered for smoother play. Change in Options.");
    }
  }

  detachShaderErr = attachShaderErrorHandler(renderer, ({ reason }) => {
    failToTier1(reason);
  });

  function syncCanvasSize() {
    if (destroyed || !doc) return;
    const cssW = Math.max(
      1,
      window.innerWidth || doc.documentElement.clientWidth || 1280,
    );
    const cssH = Math.max(
      1,
      window.innerHeight || doc.documentElement.clientHeight || 720,
    );
    if (isBgMode) {
      // Sub-page dither backdrop locks to 1/4 CSS resolution (trPx = 4, scale = 1).
      const internal = pipeline.resize(cssW, cssH, 1, 4);
      renderer.setSize(internal.width, internal.height, false);
      bgScene?.resize?.(internal.width, internal.height);
      return;
    }
    const cfg = governor?.getConfig?.() || { scale: 1 };
    const trPx = readArtPixelSize(doc.documentElement);
    const internal = pipeline.resize(cssW, cssH, cfg.scale || 1, trPx);
    pipeline.setBloomEnabled(Boolean(cfg.bloom && !isBgMode));
    renderer.setSize(internal.width, internal.height, false);
    if (heroScene && heroContainer) {
      const rect = heroContainer.getBoundingClientRect?.();
      if (rect && rect.width > 0 && rect.height > 0) {
        heroScene.resize?.(
          Math.max(1, Math.round((rect.width / cssW) * internal.width)),
          Math.max(1, Math.round((rect.height / cssH) * internal.height)),
        );
      } else {
        heroScene.resize?.(internal.width, internal.height);
      }
    } else {
      heroScene?.resize?.(internal.width, internal.height);
    }
    transitionScene?.resize?.(internal.width, internal.height);
    if (carouselScene && carouselStageEl) {
      const rect = carouselStageEl.getBoundingClientRect?.();
      if (rect && rect.width > 0 && rect.height > 0) {
        carouselScene.resize?.(
          Math.max(1, Math.round((rect.width / cssW) * internal.width)),
          Math.max(1, Math.round((rect.height / cssH) * internal.height)),
        );
      } else {
        carouselScene.resize?.(internal.width, internal.height);
      }
    }
  }

  paletteBridge = createPaletteBridge((tokens) => {
    heroScene?.setTheme?.(tokens);
    carouselScene?.setTheme?.(tokens);
    bgScene?.setTheme?.(tokens);
    transitionScene?.setTheme?.(tokens);
    syncCanvasSize();
    if (currentSettings?.motion === "reduced" || tokens.forcedColors) {
      drawOnce();
    }
  }, doc.documentElement);

  const crtUniforms = {
    uMap: { value: pipeline.getRenderTarget().texture },
    uBloomMap: { value: pipeline.getRenderTarget().texture },
    uBloomIntensity: { value: 0.0 },
    uResolution: { value: new THREE.Vector2(480, 270) },
    uTime: { value: 0 },
    uCurve: { value: 0.03 },
    uScan: { value: 0.25 },
    uMask: { value: 0.15 },
    uAberr: { value: 0.0015 },
    uNoise: { value: 0.04 },
    uVignette: { value: 0.35 },
    uFlicker: { value: 0.02 },
    uStrength: {
      value: Math.max(0, Math.min(1, (currentSettings?.crt ?? 60) / 100)),
    },
    uReducedMotion: {
      value: currentSettings?.motion === "reduced" ? 1.0 : 0.0,
    },
  };

  if (!isBgMode) {
    crtMaterial = createShaderMaterial({
      name: crtShader.name,
      vert: crtShader.vert,
      frag: crtShader.frag,
      uniforms: crtUniforms,
      transparent: false,
      depthTest: false,
      depthWrite: false,
    });
  }

  function syncPostPass() {
    if (isBgMode) {
      pipeline.setPostMaterial(null);
      return;
    }
    const strength = Math.max(
      0,
      Math.min(1, (currentSettings?.crt ?? 60) / 100),
    );
    crtUniforms.uStrength.value = strength;
    crtUniforms.uReducedMotion.value =
      currentSettings?.motion === "reduced" ? 1.0 : 0.0;
    if (!crtEnabledByGov || strength <= 0) {
      pipeline.setPostMaterial(null);
    } else {
      pipeline.setPostMaterial(crtMaterial);
    }
  }

  governor = createGovernor({
    initialTier: tier,
    isOverridden: isUserOverridden(currentSettings),
    startTimeMs,
    onApplyLevel(cfg) {
      if (destroyed) return;
      crtEnabledByGov = cfg.crt !== false;
      pipeline.setBloomEnabled(Boolean(cfg.bloom && !isBgMode));
      heroScene?.setParticlesScale?.(cfg.particlesScale ?? 1, cfg.tier ?? tier);
      syncPostPass();
      syncCanvasSize();
    },
    onFxOff(reason) {
      failToTier1(reason || "perf");
    },
  });

  const govCfg = governor.getConfig();
  if (govCfg.fxOff) {
    failToTier1("perf");
    return {
      destroy() {},
      setTier() {},
      setTheme() {},
      resize() {},
    };
  }
  crtEnabledByGov = govCfg.crt !== false;

  syncCanvasSize();
  syncPostPass();

  if (heroContainer) {
    const heroRect = heroContainer.getBoundingClientRect?.();
    const curInternal = pipeline.getSize();
    const cssW = Math.max(
      1,
      window.innerWidth || doc.documentElement.clientWidth || 1280,
    );
    const cssH = Math.max(
      1,
      window.innerHeight || doc.documentElement.clientHeight || 720,
    );
    const initialHeroSize =
      heroRect && heroRect.width > 0 && heroRect.height > 0
        ? {
            width: Math.max(
              1,
              Math.round((heroRect.width / cssW) * curInternal.width),
            ),
            height: Math.max(
              1,
              Math.round((heroRect.height / cssH) * curInternal.height),
            ),
          }
        : curInternal;

    heroScene = createHeroScene({
      renderer,
      size: initialHeroSize,
      theme: paletteBridge.tokens,
      data: {
        tier: govCfg.tier ?? tier,
        particlesScale: govCfg.particlesScale ?? 1,
        motion: currentSettings?.motion || "full",
        mascotSrc: heroContainer.getAttribute("data-mascot-src") || undefined,
      },
    });

    try {
      await heroScene.ready;
    } catch {
      failToTier1("asset:mascot");
      return {
        destroy() {},
        setTier() {},
        setTheme() {},
        resize() {},
      };
    }
  }

  if (carouselEl && !isBgMode && !destroyed) {
    const stageRect = carouselStageEl?.getBoundingClientRect?.();
    const initialCarouselSize =
      stageRect && stageRect.width > 0 && stageRect.height > 0
        ? { width: stageRect.width, height: stageRect.height }
        : pipeline.getSize();

    carouselScene = createCarousel3dScene({
      renderer,
      size: initialCarouselSize,
      theme: paletteBridge.tokens,
      data: {
        tier: govCfg.tier ?? tier,
        motion: currentSettings?.motion || "full",
        carouselEl,
        stageEl: carouselStageEl,
      },
    });

    try {
      await carouselScene.ready;
    } catch {
      failToTier1("scene:carousel");
      return {
        destroy() {},
        setTier() {},
        setTheme() {},
        resize() {},
      };
    }
  }

  if (isBgMode && bgContainer && !destroyed) {
    bgScene = createBgDitherScene({
      renderer,
      size: pipeline.getSize(),
      theme: paletteBridge.tokens,
      data: {
        tier: govCfg.tier ?? tier,
        motion: currentSettings?.motion || "full",
      },
    });

    try {
      await bgScene.ready;
    } catch {
      failToTier1("scene:bg");
      return {
        destroy() {},
        setTier() {},
        setTheme() {},
        resize() {},
      };
    }
  }

  if (destroyed) {
    return {
      destroy() {},
      setTier() {},
      setTheme() {},
      resize() {},
    };
  }

  if (debugCfg.enabled) {
    debugEl = doc.createElement("aside");
    debugEl.className = "tr-fx-debug";
    debugEl.setAttribute("aria-hidden", "true");
    doc.body.appendChild(debugEl);
  }

  function drawOnce(tSec = 0, dtSec = 0) {
    if (destroyed || (!heroScene && !carouselScene && !bgScene)) return;
    const effectiveT =
      debugCfg.frozenTime !== null ? debugCfg.frozenTime : tSec;
    crtUniforms.uTime.value = effectiveT;

    const curTargetSize = pipeline.getSize();
    const heroRegion = heroScene
      ? computeSceneRegion(heroContainer, curTargetSize)
      : null;

    if (heroScene) {
      if (heroRegion) {
        heroScene.resize(heroRegion.vw, heroRegion.vh);
      }
      heroScene.update(effectiveT, dtSec, heroContainer);
    }
    if (carouselScene) {
      carouselScene.update(effectiveT, dtSec);
    }
    if (bgScene) {
      bgScene.update(effectiveT, dtSec);
    }
    if (transitionScene) {
      transitionScene.update(effectiveT, dtSec);
    }

    let renderedCarouselThisFrame = false;

    pipeline.renderToScreen((_rt, targetSize) => {
      if (heroScene) {
        const region = computeSceneRegion(heroContainer, targetSize);
        if (region) {
          renderer.setViewport(region.vx, region.vy, region.vw, region.vh);
          renderer.setScissor(region.sx, region.sy, region.sw, region.sh);
          renderer.setScissorTest(true);
          heroScene.render({ width: region.vw, height: region.vh });
          renderer.setScissorTest(false);
        }
      }

      if (carouselScene) {
        const region = computeSceneRegion(carouselStageEl, targetSize);
        if (region) {
          renderer.setViewport(region.vx, region.vy, region.vw, region.vh);
          renderer.setScissor(region.sx, region.sy, region.sw, region.sh);
          renderer.setScissorTest(true);
          renderer.clearDepth();
          carouselScene.render({ width: region.vw, height: region.vh });
          renderer.setScissorTest(false);
          renderedCarouselThisFrame = true;
        }
      }

      if (bgScene) {
        renderer.setViewport(0, 0, targetSize.width, targetSize.height);
        renderer.setScissorTest(false);
        bgScene.render(targetSize);
      }

      if (transitionScene?.isActive?.()) {
        renderer.setViewport(0, 0, targetSize.width, targetSize.height);
        renderer.setScissorTest(false);
        transitionScene.render(targetSize);
      }
    });

    if (renderedCarouselThisFrame && !hasDrawnCarouselFrame) {
      hasDrawnCarouselFrame = true;
      doc.documentElement.classList.add("is-carousel-fx-ready");
    }

    if (!hasDrawnFirstFrame) {
      hasDrawnFirstFrame = true;
      doc.documentElement.setAttribute("data-fx-ready", "true");
      if (heroScene) {
        doc.documentElement.classList.add("is-hero-fx-ready");
        const fallbackEl =
          heroContainer.parentElement?.querySelector("[data-fx-fallback]") ||
          doc.querySelector(".tr-hero [data-fx-fallback]");
        fallbackEl?.setAttribute("hidden", "");
      }
      const sceneLabel = getActiveSceneNames().join("+") || "bg";
      doc.dispatchEvent(
        new CustomEvent("tr:fxready", {
          detail: { tier: governor.getConfig().tier, scene: sceneLabel },
        }),
      );
    }

    updateDebugOverlay();
  }

  function shouldAnimate() {
    return (
      !destroyed &&
      !tabHidden &&
      anyVisible() &&
      currentSettings?.motion !== "reduced" &&
      !paletteBridge.tokens.forcedColors &&
      debugCfg.frozenTime === null
    );
  }

  function loop(nowMs) {
    if (destroyed) return;
    if (!shouldAnimate()) {
      stopLoop(
        tabHidden ? "tab-hidden" : !anyVisible() ? "off-screen" : "static",
      );
      return;
    }

    const dtMs = lastFrameMs ? nowMs - lastFrameMs : 16.7;
    lastFrameMs = nowMs;
    const tSec = (nowMs - startTimeMs) / 1000;
    const dtSec = Math.min(0.05, Math.max(0, dtMs / 1000));

    drawOnce(tSec, dtSec);
    governor.recordFrame(dtMs, nowMs);

    if (!destroyed && shouldAnimate()) {
      rafId = requestAnimationFrame(loop);
    }
  }

  function ensureRunning() {
    if (destroyed) return;
    if (!hasDrawnFirstFrame) {
      drawOnce(0, 0);
    }
    if (shouldAnimate() && rafId === null) {
      lastFrameMs = performance.now();
      rafId = requestAnimationFrame(loop);
    }
  }

  onVisibilityChange = () => {
    tabHidden = Boolean(doc.hidden);
    if (tabHidden) {
      stopLoop("tab-hidden");
    } else {
      ensureRunning();
    }
  };

  onResize = () => {
    syncCanvasSize();
    drawOnce(0, 0);
  };

  onScrollStatic = () => {
    if (destroyed || !anyVisible() || shouldAnimate()) return;
    if (heroScene || carouselScene) {
      drawOnce(0, 0);
    }
  };

  onSelectStatic = () => {
    if (destroyed || !carouselScene || !anyVisible() || shouldAnimate()) return;
    drawOnce(0, 0);
  };

  onSettings = (e) => {
    currentSettings = e?.detail || settingsStore.get();
    heroScene?.setMotion?.(currentSettings.motion);
    carouselScene?.setMotion?.(currentSettings.motion);
    bgScene?.setMotion?.(currentSettings.motion);
    transitionScene?.setMotion?.(currentSettings.motion);
    syncPostPass();
    if (!shouldAnimate()) {
      stopLoop("static");
      drawOnce(0, 0);
    } else {
      ensureRunning();
    }
  };

  onContextLost = (e) => {
    e.preventDefault?.();
    failToTier1("contextlost");
  };

  onContextRestored = () => {
    // Allow Options -> Retry or tier change to remount cleanly.
  };

  onPageHide = () => stopLoop("pagehide");
  onPageShow = (e) => {
    if (e?.persisted && !destroyed) {
      syncCanvasSize();
      ensureRunning();
    }
  };

  if (typeof IntersectionObserver === "function") {
    observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === heroContainer) {
          heroVisible = Boolean(entry.isIntersecting);
        }
        if (entry.target === carouselStageEl) {
          carouselVisible = Boolean(entry.isIntersecting);
        }
        if (entry.target === bgContainer) {
          bgVisible = Boolean(entry.isIntersecting);
        }
      }
      if (anyVisible()) {
        if (!shouldAnimate()) {
          drawOnce(0, 0);
        } else {
          ensureRunning();
        }
      } else {
        stopLoop("off-screen");
      }
    });
    if (heroContainer) observer.observe(heroContainer);
    if (carouselStageEl && carouselStageEl !== heroContainer)
      observer.observe(carouselStageEl);
    if (
      bgContainer &&
      bgContainer !== heroContainer &&
      bgContainer !== carouselStageEl
    ) {
      observer.observe(bgContainer);
    }
  }

  doc.addEventListener("visibilitychange", onVisibilityChange);
  doc.addEventListener("tr:settings", onSettings);
  doc.addEventListener("tr:select", onSelectStatic);
  window.addEventListener("resize", onResize, { passive: true });
  window.addEventListener("scroll", onScrollStatic, { passive: true });
  window.addEventListener("pagehide", onPageHide);
  window.addEventListener("pageshow", onPageShow);
  canvas.addEventListener("webglcontextlost", onContextLost);
  canvas.addEventListener("webglcontextrestored", onContextRestored);

  const api = {
    destroy,

    setTier(nextTier) {
      currentSettings = settingsStore.get();
      const cfg =
        governor?.setTargetTier?.(
          nextTier,
          isUserOverridden(currentSettings),
        ) || governor?.getConfig?.();
      crtEnabledByGov = cfg?.crt !== false;
      pipeline.setBloomEnabled(Boolean(cfg?.bloom && !isBgMode));
      heroScene?.setParticlesScale?.(
        cfg?.particlesScale ?? 1,
        cfg?.tier ?? nextTier,
      );
      syncPostPass();
      syncCanvasSize();
      drawOnce(0, 0);
    },

    setTheme() {
      paletteBridge.refresh();
      heroScene?.setTheme?.(paletteBridge.tokens);
      carouselScene?.setTheme?.(paletteBridge.tokens);
      bgScene?.setTheme?.(paletteBridge.tokens);
      drawOnce(0, 0);
    },

    resize() {
      syncCanvasSize();
      drawOnce(0, 0);
    },
  };

  if (debugCfg.enabled && typeof window !== "undefined") {
    window.TR = Object.assign(window.TR || {}, {
      fx: {
        info: () => renderer.info,
        getState: () => ({
          tier: governor.getConfig().tier,
          governorLevel: governor.getLevel(),
          ema: governor.getEma(),
          internalSize: pipeline.getSize(),
          paused: rafId === null,
          scene: getActiveSceneNames().join("+") || "none",
        }),
        setTier: (n) => api.setTier(n),
        forceDowngrade: () => governor.forceDowngrade(),
        loseContext: () => {
          const gl = canvas.getContext("webgl2");
          gl?.getExtension?.("WEBGL_lose_context")?.loseContext?.();
        },
      },
    });
  }

  // Optional TV channel-change transition overlay (TR-E8)
  if (!destroyed) {
    transitionScene = createTransitionScene({
      renderer,
      size: pipeline.getSize(),
      theme: paletteBridge.tokens,
      data: { motion: currentSettings?.motion || "full" },
    });
  }

  // Draw initial frame & start rAF loop
  ensureRunning();

  return api;
}
