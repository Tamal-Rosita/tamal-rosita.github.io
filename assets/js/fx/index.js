/**
 * index.js — Lazy-loaded Tier 2/3 WebGL2 FX orchestrator (TR-E1, E2, E3, E4, E7).
 */

import * as THREE from '../../vendor/three/three.module.min.js';
import {
  createRenderer,
  createShaderMaterial,
  attachShaderErrorHandler
} from './util/renderer.js';
import { createLowResPipeline, readArtPixelSize } from './util/lowres-target.js';
import { createPaletteBridge } from './util/palette.js';
import { create as createHeroScene } from './scenes/hero.js';
import { createGovernor } from './governor.js';
import crtShader from './shaders/crt.glsl.js';
import * as settingsStore from '../core/settings.js';
import { showToast } from '../ui/toast.js';

function getDebugConfig() {
  if (typeof window === 'undefined') return { enabled: false, frozenTime: null };
  const params = new URLSearchParams(window.location.search || '');
  const debugParam = params.get('debug');
  const enabled = debugParam === 'fx' || debugParam === '1';
  const tRaw = params.get('t');
  const tParsed = tRaw !== null && tRaw !== '' ? Number.parseFloat(tRaw) : NaN;
  return {
    enabled,
    frozenTime: Number.isFinite(tParsed) ? tParsed : null
  };
}

function isUserOverridden(settings) {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search || '');
    const fxParam = params.get('fx');
    if (fxParam !== null && fxParam !== 'auto' && fxParam !== '') {
      return true;
    }
  }
  return settings?.raw?.fx !== 'auto';
}

export async function mount({ root = document, tier = 2, settings = settingsStore.get() } = {}) {
  const doc = root?.ownerDocument || (typeof document !== 'undefined' ? document : null);
  if (!doc?.body) {
    throw new Error('webgl2-unavailable');
  }

  // Remove any leftover canvas before mounting so shared canvas count is always 1.
  for (const stale of doc.querySelectorAll('.tr-fx-canvas, .tr-fx-debug')) {
    stale.remove();
  }

  const canvas = doc.createElement('canvas');
  canvas.className = 'tr-fx-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.setAttribute('role', 'presentation');
  canvas.setAttribute('tabindex', '-1');

  let renderer;
  try {
    renderer = createRenderer({ canvas, tier });
  } catch (err) {
    canvas.remove();
    throw err;
  }

  const heroContainer = doc.querySelector('[data-fx-canvas="hero"]');
  if (!heroContainer) {
    // Sub-pages without hero mount cleanly once bg-dither (TR-E6) lands.
    renderer.dispose?.();
    canvas.remove();
    return {
      destroy() {},
      setTier() {},
      setTheme() {},
      resize() {}
    };
  }

  // Append canvas only after WebGL2 context succeeds.
  doc.body.appendChild(canvas);

  const debugCfg = getDebugConfig();
  let currentSettings = settings || settingsStore.get();
  let destroyed = false;
  let rafId = null;
  let lastFrameMs = 0;
  let startTimeMs = typeof performance !== 'undefined' ? performance.now() : 0;
  let heroVisible = true;
  let tabHidden = Boolean(doc.hidden);
  let hasDrawnFirstFrame = false;
  let crtEnabledByGov = true;

  function failToTier1(reason) {
    if (destroyed) return;
    destroy();
    doc.documentElement.dataset.fx = '1';
    for (const el of doc.querySelectorAll('[data-fx-fallback]')) {
      el.removeAttribute('hidden');
    }
    doc.dispatchEvent(new CustomEvent('tr:fxfail', { detail: { reason } }));
    if (reason === 'perf') {
      showToast('Effects lowered for smoother play. Change in Options.');
    }
  }

  const detachShaderErr = attachShaderErrorHandler(renderer, ({ reason }) => {
    failToTier1(reason);
  });

  const pipeline = createLowResPipeline(renderer);
  let paletteBridge;
  let heroScene;
  let crtMaterial;
  let governor;
  let debugEl = null;

  function syncCanvasSize() {
    if (destroyed || !doc) return;
    const cssW = Math.max(1, window.innerWidth || doc.documentElement.clientWidth || 1280);
    const cssH = Math.max(1, window.innerHeight || doc.documentElement.clientHeight || 720);
    const cfg = governor?.getConfig?.() || { scale: 1 };
    const trPx = readArtPixelSize(doc.documentElement);
    const internal = pipeline.resize(cssW, cssH, cfg.scale || 1, trPx);
    renderer.setSize(internal.width, internal.height, false);
    heroScene?.resize?.(internal.width, internal.height);
  }

  paletteBridge = createPaletteBridge((tokens) => {
    heroScene?.setTheme?.(tokens);
    syncCanvasSize();
    if (currentSettings?.motion === 'reduced' || tokens.forcedColors) {
      drawOnce();
    }
  }, doc.documentElement);

  const crtUniforms = {
    uMap: { value: pipeline.getRenderTarget().texture },
    uResolution: { value: new THREE.Vector2(480, 270) },
    uTime: { value: 0 },
    uCurve: { value: 0.03 },
    uScan: { value: 0.25 },
    uMask: { value: 0.15 },
    uAberr: { value: 0.0015 },
    uNoise: { value: 0.04 },
    uVignette: { value: 0.35 },
    uFlicker: { value: 0.02 },
    uStrength: { value: Math.max(0, Math.min(1, (currentSettings?.crt ?? 60) / 100)) },
    uReducedMotion: { value: currentSettings?.motion === 'reduced' ? 1.0 : 0.0 }
  };

  crtMaterial = createShaderMaterial({
    name: crtShader.name,
    vert: crtShader.vert,
    frag: crtShader.frag,
    uniforms: crtUniforms,
    transparent: false,
    depthTest: false,
    depthWrite: false
  });

  function syncPostPass() {
    const strength = Math.max(0, Math.min(1, (currentSettings?.crt ?? 60) / 100));
    crtUniforms.uStrength.value = strength;
    crtUniforms.uReducedMotion.value = currentSettings?.motion === 'reduced' ? 1.0 : 0.0;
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
      heroScene?.setParticlesScale?.(cfg.particlesScale ?? 1, cfg.tier ?? tier);
      syncPostPass();
      syncCanvasSize();
    },
    onFxOff(reason) {
      failToTier1(reason || 'perf');
    }
  });

  const govCfg = governor.getConfig();
  if (govCfg.fxOff) {
    failToTier1('perf');
    return {
      destroy() {},
      setTier() {},
      setTheme() {},
      resize() {}
    };
  }
  crtEnabledByGov = govCfg.crt !== false;

  syncCanvasSize();
  syncPostPass();

  heroScene = createHeroScene({
    renderer,
    size: pipeline.getSize(),
    theme: paletteBridge.tokens,
    data: {
      tier: govCfg.tier ?? tier,
      particlesScale: govCfg.particlesScale ?? 1,
      motion: currentSettings?.motion || 'full',
      mascotSrc: heroContainer.getAttribute('data-mascot-src') || undefined
    }
  });

  try {
    await heroScene.ready;
  } catch {
    failToTier1('asset:mascot');
    return {
      destroy() {},
      setTier() {},
      setTheme() {},
      resize() {}
    };
  }

  if (destroyed) {
    return {
      destroy() {},
      setTier() {},
      setTheme() {},
      resize() {}
    };
  }

  if (debugCfg.enabled) {
    debugEl = doc.createElement('aside');
    debugEl.className = 'tr-fx-debug';
    debugEl.setAttribute('aria-hidden', 'true');
    doc.body.appendChild(debugEl);
  }

  function updateDebugOverlay(pausedReason = '') {
    if (!debugEl) return;
    const sz = pipeline.getSize();
    const ema = governor.getEma();
    const info = renderer.info;
    debugEl.textContent = [
      `Tier: ${governor.getConfig().tier} (Gov L${governor.getLevel()})`,
      `EMA: ${ema === null ? 'warmup' : `${ema.toFixed(1)} ms (${Math.round(1000 / Math.max(ema, 1))} fps)`}`,
      `Internal: ${sz.width}x${sz.height} @ ${sz.trPx}px`,
      `Calls: ${info.render.calls} | Geo: ${info.memory.geometries} | Tex: ${info.memory.textures}`,
      `Scene: hero | State: ${pausedReason || (currentSettings?.motion === 'reduced' ? 'static-reduced' : 'running')}`
    ].join('\n');
  }

  function drawOnce(tSec = 0, dtSec = 0) {
    if (destroyed || !heroScene) return;
    const effectiveT = debugCfg.frozenTime !== null ? debugCfg.frozenTime : tSec;
    crtUniforms.uTime.value = effectiveT;
    heroScene.update(effectiveT, dtSec, heroContainer);

    pipeline.renderToScreen((_rt, targetSize) => {
      // Scissor/viewport hero inside its DOM rect so it never bleeds past #title-screen
      const rect = heroContainer.getBoundingClientRect();
      const vw = Math.max(1, window.innerWidth || targetSize.width);
      const vh = Math.max(1, window.innerHeight || targetSize.height);
      const sx = Math.max(0, Math.floor((rect.left / vw) * targetSize.width));
      const sw = Math.max(1, Math.min(targetSize.width - sx, Math.ceil((rect.width / vw) * targetSize.width)));
      const bottomCss = vh - rect.bottom;
      const sy = Math.max(0, Math.floor((bottomCss / vh) * targetSize.height));
      const sh = Math.max(1, Math.min(targetSize.height - sy, Math.ceil((rect.height / vh) * targetSize.height)));

      renderer.setViewport(sx, sy, sw, sh);
      renderer.setScissor(sx, sy, sw, sh);
      renderer.setScissorTest(true);
      heroScene.render(targetSize);
      renderer.setScissorTest(false);
    });

    if (!hasDrawnFirstFrame) {
      hasDrawnFirstFrame = true;
      doc.documentElement.setAttribute('data-fx-ready', 'true');
      doc.documentElement.classList.add('is-hero-fx-ready');
      const fallbackEl = heroContainer.parentElement?.querySelector('[data-fx-fallback]') || doc.querySelector('.tr-hero [data-fx-fallback]');
      fallbackEl?.setAttribute('hidden', '');
      doc.dispatchEvent(new CustomEvent('tr:fxready', { detail: { tier: governor.getConfig().tier, scene: 'hero' } }));
    }

    updateDebugOverlay();
  }

  function shouldAnimate() {
    return (
      !destroyed &&
      !tabHidden &&
      heroVisible &&
      currentSettings?.motion !== 'reduced' &&
      !paletteBridge.tokens.forcedColors &&
      debugCfg.frozenTime === null
    );
  }

  function stopLoop(reason = 'paused') {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    updateDebugOverlay(reason);
  }

  function loop(nowMs) {
    if (destroyed) return;
    if (!shouldAnimate()) {
      stopLoop(tabHidden ? 'tab-hidden' : !heroVisible ? 'off-screen' : 'static');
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

  const onVisibilityChange = () => {
    tabHidden = Boolean(doc.hidden);
    if (tabHidden) {
      stopLoop('tab-hidden');
    } else {
      ensureRunning();
    }
  };

  const onResize = () => {
    syncCanvasSize();
    drawOnce(0, 0);
  };

  const onSettings = (e) => {
    currentSettings = e?.detail || settingsStore.get();
    heroScene.setMotion(currentSettings.motion);
    syncPostPass();
    if (!shouldAnimate()) {
      stopLoop('static');
      drawOnce(0, 0);
    } else {
      ensureRunning();
    }
  };

  const onContextLost = (e) => {
    e.preventDefault?.();
    failToTier1('contextlost');
  };

  const onContextRestored = () => {
    // Allow Options -> Retry or tier change to remount cleanly.
  };

  const onPageHide = () => stopLoop('pagehide');
  const onPageShow = (e) => {
    if (e?.persisted && !destroyed) {
      syncCanvasSize();
      ensureRunning();
    }
  };

  let observer = null;
  if (typeof IntersectionObserver === 'function') {
    observer = new IntersectionObserver((entries) => {
      const entry = entries[0];
      heroVisible = Boolean(entry?.isIntersecting);
      if (heroVisible) {
        ensureRunning();
      } else {
        stopLoop('off-screen');
      }
    });
    observer.observe(heroContainer);
  }

  doc.addEventListener('visibilitychange', onVisibilityChange);
  doc.addEventListener('tr:settings', onSettings);
  window.addEventListener('resize', onResize, { passive: true });
  window.addEventListener('pagehide', onPageHide);
  window.addEventListener('pageshow', onPageShow);
  canvas.addEventListener('webglcontextlost', onContextLost);
  canvas.addEventListener('webglcontextrestored', onContextRestored);

  const api = {
    destroy() {
      if (destroyed) return;
      destroyed = true;
      stopLoop('destroyed');
      observer?.disconnect();
      doc.removeEventListener('visibilitychange', onVisibilityChange);
      doc.removeEventListener('tr:settings', onSettings);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('pageshow', onPageShow);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      detachShaderErr();
      heroScene?.dispose?.();
      crtMaterial?.dispose?.();
      pipeline?.dispose?.();
      paletteBridge?.dispose?.();
      renderer?.dispose?.();
      canvas.remove();
      debugEl?.remove();
      doc.documentElement.removeAttribute('data-fx-ready');
      doc.documentElement.classList.remove('is-hero-fx-ready', 'is-carousel-fx-ready');
      for (const el of doc.querySelectorAll('[data-fx-fallback]')) {
        el.removeAttribute('hidden');
      }
      if (typeof window !== 'undefined' && window.TR?.fx) {
        delete window.TR.fx;
      }
    },

    setTier(nextTier) {
      heroScene?.setParticlesScale?.(nextTier >= 3 ? 1 : 1, nextTier);
      syncCanvasSize();
    },

    setTheme() {
      paletteBridge.refresh();
      heroScene?.setTheme?.(paletteBridge.tokens);
      drawOnce(0, 0);
    },

    resize() {
      syncCanvasSize();
      drawOnce(0, 0);
    }
  };

  if (debugCfg.enabled && typeof window !== 'undefined') {
    window.TR = Object.assign(window.TR || {}, {
      fx: {
        info: () => renderer.info,
        getState: () => ({
          tier: governor.getConfig().tier,
          governorLevel: governor.getLevel(),
          ema: governor.getEma(),
          internalSize: pipeline.getSize(),
          paused: rafId === null
        }),
        setTier: (n) => api.setTier(n),
        forceDowngrade: () => governor.forceDowngrade(),
        loseContext: () => {
          const gl = canvas.getContext('webgl2');
          gl?.getExtension?.('WEBGL_lose_context')?.loseContext?.();
        }
      }
    });
  }

  // Draw initial frame & start rAF loop
  ensureRunning();

  return api;
}
