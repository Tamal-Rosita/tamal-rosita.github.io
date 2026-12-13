/**
 * lowres-target.js — `--tr-px` art-pixel render-target pipeline + post-pass quad.
 */

import * as THREE from '../../../vendor/three/three.module.min.js';
import { createShaderMaterial } from './renderer.js';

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
export function readArtPixelSize(rootEl = typeof document !== 'undefined' ? document.documentElement : null) {
  if (!rootEl || typeof getComputedStyle !== 'function') return 4;
  const raw = getComputedStyle(rootEl).getPropertyValue('--tr-px');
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
  const w = Math.max(1, Math.floor((Math.max(1, cssW) * s) / px));
  const h = Math.max(1, Math.floor((Math.max(1, cssH) * s) / px));
  return { width: w, height: h, trPx: px, scale: s };
}

/**
 * Manage a nearest-filtered offscreen render target and full-screen post quad.
 */
export function createLowResPipeline(renderer, { type = THREE.UnsignedByteType } = {}) {
  let targetSize = { width: 1, height: 1, trPx: 4, scale: 1 };
  let activePostMaterial = null;

  const rt = new THREE.WebGLRenderTarget(1, 1, {
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    wrapS: THREE.ClampToEdgeWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
    generateMipmaps: false,
    depthBuffer: true,
    stencilBuffer: false,
    type
  });

  const passthroughMaterial = createShaderMaterial({
    name: 'passthrough',
    vert: PASSTHROUGH_VERT,
    frag: PASSTHROUGH_FRAG,
    uniforms: {
      uMap: { value: rt.texture }
    },
    transparent: false,
    depthTest: false,
    depthWrite: false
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
    if (mat?.uniforms?.uResolution?.value?.set) {
      mat.uniforms.uResolution.value.set(targetSize.width, targetSize.height);
    }
  }

  return {
    resize(cssW, cssH, scale = 1, trPx = readArtPixelSize()) {
      const next = computeInternalSize(cssW, cssH, { trPx, scale });
      targetSize = next;
      if (rt.width !== next.width || rt.height !== next.height) {
        rt.setSize(next.width, next.height);
      }
      syncPostMap(activePostMaterial || passthroughMaterial);
      return targetSize;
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
      postScene.remove(postMesh);
      postGeo.dispose();
      passthroughMaterial.dispose();
      rt.dispose();
      activePostMaterial = null;
    }
  };
}
