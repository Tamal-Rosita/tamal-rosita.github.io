#!/usr/bin/env node
/**
 * test-fx.mjs — Unit tests for vendored three.js, FX utilities, GLSL3 shaders,
 * and the performance governor (TR-E1..E4, TR-E7).
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

test('vendored three@0.187.0 files exist, import cleanly, and satisfy <= 200 KB gz budget', async () => {
  const vendorDir = path.join(ROOT, 'assets/vendor/three');
  const modPath = path.join(vendorDir, 'three.module.min.js');
  const corePath = path.join(vendorDir, 'three.core.js');
  const licensePath = path.join(vendorDir, 'LICENSE');
  const versionPath = path.join(vendorDir, 'VERSION.md');

  for (const p of [modPath, corePath, licensePath, versionPath]) {
    assert.ok(fs.existsSync(p), `Missing vendor file: ${p}`);
  }

  const modGz = zlib.gzipSync(fs.readFileSync(modPath)).length;
  const coreGz = zlib.gzipSync(fs.readFileSync(corePath)).length;
  assert.ok(modGz <= 200 * 1024, `three.module.min.js gz ${modGz} > 200 KB`);
  assert.ok(coreGz <= 200 * 1024, `three.core.js gz ${coreGz} > 200 KB`);
  assert.ok(modGz + coreGz <= 200 * 1024, `Combined three gz ${modGz + coreGz} > 200 KB`);

  const THREE = await import('../assets/vendor/three/three.module.min.js');
  assert.equal(typeof THREE.WebGLRenderer, 'function');
  assert.equal(typeof THREE.RawShaderMaterial, 'function');
  assert.equal(typeof THREE.Vector3, 'function');
});

test('lowres-target computeInternalSize scales CSS pixels by --tr-px and scale', async () => {
  const { computeInternalSize } = await import('../assets/js/fx/util/lowres-target.js');
  assert.deepEqual(computeInternalSize(1920, 1080, { trPx: 4, scale: 1 }), {
    width: 480,
    height: 270,
    trPx: 4,
    scale: 1
  });
  assert.deepEqual(computeInternalSize(360, 740, { trPx: 2, scale: 0.75 }), {
    width: 135,
    height: 277,
    trPx: 2,
    scale: 0.75
  });
  assert.deepEqual(computeInternalSize(1, 1, { trPx: 8, scale: 0.5 }), {
    width: 1,
    height: 1,
    trPx: 8,
    scale: 0.5
  });
});

test('palette cssColorToLinearVec3 converts sRGB hex & rgb() into linear RGB accurately', async () => {
  const { cssColorToLinearVec3, readThemeTokens } = await import('../assets/js/fx/util/palette.js');
  const v = cssColorToLinearVec3('#FFFFFF');
  assert.ok(Math.abs(v.x - 1) < 1e-4 && Math.abs(v.y - 1) < 1e-4 && Math.abs(v.z - 1) < 1e-4);

  const black = cssColorToLinearVec3('rgb(0, 0, 0)');
  assert.equal(black.x, 0);
  assert.equal(black.y, 0);
  assert.equal(black.z, 0);

  // Night #1C0D2F -> linear values are much darker than sRGB linear ratio due to gamma 2.4
  const night = cssColorToLinearVec3('#1C0D2F');
  assert.ok(night.x > 0.01 && night.x < 0.02);
  assert.ok(night.z > 0.025 && night.z < 0.04);

  const dmgTokens = readThemeTokens({ dataset: { theme: 'dmg' } });
  assert.equal(dmgTokens.theme, 'dmg');
  assert.equal(dmgTokens.ditherLevels, 4);
  assert.equal(dmgTokens.css.bg, '#0F380F');
});

test('all GLSL3 shader modules export { name, vert, frag } with #version 300 es and zero hex literals', async () => {
  const files = ['grid.glsl.js', 'stars.glsl.js', 'sprite.glsl.js', 'crt.glsl.js', 'dither.glsl.js'];
  for (const file of files) {
    const mod = await import(`../assets/js/fx/shaders/${file}`);
    const shader = mod.default || mod;
    assert.ok(typeof shader.name === 'string' && shader.name.length > 0, `${file} missing name`);
    assert.match(shader.vert, /^#version 300 es/m, `${file} vert missing #version 300 es`);
    assert.match(shader.frag, /^#version 300 es/m, `${file} frag missing #version 300 es`);
    assert.match(shader.frag, /precision\s+mediump\s+float;/, `${file} frag missing precision`);
    assert.doesNotMatch(shader.frag, /#[0-9a-fA-F]{3,6}/, `${file} frag must not hardcode hex colors`);
  }
});

test('governor steps down 4->3->2->1->0 on sustained >22ms EMA and triggers fxOff at 0', async () => {
  const { createGovernor } = await import('../assets/js/fx/governor.js');

  const store = new Map();
  const mockStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v))
  };

  const applied = [];
  let fxOffReason = null;

  const gov = createGovernor({
    initialTier: 3,
    isOverridden: false,
    storage: mockStorage,
    startTimeMs: 0,
    onApplyLevel: (cfg) => applied.push(cfg.level),
    onFxOff: (reason) => {
      fxOffReason = reason;
    }
  });

  assert.equal(gov.getLevel(), 4);

  // Warm-up (< 1000ms) must not change level
  gov.recordFrame(30, 500);
  assert.equal(gov.getLevel(), 4);

  // Feed slow frames across 3 windows each for 4->3, 3->2, 2->1, 1->0
  let now = 1500;
  for (let step = 0; step < 12; step += 1) {
    for (let f = 0; f < 40; f += 1) {
      now += 150;
      gov.recordFrame(32, now);
    }
  }

  assert.deepEqual(applied, [3, 2, 1]);
  assert.equal(gov.getLevel(), 0);
  assert.equal(fxOffReason, 'perf');
  assert.equal(mockStorage.getItem('tr.fx.governorLevel'), '0');
});

test('governor locks downgrade when overridden and ignores blocked storage', async () => {
  const { createGovernor } = await import('../assets/js/fx/governor.js');

  const throwingStorage = {
    getItem() {
      throw new Error('SecurityError');
    },
    setItem() {
      throw new Error('SecurityError');
    }
  };

  const applied = [];
  const gov = createGovernor({
    initialTier: 2,
    isOverridden: true,
    storage: throwingStorage,
    startTimeMs: 0,
    onApplyLevel: (cfg) => applied.push(cfg.level)
  });

  assert.equal(gov.getLevel(), 3);
  let now = 1500;
  for (let i = 0; i < 200; i += 1) {
    now += 150;
    gov.recordFrame(45, now);
  }
  assert.equal(gov.getLevel(), 3);
  assert.deepEqual(applied, []);

  // Single step-up on headroom when not overridden
  const govUp = createGovernor({
    initialTier: 2,
    isOverridden: false,
    storage: throwingStorage,
    startTimeMs: 0
  });
  assert.equal(govUp.getLevel(), 3); // capped at maxLevel 3 for tier 2
});

test('dither.glsl.js satisfies TR-E6 ALU-only GLSL3 contract and uniforms', async () => {
  const mod = await import('../assets/js/fx/shaders/dither.glsl.js');
  const shader = mod.default || mod;
  assert.equal(shader.name, 'dither');
  assert.match(shader.vert, /^#version 300 es/m);
  assert.match(shader.frag, /^#version 300 es/m);
  assert.match(shader.frag, /precision\s+mediump\s+float;/);
  assert.doesNotMatch(shader.frag, /#[0-9a-fA-F]{3,6}/);
  assert.doesNotMatch(shader.frag, /\bdiscard\b/);
  assert.doesNotMatch(shader.frag, /\btexture\s*\(/);
  assert.doesNotMatch(shader.frag, /\b(for|while)\s*\(/);

  for (const uniformDecl of [
    /uniform\s+float\s+uTime\s*;/,
    /uniform\s+float\s+uScroll\s*;/,
    /uniform\s+float\s+uLevels\s*;/,
    /uniform\s+vec2\s+uResolution\s*;/,
    /uniform\s+vec3\s+uPalette\s*\[\s*6\s*\]\s*;/
  ]) {
    assert.match(shader.frag, uniformDecl, `Missing uniform ${uniformDecl}`);
  }
  assert.match(shader.frag, /BAYER\s*\[\s*16\s*\]/);
  assert.match(shader.frag, /\bvnoise\s*\(/);
});

test('palette.js builds exact ditherPalette and ditherLevels across night, dmg, and day', async () => {
  const { createPaletteBridge, cssColorToLinearVec3 } = await import('../assets/js/fx/util/palette.js');

  const root = { dataset: { theme: 'dmg' } };
  const bridge = createPaletteBridge(null, root);
  try {
    assert.equal(bridge.tokens.ditherLevels, 4);
    assert.equal(bridge.tokens.ditherPalette.length, 6);
    const expectedDmg = ['#0F380F', '#306230', '#8BAC0F', '#9BBC0F'].map((hex) =>
      cssColorToLinearVec3(hex)
    );
    for (let i = 0; i < 4; i += 1) {
      assert.ok(bridge.tokens.ditherPalette[i].distanceTo(expectedDmg[i]) < 1e-6);
    }

    root.dataset.theme = 'night';
    const night = bridge.refresh();
    assert.equal(night.ditherLevels, 5);
    assert.equal(night.ditherPalette.length, 6);

    root.dataset.theme = 'day';
    const day = bridge.refresh();
    assert.equal(day.ditherLevels, 4);
    assert.equal(day.ditherPalette.length, 6);
  } finally {
    bridge.dispose();
  }
});

test('bg-dither.js updates uniforms in-place, tracks scroll/reduced-motion, and disposes cleanly', async () => {
  const { createPaletteBridge } = await import('../assets/js/fx/util/palette.js');
  const { create: createBgDither } = await import('../assets/js/fx/scenes/bg-dither.js');

  const prevWindow = globalThis.window;
  const listeners = new Map();
  const mockWindow = {
    scrollY: 400,
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn);
    },
    dispatch(type) {
      for (const fn of listeners.get(type) || []) fn();
    }
  };
  globalThis.window = mockWindow;

  const root = { dataset: { theme: 'night' } };
  const bridge = createPaletteBridge(null, root);

  try {
    const bg = createBgDither({
      renderer: null,
      size: { width: 320, height: 200 },
      theme: bridge.tokens,
      data: { motion: 'full' }
    });
    await bg.ready;

    assert.equal(bg.camera.isOrthographicCamera, true);
    assert.equal(bg.scene.children.length, 1);

    const uniforms = bg.scene.children[0].material.uniforms;
    const paletteRefs = uniforms.uPalette.value.slice();
    assert.equal(uniforms.uLevels.value, 5);
    assert.ok(Math.abs(uniforms.uScroll.value - 400 * 0.0005) < 1e-9);
    assert.equal(uniforms.uResolution.value.x, 320);
    assert.equal(uniforms.uResolution.value.y, 200);

    mockWindow.scrollY = 1200;
    mockWindow.dispatch('scroll');
    bg.update(3.25, 0.016);
    assert.equal(uniforms.uTime.value, 3.25);
    assert.ok(Math.abs(uniforms.uScroll.value - 1200 * 0.0005) < 1e-9);

    bg.resize(90, 185);
    assert.equal(uniforms.uResolution.value.x, 90);
    assert.equal(uniforms.uResolution.value.y, 185);

    root.dataset.theme = 'dmg';
    bridge.refresh();
    bg.setTheme(bridge.tokens);
    assert.equal(uniforms.uLevels.value, 4);
    for (let i = 0; i < 6; i += 1) {
      assert.equal(uniforms.uPalette.value[i], paletteRefs[i], 'uPalette vectors must be mutated in-place');
      assert.ok(uniforms.uPalette.value[i].distanceTo(bridge.tokens.ditherPalette[i]) < 1e-6);
    }

    bg.setMotion('reduced');
    mockWindow.scrollY = 2400;
    mockWindow.dispatch('scroll');
    bg.update(5.0, 0.016);
    assert.equal(uniforms.uTime.value, 0);
    assert.equal(uniforms.uScroll.value, 0);

    assert.equal(listeners.get('scroll')?.size || 0, 1);
    bg.dispose();
    assert.equal(listeners.get('scroll')?.size || 0, 0);
    assert.equal(bg.scene.children.length, 0);
  } finally {
    bridge.dispose();
    globalThis.window = prevWindow;
  }
});
