/**
 * bloom.glsl.js — Separable 5-tap Gaussian bloom shaders for Tier 3 (TR-E9).
 * Zero dynamic loops; soft-knee luminance threshold + horizontal/vertical blur.
 */

const VERT = `#version 300 es
in vec3 position;
in vec2 uv;
out vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

export const threshold = {
  name: "bloom-threshold",
  vert: VERT,
  frag: `#version 300 es
precision mediump float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uMap;
uniform float uThreshold;

void main() {
  vec4 tex = texture(uMap, vUv);
  float luma = dot(tex.rgb, vec3(0.2126, 0.7152, 0.0722));
  float knee = smoothstep(uThreshold - 0.12, uThreshold + 0.12, luma);
  fragColor = vec4(tex.rgb * knee * tex.a, tex.a);
}
`,
};

export const blur = {
  name: "bloom-blur",
  vert: VERT,
  frag: `#version 300 es
precision mediump float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uMap;
uniform vec2 uTexelSize;
uniform vec2 uDirection;

void main() {
  vec2 stepUv = uTexelSize * uDirection;
  vec3 sum = texture(uMap, vUv).rgb * 0.227027;
  sum += texture(uMap, vUv + stepUv * 1.0).rgb * 0.1945946;
  sum += texture(uMap, vUv - stepUv * 1.0).rgb * 0.1945946;
  sum += texture(uMap, vUv + stepUv * 2.0).rgb * 0.1216216;
  sum += texture(uMap, vUv - stepUv * 2.0).rgb * 0.1216216;
  sum += texture(uMap, vUv + stepUv * 3.0).rgb * 0.054054;
  sum += texture(uMap, vUv - stepUv * 3.0).rgb * 0.054054;
  sum += texture(uMap, vUv + stepUv * 4.0).rgb * 0.016216;
  sum += texture(uMap, vUv - stepUv * 4.0).rgb * 0.016216;
  fragColor = vec4(sum, 1.0);
}
`,
};

export default { threshold, blur };
