/**
 * renderer.js — Shared WebGL2 renderer, GLSL3 RawShaderMaterial helper,
 * shader compile error reporting, and scene precompilation.
 */

import * as THREE from "../../../vendor/three/three.module.min.js";

const VERSION_DIRECTIVE_RE = /^\s*#version\s+300\s+es\s*\r?\n/;

/**
 * Create a WebGL2-backed THREE.WebGLRenderer configured for crisp low-res rendering.
 * Throws `new Error('webgl2-unavailable')` if WebGL2 cannot be acquired.
 */
export function createRenderer({ canvas, tier = 2 }) {
  if (!canvas || typeof canvas.getContext !== "function") {
    throw new Error("webgl2-unavailable");
  }

  const powerPreference = tier >= 3 ? "high-performance" : "low-power";
  const contextAttrs = {
    antialias: false,
    alpha: true,
    depth: true,
    stencil: false,
    powerPreference,
    preserveDrawingBuffer: false,
  };

  let context = null;
  try {
    context = canvas.getContext("webgl2", contextAttrs);
  } catch {
    context = null;
  }

  if (!context) {
    throw new Error("webgl2-unavailable");
  }

  const renderer = new THREE.WebGLRenderer({
    canvas,
    context,
    antialias: false,
    alpha: true,
    powerPreference,
    preserveDrawingBuffer: false,
  });

  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.autoClear = false;
  renderer.debug.checkShaderErrors = true;

  return renderer;
}

/**
 * Strip leading `#version 300 es` (handled by `THREE.GLSL3`) and wrap as `RawShaderMaterial`.
 */
export function createShaderMaterial({
  name = "unnamed",
  vert,
  frag,
  uniforms = {},
  transparent = false,
  depthTest = false,
  depthWrite = false,
  blending = THREE.NormalBlending,
  side = THREE.FrontSide,
}) {
  const cleanVert = String(vert || "").replace(VERSION_DIRECTIVE_RE, "");
  const cleanFrag = String(frag || "").replace(VERSION_DIRECTIVE_RE, "");

  const material = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: cleanVert,
    fragmentShader: cleanFrag,
    uniforms,
    transparent,
    depthTest,
    depthWrite,
    blending,
    side,
  });
  material.name = name;
  return material;
}

/**
 * Attach a once-per-failure shader compile error handler naming the exact shader.
 */
export function attachShaderErrorHandler(renderer, onError) {
  if (!renderer?.debug) return () => {};
  const reported = new Set();

  renderer.debug.onShaderError = (gl, _program, glVS, glFS) => {
    const vsSrc = gl.getShaderSource(glVS) || "";
    const fsSrc = gl.getShaderSource(glFS) || "";
    const match =
      fsSrc.match(/#define\s+SHADER_NAME\s+([^\s\r\n]+)/) ||
      vsSrc.match(/#define\s+SHADER_NAME\s+([^\s\r\n]+)/);
    const shaderName = match ? match[1] : "unknown";

    const vsLog = gl.getShaderInfoLog(glVS) || "";
    const fsLog = gl.getShaderInfoLog(glFS) || "";
    const log =
      [vsLog.trim(), fsLog.trim()].filter(Boolean).join("\n") ||
      "Shader compile error";

    if (!reported.has(shaderName)) {
      reported.add(shaderName);
      console.error('[TR-FX] Shader error in "%s":', shaderName, log);
    }

    onError?.({ reason: `shader:${shaderName}`, shaderName, log });
  };

  return () => {
    if (renderer?.debug) {
      renderer.debug.onShaderError = null;
    }
  };
}

/**
 * Eagerly compile scene programs before first frame hides `[data-fx-fallback]`.
 */
export function precompileScene(renderer, scene, camera) {
  if (!renderer || !scene || !camera) return;
  renderer.compile(scene, camera);
}
