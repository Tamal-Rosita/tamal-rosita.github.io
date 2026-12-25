/**
 * transition.js — Optional <=250ms TV channel-change transition overlay (TR-E8).
 *
 * No-ops automatically on browsers supporting cross-document View Transitions,
 * under reduced motion, or at Tier <= 1.
 */

import * as THREE from "../../../vendor/three/three.module.min.js";
import { createShaderMaterial } from "../util/renderer.js";
import staticShader from "../shaders/static.glsl.js";

const FLAG_KEY = "tr.nav.transition";
const BURST_MS = 120;
const FAILSAFE_MS = 180;

export function supportsNativeViewTransitions() {
  if (typeof window === "undefined") return false;
  if ("onpagereveal" in window) return true;
  try {
    if (typeof CSS !== "undefined" && typeof CSS.supports === "function") {
      return CSS.supports("view-transition-name", "root");
    }
  } catch {
    // Ignore CSS.supports error.
  }
  return false;
}

export function create({ renderer, size, theme, data = {} } = {}) {
  const nativeVt = supportsNativeViewTransitions();
  let motion = data?.motion === "reduced" ? "reduced" : "full";
  let active = false;
  let progress = 0;
  let direction = 0; // +1 in, -1 out
  let phaseStartMs = 0;
  let navTimer = null;
  let disposed = false;

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const uniforms = {
    uProgress: { value: 0 },
    uTime: { value: 0 },
    uResolution: {
      value: new THREE.Vector2(size?.width || 320, size?.height || 180),
    },
    uColor: { value: new THREE.Vector3(0.95, 0.95, 0.95) },
    uAccent: { value: new THREE.Vector3(0.8, 0.25, 0.3) },
  };

  if (theme?.linear?.text) uniforms.uColor.value.copy(theme.linear.text);
  if (theme?.linear?.accent) uniforms.uAccent.value.copy(theme.linear.accent);

  const mat = createShaderMaterial({
    name: staticShader.name,
    vert: staticShader.vert,
    frag: staticShader.frag,
    uniforms,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const geo = new THREE.PlaneGeometry(2, 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  scene.add(mesh);

  const clearFlag = () => {
    try {
      window.sessionStorage.removeItem(FLAG_KEY);
    } catch {
      // Ignore blocked storage.
    }
  };

  const setFlag = () => {
    try {
      window.sessionStorage.setItem(FLAG_KEY, "1");
    } catch {
      // Ignore blocked storage.
    }
  };

  // Play static-out if previous page navigated through transition.js
  if (!nativeVt && motion === "full" && typeof window !== "undefined") {
    try {
      if (window.sessionStorage.getItem(FLAG_KEY) === "1") {
        clearFlag();
        active = true;
        direction = -1;
        progress = 1;
        phaseStartMs =
          typeof performance !== "undefined" ? performance.now() : Date.now();
      }
    } catch {
      // Ignore blocked storage.
    }
  }

  const onNavigate = (event) => {
    if (disposed || nativeVt || motion === "reduced") return;
    const href = event?.detail?.href;
    if (!href || typeof window === "undefined") return;
    event.preventDefault?.();
    setFlag();
    active = true;
    direction = 1;
    progress = 0;
    phaseStartMs =
      typeof performance !== "undefined" ? performance.now() : Date.now();
    if (navTimer !== null) clearTimeout(navTimer);
    navTimer = setTimeout(
      () => {
        navTimer = null;
        window.location.assign(href);
      },
      Math.min(BURST_MS, FAILSAFE_MS),
    );
  };

  if (!nativeVt && typeof document !== "undefined") {
    document.addEventListener("tr:navigate", onNavigate);
  }

  return {
    scene,
    camera,
    ready: Promise.resolve(),
    isNativeSuppressed: () => nativeVt,
    isActive: () => active,

    update(tSec) {
      if (disposed || !active) return;
      const nowMs =
        typeof performance !== "undefined" ? performance.now() : Date.now();
      const elapsed = Math.max(0, nowMs - phaseStartMs);
      const frac = Math.min(1, elapsed / BURST_MS);
      progress = direction === 1 ? frac : 1 - frac;
      uniforms.uProgress.value = progress;
      uniforms.uTime.value = tSec;
      if (frac >= 1 && direction === -1) {
        active = false;
        progress = 0;
        uniforms.uProgress.value = 0;
      }
    },

    render() {
      if (disposed || !active) return;
      renderer?.render?.(scene, camera);
    },

    resize(w, h) {
      uniforms.uResolution.value.set(Math.max(1, w || 1), Math.max(1, h || 1));
    },

    setTheme(tokens) {
      if (tokens?.linear?.text) uniforms.uColor.value.copy(tokens.linear.text);
      if (tokens?.linear?.accent)
        uniforms.uAccent.value.copy(tokens.linear.accent);
    },

    setMotion(nextMotion) {
      motion = nextMotion === "reduced" ? "reduced" : "full";
      if (motion === "reduced") {
        active = false;
        progress = 0;
        uniforms.uProgress.value = 0;
        clearFlag();
      }
    },

    dispose() {
      if (disposed) return;
      disposed = true;
      if (navTimer !== null) {
        clearTimeout(navTimer);
        navTimer = null;
      }
      if (typeof document !== "undefined") {
        document.removeEventListener("tr:navigate", onNavigate);
      }
      scene.remove(mesh);
      geo.dispose();
      mat.dispose();
    },
  };
}
