/**
 * foil.glsl.js — Cartridge label sampler + holographic foil sheen for featured games (TR-E5).
 */

export const name = "foil";

export const vert = `#version 300 es
in vec3 position;
in vec2 uv;

uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;

out vec2 vUv;

void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const frag = `#version 300 es
precision mediump float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uMap;
uniform vec4 uUvRect;
uniform vec2 uTilt;
uniform vec3 uFoilColor;
uniform float uFeatured;
uniform float uTime;

vec3 hueBand(float h) {
  vec3 p = abs(fract(vec3(h) + vec3(0.0, 0.6667, 0.3333)) * 6.0 - 3.0);
  return clamp(p - 1.0, 0.0, 1.0);
}

void main() {
  vec2 safeUv = clamp(vUv, vec2(0.002), vec2(0.998));
  vec3 base = texture(uMap, uUvRect.xy + safeUv * uUvRect.zw).rgb;
  vec2 dir = normalize(vec2(1.0, 0.7) + uTilt * 0.5);
  float angle = dot(vUv - 0.5, dir);
  float phase = uTilt.x * 0.8 + uTilt.y * 0.5 + sin(uTime * 0.7) * 0.04;
  float band = smoothstep(0.18, 0.0, abs(fract(angle * 1.5 + phase) - 0.5));
  vec3 sheen = mix(uFoilColor, hueBand(angle + phase * 0.6), 0.55);
  float strength = clamp(0.16 + length(uTilt) * 0.4, 0.0, 0.55);
  fragColor = vec4(base + sheen * band * strength * uFeatured, 1.0);
}
`;

export default { name, vert, frag };
