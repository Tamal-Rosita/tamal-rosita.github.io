/**
 * stars.glsl.js — Points starfield with 4 fps stepped twinkle and depth parallax.
 */

export const name = 'stars';

export const vert = `#version 300 es
in vec3 position;
in float aSeed;
in float aSize;

uniform float uTime;
uniform float uCount;
uniform vec2 uPointer;
uniform vec2 uResolution;

out float vSeed;
out float vAlpha;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main() {
  if (float(gl_VertexID) >= uCount) {
    vSeed = 0.0;
    vAlpha = 0.0;
    gl_PointSize = 0.0;
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }

  float stepT = floor(uTime * 4.0);
  float h = hash12(vec2(aSeed * 193.7, stepT));
  vAlpha = h < 0.33 ? 0.25 : (h < 0.72 ? 0.6 : 1.0);
  vSeed = aSeed;

  vec2 pxToNdc = vec2(2.0 / max(uResolution.x, 1.0), 2.0 / max(uResolution.y, 1.0));
  vec2 offset = uPointer * position.z * (3.0 * pxToNdc);
  gl_Position = vec4(position.xy + offset, 0.0, 1.0);
  gl_PointSize = max(1.0, aSize);
}
`;

export const frag = `#version 300 es
precision mediump float;

in float vSeed;
in float vAlpha;
out vec4 fragColor;

uniform vec3 uColor;
uniform vec3 uAccent;

void main() {
  vec3 col = mix(uColor, uAccent, step(0.85, vSeed));
  fragColor = vec4(col, vAlpha);
}
`;

export default { name, vert, frag };
