/**
 * bg-dither.js — 4x4 Bayer ordered-dither palette background scene for sub-pages (TR-E6).
 */

import * as THREE from "../../../vendor/three/three.module.min.js";
import { createShaderMaterial, precompileScene } from "../util/renderer.js";
import ditherShader from "../shaders/dither.glsl.js";

export function create({ renderer, size, theme, data = {} } = {}) {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
  camera.position.z = 5;

  let internalSize = {
    width: Math.max(1, size?.width || 320),
    height: Math.max(1, size?.height || 200),
  };
  let motion = data?.motion === "reduced" ? "reduced" : "full";
  let disposed = false;

  const paletteVecs = Array.from({ length: 6 }, () => new THREE.Vector3());

  const uniforms = {
    uTime: { value: 0 },
    uScroll: { value: 0 },
    uLevels: { value: 5.0 },
    uResolution: {
      value: new THREE.Vector2(internalSize.width, internalSize.height),
    },
    uPalette: { value: paletteVecs },
  };

  function applyTheme(tokens) {
    if (!tokens) return;
    if (Array.isArray(tokens.ditherPalette)) {
      for (let i = 0; i < 6; i += 1) {
        const src = tokens.ditherPalette[i];
        if (src) {
          paletteVecs[i].copy(src);
        }
      }
    }
    if (Number.isFinite(tokens.ditherLevels)) {
      uniforms.uLevels.value = tokens.ditherLevels;
    }
  }

  applyTheme(theme);

  const geo = new THREE.PlaneGeometry(2, 2);
  const mat = createShaderMaterial({
    name: ditherShader.name,
    vert: ditherShader.vert,
    frag: ditherShader.frag,
    uniforms,
    transparent: false,
    depthTest: false,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  scene.add(mesh);

  precompileScene(renderer, scene, camera);

  const readScroll = () => {
    if (typeof window === "undefined") return 0;
    return (window.scrollY || 0) * 0.0005;
  };

  let scrollOffset = motion === "reduced" ? 0 : readScroll();
  uniforms.uScroll.value = scrollOffset;

  const onScroll = () => {
    if (disposed || motion === "reduced") return;
    scrollOffset = readScroll();
    uniforms.uScroll.value = scrollOffset;
  };

  if (
    typeof window !== "undefined" &&
    typeof window.addEventListener === "function"
  ) {
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  return {
    ready: Promise.resolve(),
    scene,
    camera,

    update(t = 0) {
      if (disposed) return;
      if (motion === "reduced") {
        uniforms.uTime.value = 0;
        uniforms.uScroll.value = 0;
      } else {
        uniforms.uTime.value = t;
        uniforms.uScroll.value = scrollOffset;
      }
    },

    render(targetSize) {
      if (disposed) return;
      if (targetSize) {
        internalSize = {
          width: Math.max(1, targetSize.width || 1),
          height: Math.max(1, targetSize.height || 1),
        };
        uniforms.uResolution.value.set(internalSize.width, internalSize.height);
      }
      renderer?.render?.(scene, camera);
    },

    resize(w, h) {
      internalSize = {
        width: Math.max(1, w || 1),
        height: Math.max(1, h || 1),
      };
      uniforms.uResolution.value.set(internalSize.width, internalSize.height);
    },

    setTheme(tokens) {
      applyTheme(tokens);
    },

    setMotion(nextMotion) {
      motion = nextMotion === "reduced" ? "reduced" : "full";
      if (motion === "reduced") {
        uniforms.uTime.value = 0;
        uniforms.uScroll.value = 0;
      } else {
        scrollOffset = readScroll();
        uniforms.uScroll.value = scrollOffset;
      }
    },

    dispose() {
      if (disposed) return;
      disposed = true;
      if (
        typeof window !== "undefined" &&
        typeof window.removeEventListener === "function"
      ) {
        window.removeEventListener("scroll", onScroll);
      }
      scene.remove(mesh);
      geo.dispose();
      mat.dispose();
    },
  };
}
