/**
 * grid.glsl.js — Sky gradient, horizon glow, and infinite perspective synthwave grid.
 * ALU-only fragment shader; colors come from linear-RGB theme uniforms.
 */

export const name = "grid";

export const vert = `#version 300 es
in vec3 position;
in vec2 uv;
out vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

export const frag = `#version 300 es
precision mediump float;

in vec2 vUv;
out vec4 fragColor;

uniform float uTime;
uniform float uSpeed;
uniform float uScrollOffset;
uniform float uHorizon;
uniform float uGridScale;
uniform vec2 uResolution;
uniform vec2 uPointer;
uniform vec3 uLineColor;
uniform vec3 uGlowColor;
uniform vec3 uBgTop;
uniform vec3 uBgHorizon;

void main() {
  vec2 uv = vUv;
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  float h = uHorizon + uPointer.y * 0.008;

  if (uv.y >= h) {
    float skyT = clamp((uv.y - h) / max(1.0 - h, 0.001), 0.0, 1.0);
    vec3 sky = mix(uBgHorizon, uBgTop, pow(skyT, 0.75));
    float dx = (uv.x - 0.5 - uPointer.x * 0.015) * aspect;
    float dy = (uv.y - h) / 0.40;
    float glow = exp(-3.5 * (dx * dx + dy * dy)) * 0.35;
    fragColor = vec4(sky + uGlowColor * glow, 1.0);
    return;
  }

  float depth = max(h - uv.y, 0.0015);
  float z = 0.35 / depth;
  float x = ((uv.x - 0.5 - uPointer.x * 0.025) * aspect) * z;
  vec2 coord = vec2(x, z + uScrollOffset) * (uGridScale * 0.1);
  vec2 fw = max(fwidth(coord), vec2(0.0001));
  vec2 gridDist = abs(fract(coord - 0.5) - 0.5) / fw;
  float line = 1.0 - min(min(gridDist.x, gridDist.y), 1.0);
  float fade = smoothstep(0.0, 0.18, depth);
  float hGlow = exp(-depth * 7.0) * 0.35;
  vec3 floorBase = mix(uBgTop, uBgHorizon, clamp(1.0 - depth * 2.0, 0.0, 1.0));
  fragColor = vec4(floorBase + uGlowColor * hGlow + uLineColor * line * fade, 1.0);
}
`;

export default { name, vert, frag };
