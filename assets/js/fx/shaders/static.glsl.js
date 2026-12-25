/**
 * static.glsl.js — Optional <=250ms TV channel-change static burst shader (TR-E8).
 */

export const name = 'static';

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

uniform float uProgress;
uniform float uTime;
uniform vec2 uResolution;
uniform vec3 uColor;
uniform vec3 uAccent;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main() {
  float p = clamp(uProgress, 0.0, 1.0);
  float env = sin(p * 3.14159265);
  float tear = sin(vUv.y * 90.0 + uTime * 30.0) * 0.08 * env;
  vec2 uv = vec2(vUv.x + tear, vUv.y);
  float snow = hash12(floor(uv * max(uResolution, vec2(1.0))) + floor(uTime * 60.0));
  float flash = exp(-abs(vUv.y - 0.5) * 14.0) * env;
  vec3 col = mix(uColor * (0.35 + snow * 0.65), uAccent, clamp(flash * 0.6, 0.0, 1.0));
  col += vec3(flash * 0.5);
  float alpha = clamp(env * 0.92, 0.0, 1.0);
  vec3 srgb = pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2));
  fragColor = vec4(srgb * alpha, alpha);
}
`;

export default { name, vert, frag };
