/**
 * lowres-target.js — `--tr-px` art-pixel render-target pipeline + post-pass quad.
 */

import * as THREE from "../../../vendor/three/three.module.min.js";
import { createShaderMaterial } from "./renderer.js";
import bloomShaders from "../shaders/bloom.glsl.js";

const PASSTHROUGH_VERT = `#version 300 es
in vec3 position;
in vec2 uv;
out vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const PASSTHROUGH_FRAG = `#version 300 es
precision mediump float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uMap;
void main() {
  vec4 col = texture(uMap, vUv);
  vec3 srgb = pow(max(col.rgb, vec3(0.0)), vec3(1.0 / 2.2));
  fragColor = vec4(srgb * col.a, col.a);
}
`;

/**
 * Read `--tr-px` from computed styles and clamp to integer [1, 8] (fallback 4).
 */
export function readArtPixelSize(
  rootEl = typeof document !== "undefined" ? document.documentElement : null,
) {
  if (!rootEl || typeof getComputedStyle !== "function") return 4;
  const raw = getComputedStyle(rootEl).getPropertyValue("--tr-px");
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed)) return 4;
  return Math.max(1, Math.min(8, parsed));
}

/**
 * Compute internal render-target dimensions from CSS pixels, `--tr-px`, and governor scale.
 */
export function computeInternalSize(cssW, cssH, { trPx = 4, scale = 1 } = {}) {
  const px = Math.max(1, Math.min(8, Math.round(Number(trPx) || 4)));
  const s = Number.isFinite(scale) && scale > 0 ? scale : 1;
  const rawW = (Math.max(1, cssW) * s) / px;
  const rawH = (Math.max(1, cssH) * s) / px;
  let cap = 1;
  if (s > 1) {
    // Cap Tier 3 supersampled target within a 1280x720 (or 720x1280 portrait)
    // bounding box uniformly so aspect ratio always matches Tier 2 / the viewport.
    const isPortrait = rawH > rawW;
    const maxW = isPortrait ? 720 : 1280;
    const maxH = isPortrait ? 1280 : 720;
    cap = Math.min(1, maxW / Math.max(1, rawW), maxH / Math.max(1, rawH));
  }
  const w = Math.max(1, Math.floor(rawW * cap));
  const h = Math.max(1, Math.floor(rawH * cap));
  return { width: w, height: h, trPx: px, scale: s };
}

/**
 * Manage a nearest-filtered offscreen render target, optional Tier 3 bloom targets,
 * and full-screen post quad.
 */
export function createLowResPipeline(
  renderer,
  { type = THREE.UnsignedByteType } = {},
) {
  let targetSize = { width: 1, height: 1, trPx: 4, scale: 1 };
  let activePostMaterial = null;
  let bloomEnabled = false;
  let bloomRtA = null;
  let bloomRtB = null;
  let threshMat = null;
  let blurHMat = null;
  let blurVMat = null;
  const bloomScene = new THREE.Scene();
  const bloomMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  bloomMesh.frustumCulled = false;
  bloomScene.add(bloomMesh);

  const rt = new THREE.WebGLRenderTarget(1, 1, {
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    wrapS: THREE.ClampToEdgeWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
    generateMipmaps: false,
    depthBuffer: true,
    stencilBuffer: false,
    type,
  });

  const emptyBloomTex = new THREE.DataTexture(
    new Uint8Array([0, 0, 0, 255]),
    1,
    1,
    THREE.RGBAFormat,
  );
  emptyBloomTex.needsUpdate = true;

  function disposeBloomTargets() {
    bloomRtA?.dispose?.();
    bloomRtB?.dispose?.();
    threshMat?.dispose?.();
    blurHMat?.dispose?.();
    blurVMat?.dispose?.();
    bloomRtA = null;
    bloomRtB = null;
    threshMat = null;
    blurHMat = null;
    blurVMat = null;
  }

  function ensureBloomTargets() {
    const bw = Math.max(1, Math.floor(targetSize.width / 2));
    const bh = Math.max(1, Math.floor(targetSize.height / 2));
    if (!bloomRtA) {
      const opts = {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        wrapS: THREE.ClampToEdgeWrapping,
        wrapT: THREE.ClampToEdgeWrapping,
        generateMipmaps: false,
        depthBuffer: false,
        stencilBuffer: false,
        type: THREE.UnsignedByteType,
      };
      bloomRtA = new THREE.WebGLRenderTarget(bw, bh, opts);
      bloomRtB = new THREE.WebGLRenderTarget(bw, bh, opts);
      threshMat = createShaderMaterial({
        name: bloomShaders.threshold.name,
        vert: bloomShaders.threshold.vert,
        frag: bloomShaders.threshold.frag,
        uniforms: {
          uMap: { value: rt.texture },
          uThreshold: { value: 0.72 },
        },
      });
      blurHMat = createShaderMaterial({
        name: bloomShaders.blur.name,
        vert: bloomShaders.blur.vert,
        frag: bloomShaders.blur.frag,
        uniforms: {
          uMap: { value: bloomRtA.texture },
          uTexelSize: { value: new THREE.Vector2(1 / bw, 1 / bh) },
          uDirection: { value: new THREE.Vector2(1, 0) },
        },
      });
      blurVMat = createShaderMaterial({
        name: bloomShaders.blur.name,
        vert: bloomShaders.blur.vert,
        frag: bloomShaders.blur.frag,
        uniforms: {
          uMap: { value: bloomRtB.texture },
          uTexelSize: { value: new THREE.Vector2(1 / bw, 1 / bh) },
          uDirection: { value: new THREE.Vector2(0, 1) },
        },
      });
    } else if (bloomRtA.width !== bw || bloomRtA.height !== bh) {
      bloomRtA.setSize(bw, bh);
      bloomRtB.setSize(bw, bh);
      blurHMat.uniforms.uTexelSize.value.set(1 / bw, 1 / bh);
      blurVMat.uniforms.uTexelSize.value.set(1 / bw, 1 / bh);
    }
  }

  const passthroughMaterial = createShaderMaterial({
    name: "passthrough",
    vert: PASSTHROUGH_VERT,
    frag: PASSTHROUGH_FRAG,
    uniforms: {
      uMap: { value: rt.texture },
    },
    transparent: false,
    depthTest: false,
    depthWrite: false,
  });

  const postScene = new THREE.Scene();
  const postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const postGeo = new THREE.PlaneGeometry(2, 2);
  const postMesh = new THREE.Mesh(postGeo, passthroughMaterial);
  postMesh.frustumCulled = false;
  postScene.add(postMesh);

  function syncPostMap(mat) {
    if (mat?.uniforms?.uMap) {
      mat.uniforms.uMap.value = rt.texture;
    }
    if (mat?.uniforms?.uBloomMap) {
      mat.uniforms.uBloomMap.value =
        bloomEnabled && bloomRtA ? bloomRtA.texture : emptyBloomTex;
    }
    if (mat?.uniforms?.uBloomIntensity) {
      mat.uniforms.uBloomIntensity.value =
        bloomEnabled && bloomRtA ? 0.45 : 0.0;
    }
    if (mat?.uniforms?.uResolution?.value?.set) {
      const s = targetSize.scale > 0 ? targetSize.scale : 1;
      mat.uniforms.uResolution.value.set(
        Math.max(1, Math.round(targetSize.width / s)),
        Math.max(1, Math.round(targetSize.height / s)),
      );
    }
  }

  return {
    resize(cssW, cssH, scale = 1, trPx = readArtPixelSize()) {
      const next = computeInternalSize(cssW, cssH, { trPx, scale });
      targetSize = next;
      if (rt.width !== next.width || rt.height !== next.height) {
        rt.setSize(next.width, next.height);
      }
      if (bloomEnabled) {
        ensureBloomTargets();
      }
      syncPostMap(activePostMaterial || passthroughMaterial);
      return targetSize;
    },

    setBloomEnabled(enabled) {
      const next = Boolean(enabled);
      if (next === bloomEnabled) return;
      bloomEnabled = next;
      if (bloomEnabled) {
        ensureBloomTargets();
      } else {
        disposeBloomTargets();
      }
      syncPostMap(activePostMaterial || passthroughMaterial);
    },

    setPostMaterial(matOrNull) {
      activePostMaterial = matOrNull || null;
      const mat = activePostMaterial || passthroughMaterial;
      postMesh.material = mat;
      syncPostMap(mat);
    },

    getRenderTarget() {
      return rt;
    },

    getSize() {
      return { ...targetSize };
    },

    renderToScreen(drawScenesFn) {
      renderer.setRenderTarget(rt);
      renderer.setViewport(0, 0, targetSize.width, targetSize.height);
      renderer.setScissorTest(false);
      renderer.setClearColor(0x000000, 0);
      renderer.clear(true, true, false);

      drawScenesFn?.(rt, targetSize);

      if (
        bloomEnabled &&
        bloomRtA &&
        bloomRtB &&
        threshMat &&
        blurHMat &&
        blurVMat
      ) {
        const bw = bloomRtA.width;
        const bh = bloomRtA.height;
        renderer.setScissorTest(false);
        renderer.setViewport(0, 0, bw, bh);

        bloomMesh.material = threshMat;
        renderer.setRenderTarget(bloomRtA);
        renderer.render(bloomScene, postCamera);

        bloomMesh.material = blurHMat;
        renderer.setRenderTarget(bloomRtB);
        renderer.render(bloomScene, postCamera);

        bloomMesh.material = blurVMat;
        renderer.setRenderTarget(bloomRtA);
        renderer.render(bloomScene, postCamera);
      }

      renderer.setRenderTarget(null);
      const canvas = renderer.domElement;
      const outW = canvas?.width || targetSize.width;
      const outH = canvas?.height || targetSize.height;
      renderer.setViewport(0, 0, outW, outH);
      renderer.setScissorTest(false);
      renderer.clear(true, false, false);
      renderer.render(postScene, postCamera);
    },

    dispose() {
      disposeBloomTargets();
      bloomScene.remove(bloomMesh);
      bloomMesh.geometry.dispose();
      emptyBloomTex.dispose();
      postScene.remove(postMesh);
      postGeo.dispose();
      passthroughMaterial.dispose();
      rt.dispose();
      activePostMaterial = null;
    },
  };
}
