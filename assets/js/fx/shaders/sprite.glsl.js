/**
 * sprite.glsl.js — Alpha-blended billboard / steam sprite shader with optional
 * 4-tap alpha edge rim highlight tinted by theme `--tr-accent-2`.
 */

export const name = 'sprite';

export const vert = `#version 300 es
in vec3 position;
in vec2 uv;
in float aOpacity;

uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;

out vec2 vUv;
out float vOpacity;

void main() {
  vUv = uv;
  vOpacity = aOpacity;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const frag = `#version 300 es
precision mediump float;

in vec2 vUv;
in float vOpacity;
out vec4 fragColor;

uniform sampler2D uMap;
uniform vec3 uRim;
uniform float uTime;
uniform float uRimStrength;
uniform float uOpacity;
uniform vec2 uTexelSize;

void main() {
  vec4 tex = texture(uMap, vUv);
  float aR = texture(uMap, clamp(vUv + vec2(uTexelSize.x, 0.0), 0.0, 1.0)).a;
  float aL = texture(uMap, clamp(vUv - vec2(uTexelSize.x, 0.0), 0.0, 1.0)).a;
  float aU = texture(uMap, clamp(vUv + vec2(0.0, uTexelSize.y), 0.0, 1.0)).a;
  float aD = texture(uMap, clamp(vUv - vec2(0.0, uTexelSize.y), 0.0, 1.0)).a;

  float edge = clamp(abs(aR - aL) + abs(aU - aD), 0.0, 1.0);
  float pulse = 0.85 + 0.15 * sin(uTime * 2.0);
  vec3 col = tex.rgb + uRim * (edge * uRimStrength * pulse * tex.a);
  fragColor = vec4(col, tex.a * uOpacity * vOpacity);
}
`;

export default { name, vert, frag };
