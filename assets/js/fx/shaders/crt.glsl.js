/**
 * crt.glsl.js — Canvas-only CRT post-process shader (barrel, RGB aberration,
 * scanlines, aperture-grille mask, vignette, subtle noise, <= 2% flicker).
 */

export const name = 'crt';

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

uniform sampler2D uMap;
uniform sampler2D uBloomMap;
uniform float uBloomIntensity;
uniform vec2 uResolution;
uniform float uTime;
uniform float uCurve;
uniform float uScan;
uniform float uMask;
uniform float uAberr;
uniform float uNoise;
uniform float uVignette;
uniform float uFlicker;
uniform float uStrength;
uniform float uReducedMotion;

vec2 barrel(vec2 uv, float k) {
  vec2 c = uv * 2.0 - 1.0;
  c *= 1.0 + k * dot(c, c);
  return c * 0.5 + 0.5;
}

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main() {
  float s = clamp(uStrength, 0.0, 1.0);
  vec2 cuv = barrel(vUv, uCurve * s);
  if (cuv.x < 0.0 || cuv.x > 1.0 || cuv.y < 0.0 || cuv.y > 1.0) {
    fragColor = vec4(0.0);
    return;
  }

  float ab = uAberr * s;
  vec4 sG = texture(uMap, cuv);
  if (sG.a <= 0.001) {
    fragColor = vec4(0.0);
    return;
  }
  vec4 sR = texture(uMap, vec2(cuv.x + ab, cuv.y));
  vec4 sB = texture(uMap, vec2(cuv.x - ab, cuv.y));
  float alpha = sG.a;
  vec3 col = vec3(
    sR.a > 0.001 ? sR.r : sG.r,
    sG.g,
    sB.a > 0.001 ? sB.b : sG.b
  );
  if (uBloomIntensity > 0.001) {
    col += texture(uBloomMap, cuv).rgb * uBloomIntensity;
  }

  float scan = 0.5 + 0.5 * cos(cuv.y * uResolution.y * 6.2831853);
  col *= 1.0 - (uScan * s) * scan;

  int triad = int(mod(floor(gl_FragCoord.x), 3.0));
  vec3 mask = vec3(
    triad == 0 ? 1.0 : 0.72,
    triad == 1 ? 1.0 : 0.72,
    triad == 2 ? 1.0 : 0.72
  );
  col *= mix(vec3(1.0), mask, uMask * s);

  vec2 vp = cuv * (1.0 - cuv);
  float vig = clamp(pow(16.0 * vp.x * vp.y, 0.25), 0.0, 1.0);
  col *= mix(1.0, vig, uVignette * s);

  float anim = 1.0 - uReducedMotion;
  float flk = 1.0 + sin(uTime * 9.4247) * (uFlicker * s * anim);
  float noise = (hash12(gl_FragCoord.xy + anim * floor(uTime * 12.0)) - 0.5) * (uNoise * s * anim);

  col = pow(clamp(col * flk + noise, 0.0, 1.0), vec3(1.0 / 2.2));
  fragColor = vec4(col * alpha, alpha);
}
`;

export default { name, vert, frag };
