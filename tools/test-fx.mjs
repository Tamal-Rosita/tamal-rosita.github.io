#!/usr/bin/env node
/**
 * test-fx.mjs — Unit tests for vendored three.js, FX utilities, GLSL3 shaders,
 * and the performance governor (TR-E1..E4, TR-E7).
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");

test("vendored three@0.187.0 files exist, import cleanly, and satisfy <= 200 KB gz budget", async () => {
  const vendorDir = path.join(ROOT, "assets/vendor/three");
  const modPath = path.join(vendorDir, "three.module.min.js");
  const corePath = path.join(vendorDir, "three.core.js");
  const licensePath = path.join(vendorDir, "LICENSE");
  const versionPath = path.join(vendorDir, "VERSION.md");

  for (const p of [modPath, corePath, licensePath, versionPath]) {
    assert.ok(fs.existsSync(p), `Missing vendor file: ${p}`);
  }

  const modGz = zlib.gzipSync(fs.readFileSync(modPath)).length;
  const coreGz = zlib.gzipSync(fs.readFileSync(corePath)).length;
  assert.ok(modGz <= 200 * 1024, `three.module.min.js gz ${modGz} > 200 KB`);
  assert.ok(coreGz <= 200 * 1024, `three.core.js gz ${coreGz} > 200 KB`);
  assert.ok(
    modGz + coreGz <= 200 * 1024,
    `Combined three gz ${modGz + coreGz} > 200 KB`,
  );

  const THREE = await import("../assets/vendor/three/three.module.min.js");
  assert.equal(typeof THREE.WebGLRenderer, "function");
  assert.equal(typeof THREE.RawShaderMaterial, "function");
  assert.equal(typeof THREE.Vector3, "function");
});

test("lowres-target computeInternalSize scales CSS pixels by --tr-px and scale", async () => {
  const { computeInternalSize } =
    await import("../assets/js/fx/util/lowres-target.js");
  assert.deepEqual(computeInternalSize(1920, 1080, { trPx: 4, scale: 1 }), {
    width: 480,
    height: 270,
    trPx: 4,
    scale: 1,
  });
  assert.deepEqual(computeInternalSize(360, 740, { trPx: 2, scale: 0.75 }), {
    width: 135,
    height: 277,
    trPx: 2,
    scale: 0.75,
  });
  assert.deepEqual(computeInternalSize(1, 1, { trPx: 8, scale: 0.5 }), {
    width: 1,
    height: 1,
    trPx: 8,
    scale: 0.5,
  });

  // Tier 3 (scale: 2) caps uniformly to preserve viewport aspect ratio on portrait & non-16:9 screens
  const portraitT3 = computeInternalSize(1080, 1920, { trPx: 2, scale: 2 });
  assert.deepEqual(portraitT3, { width: 720, height: 1280, trPx: 2, scale: 2 });
  assert.ok(Math.abs(portraitT3.width / portraitT3.height - 1080 / 1920) < 0.01);

  const tallT3 = computeInternalSize(800, 1600, { trPx: 2, scale: 2 });
  assert.ok(Math.abs(tallT3.width / tallT3.height - 800 / 1600) < 0.01);

  const wide16x10T3 = computeInternalSize(1440, 900, { trPx: 2, scale: 2 });
  assert.deepEqual(wide16x10T3, { width: 1152, height: 720, trPx: 2, scale: 2 });
  assert.ok(Math.abs(wide16x10T3.width / wide16x10T3.height - 1440 / 900) < 0.01);
});

test("palette cssColorToLinearVec3 converts sRGB hex & rgb() into linear RGB accurately", async () => {
  const { cssColorToLinearVec3, readThemeTokens } =
    await import("../assets/js/fx/util/palette.js");
  const v = cssColorToLinearVec3("#FFFFFF");
  assert.ok(
    Math.abs(v.x - 1) < 1e-4 &&
      Math.abs(v.y - 1) < 1e-4 &&
      Math.abs(v.z - 1) < 1e-4,
  );

  const black = cssColorToLinearVec3("rgb(0, 0, 0)");
  assert.equal(black.x, 0);
  assert.equal(black.y, 0);
  assert.equal(black.z, 0);

  // Night #1C0D2F -> linear values are much darker than sRGB linear ratio due to gamma 2.4
  const night = cssColorToLinearVec3("#1C0D2F");
  assert.ok(night.x > 0.01 && night.x < 0.02);
  assert.ok(night.z > 0.025 && night.z < 0.04);

  const dmgTokens = readThemeTokens({ dataset: { theme: "dmg" } });
  assert.equal(dmgTokens.theme, "dmg");
  assert.equal(dmgTokens.ditherLevels, 4);
  assert.equal(dmgTokens.css.bg, "#0F380F");
});

test("all GLSL3 shader modules export { name, vert, frag } with #version 300 es and zero hex literals", async () => {
  const files = [
    "grid.glsl.js",
    "stars.glsl.js",
    "sprite.glsl.js",
    "crt.glsl.js",
    "dither.glsl.js",
    "foil.glsl.js",
  ];
  for (const file of files) {
    const mod = await import(`../assets/js/fx/shaders/${file}`);
    const shader = mod.default || mod;
    assert.ok(
      typeof shader.name === "string" && shader.name.length > 0,
      `${file} missing name`,
    );
    assert.match(
      shader.vert,
      /^#version 300 es/m,
      `${file} vert missing #version 300 es`,
    );
    assert.match(
      shader.frag,
      /^#version 300 es/m,
      `${file} frag missing #version 300 es`,
    );
    assert.match(
      shader.frag,
      /precision\s+mediump\s+float;/,
      `${file} frag missing precision`,
    );
    assert.doesNotMatch(
      shader.frag,
      /#[0-9a-fA-F]{3,6}/,
      `${file} frag must not hardcode hex colors`,
    );
  }
});

test("governor steps down 4->3->2->1->0 on sustained >22ms EMA and triggers fxOff at 0", async () => {
  const { createGovernor } = await import("../assets/js/fx/governor.js");

  const store = new Map();
  const mockStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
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
    },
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
  assert.equal(fxOffReason, "perf");
  assert.equal(mockStorage.getItem("tr.fx.governorLevel"), "0");
});

test("governor locks downgrade when overridden and ignores blocked storage", async () => {
  const { createGovernor } = await import("../assets/js/fx/governor.js");

  const throwingStorage = {
    getItem() {
      throw new Error("SecurityError");
    },
    setItem() {
      throw new Error("SecurityError");
    },
  };

  const applied = [];
  const gov = createGovernor({
    initialTier: 2,
    isOverridden: true,
    storage: throwingStorage,
    startTimeMs: 0,
    onApplyLevel: (cfg) => applied.push(cfg.level),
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
    startTimeMs: 0,
  });
  assert.equal(govUp.getLevel(), 3); // capped at maxLevel 3 for tier 2

  // Live Tier 2 <-> Tier 3 switching keeps identical pixel scale (1) while toggling bloom
  const { LEVELS } = await import("../assets/js/fx/governor.js");
  assert.equal(LEVELS[4].scale, LEVELS[3].scale);
  assert.equal(LEVELS[4].bloom, true);
  assert.equal(LEVELS[3].bloom, false);
  const switchedTo3 = gov.setTargetTier(3, true);
  assert.equal(gov.getLevel(), 4);
  assert.equal(switchedTo3.bloom, true);
  const switchedTo2 = gov.setTargetTier(2, true);
  assert.equal(gov.getLevel(), 3);
  assert.equal(switchedTo2.bloom, false);
});

test("dither.glsl.js satisfies TR-E6 ALU-only GLSL3 contract and uniforms", async () => {
  const mod = await import("../assets/js/fx/shaders/dither.glsl.js");
  const shader = mod.default || mod;
  assert.equal(shader.name, "dither");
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
    /uniform\s+vec3\s+uPalette\s*\[\s*6\s*\]\s*;/,
  ]) {
    assert.match(shader.frag, uniformDecl, `Missing uniform ${uniformDecl}`);
  }
  assert.match(shader.frag, /BAYER\s*\[\s*16\s*\]/);
  assert.match(shader.frag, /\bvnoise\s*\(/);
});

test("palette.js builds exact ditherPalette and ditherLevels across night, dmg, and day", async () => {
  const { createPaletteBridge, cssColorToLinearVec3 } =
    await import("../assets/js/fx/util/palette.js");

  const root = { dataset: { theme: "dmg" } };
  const bridge = createPaletteBridge(null, root);
  try {
    assert.equal(bridge.tokens.ditherLevels, 4);
    assert.equal(bridge.tokens.ditherPalette.length, 6);
    const expectedDmg = ["#0F380F", "#306230", "#8BAC0F", "#9BBC0F"].map(
      (hex) => cssColorToLinearVec3(hex),
    );
    for (let i = 0; i < 4; i += 1) {
      assert.ok(
        bridge.tokens.ditherPalette[i].distanceTo(expectedDmg[i]) < 1e-6,
      );
    }

    root.dataset.theme = "night";
    const night = bridge.refresh();
    assert.equal(night.ditherLevels, 5);
    assert.equal(night.ditherPalette.length, 6);

    root.dataset.theme = "day";
    const day = bridge.refresh();
    assert.equal(day.ditherLevels, 4);
    assert.equal(day.ditherPalette.length, 6);
  } finally {
    bridge.dispose();
  }
});

test("bg-dither.js updates uniforms in-place, tracks scroll/reduced-motion, and disposes cleanly", async () => {
  const { createPaletteBridge } =
    await import("../assets/js/fx/util/palette.js");
  const { create: createBgDither } =
    await import("../assets/js/fx/scenes/bg-dither.js");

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
    },
  };
  globalThis.window = mockWindow;

  const root = { dataset: { theme: "night" } };
  const bridge = createPaletteBridge(null, root);

  try {
    const bg = createBgDither({
      renderer: null,
      size: { width: 320, height: 200 },
      theme: bridge.tokens,
      data: { motion: "full" },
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
    mockWindow.dispatch("scroll");
    bg.update(3.25, 0.016);
    assert.equal(uniforms.uTime.value, 3.25);
    assert.ok(Math.abs(uniforms.uScroll.value - 1200 * 0.0005) < 1e-9);

    bg.resize(90, 185);
    assert.equal(uniforms.uResolution.value.x, 90);
    assert.equal(uniforms.uResolution.value.y, 185);

    root.dataset.theme = "dmg";
    bridge.refresh();
    bg.setTheme(bridge.tokens);
    assert.equal(uniforms.uLevels.value, 4);
    for (let i = 0; i < 6; i += 1) {
      assert.equal(
        uniforms.uPalette.value[i],
        paletteRefs[i],
        "uPalette vectors must be mutated in-place",
      );
      assert.ok(
        uniforms.uPalette.value[i].distanceTo(bridge.tokens.ditherPalette[i]) <
          1e-6,
      );
    }

    bg.setMotion("reduced");
    mockWindow.scrollY = 2400;
    mockWindow.dispatch("scroll");
    bg.update(5.0, 0.016);
    assert.equal(uniforms.uTime.value, 0);
    assert.equal(uniforms.uScroll.value, 0);

    assert.equal(listeners.get("scroll")?.size || 0, 1);
    bg.dispose();
    assert.equal(listeners.get("scroll")?.size || 0, 0);
    assert.equal(bg.scene.children.length, 0);
  } finally {
    bridge.dispose();
    globalThis.window = prevWindow;
  }
});

test("foil.glsl.js exports RawShaderMaterial GLSL3 contract with required uniforms and zero hex", async () => {
  const mod = await import("../assets/js/fx/shaders/foil.glsl.js");
  const shader = mod.default || mod;
  assert.equal(shader.name, "foil");
  assert.match(shader.vert, /^#version 300 es/m);
  assert.match(shader.vert, /uniform\s+mat4\s+modelViewMatrix\s*;/);
  assert.match(shader.vert, /uniform\s+mat4\s+projectionMatrix\s*;/);
  assert.match(shader.frag, /^#version 300 es/m);
  assert.match(shader.frag, /precision\s+mediump\s+float;/);
  assert.doesNotMatch(shader.frag, /#[0-9a-fA-F]{3,6}/);
  assert.doesNotMatch(shader.frag, /\bdiscard\b/);

  for (const decl of [
    /uniform\s+sampler2D\s+uMap\s*;/,
    /uniform\s+vec4\s+uUvRect\s*;/,
    /uniform\s+vec2\s+uTilt\s*;/,
    /uniform\s+vec3\s+uFoilColor\s*;/,
    /uniform\s+float\s+uFeatured\s*;/,
    /uniform\s+float\s+uTime\s*;/,
  ]) {
    assert.match(shader.frag, decl, `Missing uniform ${decl}`);
  }
});

test("buildCoverAtlas caps dimensions <= 2048x2048 and paints lazy images with zero extra fetches", async () => {
  const THREE = await import("../assets/vendor/three/three.module.min.js");
  const { buildCoverAtlas } = await import("../assets/js/fx/util/textures.js");

  const prevDoc = globalThis.document;
  const drawn = [];
  const makeMockCanvas = () => ({
    width: 0,
    height: 0,
    getContext() {
      return {
        fillStyle: "",
        strokeStyle: "",
        lineWidth: 1,
        fillRect() {},
        strokeRect() {},
        drawImage(img, x, y, w, h) {
          drawn.push({ img, x, y, w, h });
        },
      };
    },
  });

  globalThis.document = {
    createElement(tag) {
      return tag === "canvas" ? makeMockCanvas() : {};
    },
  };

  try {
    const makeImg = (complete) => {
      const listeners = new Map();
      return {
        complete,
        naturalWidth: complete ? 320 : 0,
        addEventListener(type, fn) {
          if (!listeners.has(type)) listeners.set(type, new Set());
          listeners.get(type).add(fn);
        },
        removeEventListener(type, fn) {
          listeners.get(type)?.delete(fn);
        },
        _fireLoad() {
          this.complete = true;
          this.naturalWidth = 320;
          for (const fn of Array.from(listeners.get("load") || [])) {
            listeners.get("load").delete(fn);
            fn();
          }
        },
        _listenerCount(type) {
          return listeners.get(type)?.size || 0;
        },
      };
    };

    const imgs = [makeImg(true), makeImg(false), makeImg(false)];
    const atlas = buildCoverAtlas(imgs);
    assert.ok(atlas.width <= 2048 && atlas.height <= 2048);
    assert.equal(atlas.texture.minFilter, THREE.NearestFilter);
    assert.equal(atlas.texture.magFilter, THREE.NearestFilter);
    assert.equal(atlas.texture.generateMipmaps, false);
    assert.equal(atlas.texture.colorSpace, THREE.SRGBColorSpace);
    assert.equal(atlas.rects.length, 3);
    // FlipY=true: row 0 sits at top of canvas => v0 = 1 - cellH/height = 0.5 for 2x2 grid
    assert.ok(Math.abs(atlas.rects[0].v0 - 0.5) < 1e-6);
    assert.equal(drawn.length, 1);
    assert.equal(imgs[1]._listenerCount("load"), 1);
    assert.equal(imgs[2]._listenerCount("load"), 1);

    // Lazy load of img[1] draws into its cell without creating any new Image/request
    imgs[1]._fireLoad();
    assert.equal(drawn.length, 2);
    assert.equal(drawn[1].img, imgs[1]);

    // dispose() cleans up remaining pending load listener on img[2]
    atlas.dispose();
    assert.equal(imgs[2]._listenerCount("load"), 0);

    // Large count (60 covers) downscales uniformly to stay <= 2048x2048
    const many = Array.from({ length: 60 }, () => makeImg(true));
    const bigAtlas = buildCoverAtlas(many);
    assert.ok(bigAtlas.width <= 2048, `width ${bigAtlas.width} > 2048`);
    assert.ok(bigAtlas.height <= 2048, `height ${bigAtlas.height} > 2048`);
    bigAtlas.dispose();
  } finally {
    globalThis.document = prevDoc;
  }
});

test("carousel3d.js runs critically damped 60 Hz springs (zero overshoot), snaps in reduced motion, and disposes cleanly", async () => {
  const { createPaletteBridge, cssColorToLinearVec3 } =
    await import("../assets/js/fx/util/palette.js");
  const { create: createCarousel3d } =
    await import("../assets/js/fx/scenes/carousel3d.js");

  const prevDoc = globalThis.document;
  const docEmitter = new EventTarget();
  const docListeners = new Map();

  globalThis.document = {
    addEventListener(type, fn) {
      if (!docListeners.has(type)) docListeners.set(type, new Set());
      docListeners.get(type).add(fn);
      docEmitter.addEventListener(type, fn);
    },
    removeEventListener(type, fn) {
      docListeners.get(type)?.delete(fn);
      docEmitter.removeEventListener(type, fn);
    },
    dispatchEvent(ev) {
      return docEmitter.dispatchEvent(ev);
    },
    createElement(tag) {
      if (tag === "canvas") {
        return {
          width: 0,
          height: 0,
          getContext: () => ({
            fillStyle: "",
            strokeStyle: "",
            lineWidth: 1,
            fillRect() {},
            strokeRect() {},
            drawImage() {},
          }),
        };
      }
      return {};
    },
  };

  const makeCard = (index, consoleType, featured) => {
    const itemListeners = new Map();
    const img = {
      complete: true,
      naturalWidth: 320,
      addEventListener() {},
      removeEventListener() {},
    };
    const card = {
      dataset: {
        slug: `game-${index}`,
        console: consoleType,
        featured: String(featured),
      },
      classList: { contains: (c) => index === 0 && c === "is-selected" },
      closest: (sel) => (sel === ".tr-carousel__item" ? item : null),
      querySelector: (sel) => {
        if (sel === ".tr-cart__img" || sel === "img") return img;
        return null;
      },
    };
    const item = {
      classList: { contains: (c) => index === 0 && c === "is-selected" },
      addEventListener(type, fn) {
        if (!itemListeners.has(type)) itemListeners.set(type, new Set());
        itemListeners.get(type).add(fn);
      },
    };
    return card;
  };

  const cards = [
    makeCard(0, "gameboy", true),
    makeCard(1, "arcade", false),
    makeCard(2, "pc", true),
  ];

  const carouselListeners = new Map();
  let selectedCalls = 0;
  const carouselEl = {
    _trCarousel: {
      getState: () => ({ index: 0, count: 3, slug: "game-0" }),
      select: () => {
        selectedCalls += 1;
      },
    },
    querySelectorAll: (sel) => (sel === "[data-game-card]" ? cards : []),
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 320 }),
    addEventListener(type, fn) {
      if (!carouselListeners.has(type)) carouselListeners.set(type, new Set());
      carouselListeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      carouselListeners.get(type)?.delete(fn);
    },
    dispatchEvent(type, ev) {
      for (const fn of carouselListeners.get(type) || []) fn(ev);
    },
  };

  const bridge = createPaletteBridge(null, { dataset: { theme: "night" } });

  try {
    const c3d = createCarousel3d({
      renderer: null,
      size: { width: 800, height: 320 },
      theme: bridge.tokens,
      data: { carouselEl, stageEl: carouselEl, motion: "full" },
    });
    await c3d.ready;

    assert.equal(c3d.camera.isPerspectiveCamera, true);
    const groups = c3d.scene.children.filter((obj) => obj.isGroup);
    assert.equal(groups.length, 3);
    assert.ok(Math.abs(groups[0].position.z - 0.6) < 1e-6);
    assert.ok(Math.abs(groups[0].scale.x - 1.25) < 1e-6);
    assert.ok(Math.abs(groups[1].position.x - 1.15) < 1e-6);

    // Click inside .tr-carousel__item must NOT trigger duplicate select()
    carouselEl.dispatchEvent("click", {
      defaultPrevented: false,
      clientX: 400,
      clientY: 160,
      target: { closest: (sel) => (sel === ".tr-carousel__item" ? {} : null) },
    });
    assert.equal(selectedCalls, 0);

    // Select card 1 via tr:select -> card 1 moves monotonically from x=1.15 to x=0 with zero overshoot
    const ev = new Event("tr:select");
    ev.detail = { index: 1, slug: "game-1", source: "key" };
    globalThis.document.dispatchEvent(ev);

    let minX = groups[1].position.x;
    for (let step = 0; step < 90; step += 1) {
      c3d.update((step + 1) / 60, 1 / 60);
      const x = groups[1].position.x;
      assert.ok(x >= -1e-4, `Spring overshot past 0: x=${x}`);
      if (x < minX) minX = x;
    }
    assert.ok(
      Math.abs(groups[1].position.x) < 1e-3,
      `Did not converge to 0: ${groups[1].position.x}`,
    );
    assert.ok(Math.abs(groups[1].scale.x - 1.25) < 1e-3);

    // DMG theme quantizes shell colors strictly to 4 DMG greens
    const dmgBridge = createPaletteBridge(null, { dataset: { theme: "dmg" } });
    c3d.setTheme(dmgBridge.tokens);
    const dmgPalette = ["#0F380F", "#306230", "#8BAC0F", "#9BBC0F"].map((h) =>
      cssColorToLinearVec3(h),
    );
    for (const g of groups) {
      const col = g.children[0].material.color;
      const matchesDmg = dmgPalette.some(
        (v) => Math.hypot(col.r - v.x, col.g - v.y, col.b - v.z) < 1e-4,
      );
      assert.ok(matchesDmg, "DMG shell color must match 4-color DMG palette");
    }
    dmgBridge.dispose();

    // Reduced motion snaps instantaneously and zeroes foil uFeatured
    c3d.setMotion("reduced");
    const ev2 = new Event("tr:select");
    ev2.detail = { index: 2, slug: "game-2", source: "key" };
    globalThis.document.dispatchEvent(ev2);
    c3d.update(1.0, 1 / 60);
    assert.ok(Math.abs(groups[2].position.x - 0) < 1e-6);
    assert.ok(Math.abs(groups[2].position.z - 0.6) < 1e-6);
    assert.ok(Math.abs(groups[2].scale.x - 1.25) < 1e-6);
    assert.equal(groups[0].children[1].material.uniforms.uFeatured.value, 0);

    c3d.dispose();
    assert.equal(docListeners.get("tr:select")?.size || 0, 0);
    assert.equal(carouselListeners.get("pointermove")?.size || 0, 0);
    assert.equal(carouselListeners.get("click")?.size || 0, 0);
    assert.equal(c3d.scene.children.length, 0);
  } finally {
    bridge.dispose();
    globalThis.document = prevDoc;
  }
});
