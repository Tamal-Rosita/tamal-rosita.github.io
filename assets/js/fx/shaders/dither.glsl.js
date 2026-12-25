/**
 * dither.glsl.js — 4x4 Bayer ordered-dither palette-mapped sub-page backdrop.
 * ALU-only GLSL3 fragment shader; palette colors come from linear-RGB uniforms.
 */

export const name = "dither";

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
uniform float uScroll;
uniform float uLevels;
uniform vec2 uResolution;
uniform vec3 uPalette[6];

const float BAYER[16] = float[16](
   0.0 / 16.0,  8.0 / 16.0,  2.0 / 16.0, 10.0 / 16.0,
  12.0 / 16.0,  4.0 / 16.0, 14.0 / 16.0,  6.0 / 16.0,
   3.0 / 16.0, 11.0 / 16.0,  1.0 / 16.0,  9.0 / 16.0,
  15.0 / 16.0,  7.0 / 16.0, 13.0 / 16.0,  5.0 / 16.0
);

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5453);
  float b = fract(sin(dot(i + vec2(1.0, 0.0), vec2(127.1, 311.7))) * 43758.5453);
  float c = fract(sin(dot(i + vec2(0.0, 1.0), vec2(127.1, 311.7))) * 43758.5453);
  float d = fract(sin(dot(i + vec2(1.0, 1.0), vec2(127.1, 311.7))) * 43758.5453);
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

void main() {
  vec2 p = vUv * vec2(3.5, 2.5) + vec2(uTime * 0.06, -uScroll * 0.35);
  float val = clamp(
    vnoise(p) * 0.65 + vnoise(p * 2.1 + vec2(1.7, uTime * 0.04)) * 0.35,
    0.0,
    1.0
  );
  ivec2 px = ivec2(mod(floor(gl_FragCoord.xy), 4.0));
  float bayer = BAYER[px.y * 4 + px.x] - 0.5;
  float maxIdx = clamp(uLevels - 1.0, 1.0, 5.0);
  int idx = int(floor(clamp(val * maxIdx + bayer * 0.85, 0.0, maxIdx) + 0.5));
  vec3 col = uPalette[0];
  if (idx == 1) col = uPalette[1];
  else if (idx == 2) col = uPalette[2];
  else if (idx == 3) col = uPalette[3];
  else if (idx == 4) col = uPalette[4];
  else if (idx >= 5) col = uPalette[5];
  fragColor = vec4(col, 1.0);
}
`;

export default { name, vert, frag };
