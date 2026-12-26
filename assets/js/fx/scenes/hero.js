/**
 * hero.js — Night Arcade hero scene (TR-E2 sky/stars/grid + TR-E3 mascot/steam).
 */

import * as THREE from "../../../vendor/three/three.module.min.js";
import { createShaderMaterial, precompileScene } from "../util/renderer.js";
import { loadPixelTexture } from "../util/textures.js";
import gridShader from "../shaders/grid.glsl.js";
import starsShader from "../shaders/stars.glsl.js";
import spriteShader from "../shaders/sprite.glsl.js";

const MAX_STARS = 600;
const BASE_STARS_TIER2 = 400;
const MAX_STEAM = 10;

function createSteamTexture() {
  if (typeof document === "undefined") {
    const data = new Uint8Array(16 * 16 * 4);
    const tex = new THREE.DataTexture(data, 16, 16, THREE.RGBAFormat);
    tex.needsUpdate = true;
    return tex;
  }

  const canvas = document.createElement("canvas");
  canvas.width = 16;
  canvas.height = 16;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, 16, 16);
    ctx.fillStyle = "#ffffff";
    // Soft stepped pixel puff cluster
    const blobs = [
      [5, 6, 6, 5, 0.7],
      [4, 8, 8, 4, 0.55],
      [6, 4, 4, 4, 0.85],
      [7, 7, 5, 5, 0.65],
    ];
    for (const [x, y, w, h, a] of blobs) {
      ctx.globalAlpha = a;
      ctx.fillRect(x, y, w, h);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

function buildQuadGeometry() {
  const geo = new THREE.PlaneGeometry(1, 1);
  const aOpacity = new Float32Array(geo.attributes.position.count).fill(1.0);
  geo.setAttribute("aOpacity", new THREE.BufferAttribute(aOpacity, 1));
  return geo;
}

function buildSteamGeometry(count = MAX_STEAM) {
  const positions = new Float32Array(count * 4 * 3);
  const uvs = new Float32Array(count * 4 * 2);
  const opacities = new Float32Array(count * 4);
  const indices = [];

  for (let i = 0; i < count; i += 1) {
    const uvBase = i * 8;
    uvs[uvBase + 0] = 0;
    uvs[uvBase + 1] = 0;
    uvs[uvBase + 2] = 1;
    uvs[uvBase + 3] = 0;
    uvs[uvBase + 4] = 1;
    uvs[uvBase + 5] = 1;
    uvs[uvBase + 6] = 0;
    uvs[uvBase + 7] = 1;

    const vBase = i * 4;
    indices.push(
      vBase + 0,
      vBase + 1,
      vBase + 2,
      vBase + 0,
      vBase + 2,
      vBase + 3,
    );
  }

  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(positions, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  const opAttr = new THREE.BufferAttribute(opacities, 1);
  opAttr.setUsage(THREE.DynamicDrawUsage);

  geo.setAttribute("position", posAttr);
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute("aOpacity", opAttr);
  geo.setIndex(indices);
  return geo;
}

function buildStarsGeometry(maxCount = MAX_STARS) {
  const positions = new Float32Array(maxCount * 3);
  const seeds = new Float32Array(maxCount);
  const sizes = new Float32Array(maxCount);

  // Deterministic pseudo-random layout above horizon (y in [-0.08, 1.0])
  let s = 1337;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  for (let i = 0; i < maxCount; i += 1) {
    positions[i * 3 + 0] = rand() * 2 - 1;
    positions[i * 3 + 1] = -0.08 + rand() * 1.06;
    positions[i * 3 + 2] = 0.2 + rand() * 0.8;
    seeds[i] = rand();
    sizes[i] = rand() > 0.78 ? 2.0 : 1.0;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
  geo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  return geo;
}

export function create({ renderer, size, theme, data = {} }) {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
  camera.position.z = 5;

  let internalSize = {
    width: Math.max(1, size?.width || 480),
    height: Math.max(1, size?.height || 270),
  };
  let tier = data?.tier ?? 2;
  let particlesScale = data?.particlesScale ?? 1;
  let motion = data?.motion || "full";
  let scrollOffset = 0;
  let scrollVelocity = 0;
  let lastScrollY = typeof window !== "undefined" ? window.scrollY || 0 : 0;
  let lastScrollTime =
    typeof performance !== "undefined" ? performance.now() : 0;
  let mascotAspect = 1.2; // 1772 / 1477 fallback aspect
  let disposed = false;

  const pointerTarget = new THREE.Vector2(0, 0);
  const pointerSmooth = new THREE.Vector2(0, 0);

  // 1. Sky + Perspective Grid
  const gridUniforms = {
    uTime: { value: 0 },
    uSpeed: { value: 0.6 },
    uScrollOffset: { value: 0 },
    uHorizon: { value: 0.45 },
    uGridScale: { value: 12.0 },
    uResolution: {
      value: new THREE.Vector2(internalSize.width, internalSize.height),
    },
    uPointer: { value: pointerSmooth },
    uLineColor: { value: theme.linear.grid },
    uGlowColor: { value: theme.linear.grid },
    uBgTop: { value: theme.linear.bgDeep },
    uBgHorizon: { value: theme.linear.skyHorizon },
  };

  const gridGeo = new THREE.PlaneGeometry(2, 2);
  const gridMat = createShaderMaterial({
    name: gridShader.name,
    vert: gridShader.vert,
    frag: gridShader.frag,
    uniforms: gridUniforms,
    transparent: false,
    depthTest: false,
    depthWrite: false,
  });
  const gridMesh = new THREE.Mesh(gridGeo, gridMat);
  gridMesh.frustumCulled = false;
  gridMesh.renderOrder = 0;
  scene.add(gridMesh);

  // 2. Twinkling Starfield
  function computeStarCount() {
    const base = tier >= 3 ? MAX_STARS : BASE_STARS_TIER2;
    return Math.max(60, Math.round(base * particlesScale));
  }

  const starsUniforms = {
    uTime: { value: 0 },
    uCount: { value: computeStarCount() },
    uPointer: { value: pointerSmooth },
    uResolution: {
      value: new THREE.Vector2(internalSize.width, internalSize.height),
    },
    uColor: { value: theme.linear.text2 },
    uAccent: { value: theme.linear.accent2 },
  };

  const starsGeo = buildStarsGeometry(MAX_STARS);
  const starsMat = createShaderMaterial({
    name: starsShader.name,
    vert: starsShader.vert,
    frag: starsShader.frag,
    uniforms: starsUniforms,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const starsPoints = new THREE.Points(starsGeo, starsMat);
  starsPoints.frustumCulled = false;
  starsPoints.renderOrder = 1;
  scene.add(starsPoints);

  // 3. Mascot Billboard (TR-E3)
  const mascotFallbackTex = new THREE.DataTexture(
    new Uint8Array([0, 0, 0, 0]),
    1,
    1,
    THREE.RGBAFormat,
  );
  mascotFallbackTex.needsUpdate = true;

  const mascotUniforms = {
    uMap: { value: mascotFallbackTex },
    uRim: { value: theme.linear.accent2 },
    uTime: { value: 0 },
    uRimStrength: { value: 0.35 },
    uOpacity: { value: 1.0 },
    uTexelSize: { value: new THREE.Vector2(1 / 512, 1 / 512) },
  };

  const mascotGeo = buildQuadGeometry();
  const mascotMat = createShaderMaterial({
    name: `${spriteShader.name}-mascot`,
    vert: spriteShader.vert,
    frag: spriteShader.frag,
    uniforms: mascotUniforms,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const mascotMesh = new THREE.Mesh(mascotGeo, mascotMat);
  mascotMesh.frustumCulled = false;
  mascotMesh.renderOrder = 2;
  mascotMesh.visible = false;
  scene.add(mascotMesh);

  // 4. Merged 1-Draw-Call Steam Pool (TR-E3)
  const steamTex = createSteamTexture();
  const steamUniforms = {
    uMap: { value: steamTex },
    uRim: { value: theme.linear.accent2 },
    uTime: { value: 0 },
    uRimStrength: { value: 0.0 },
    uOpacity: { value: 0.72 },
    uTexelSize: { value: new THREE.Vector2(1 / 16, 1 / 16) },
  };

  const steamGeo = buildSteamGeometry(MAX_STEAM);
  const steamMat = createShaderMaterial({
    name: `${spriteShader.name}-steam`,
    vert: spriteShader.vert,
    frag: spriteShader.frag,
    uniforms: steamUniforms,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const steamMesh = new THREE.Mesh(steamGeo, steamMat);
  steamMesh.frustumCulled = false;
  steamMesh.renderOrder = 3;
  scene.add(steamMesh);

  const steamParticles = Array.from({ length: MAX_STEAM }, (_, i) => ({
    age: (i / MAX_STEAM) * 2.8,
    life: 2.4 + (i % 3) * 0.35,
    x0: -0.05 + ((i * 37) % 11) * 0.014,
    y0: 0.02 + (i % 2) * 0.02,
    vy: 0.14 + (i % 4) * 0.025,
    seed: i * 1.37,
    size: 0.075 + (i % 3) * 0.02,
  }));

  function updateMascotTransform(t, heroScrollProgress) {
    const safeAspect = Math.max(
      0.05,
      internalSize.width / Math.max(internalSize.height, 1),
    );
    const scaleDown = 1.0 - 0.15 * Math.max(0, Math.min(1, heroScrollProgress));
    let baseHeight = (safeAspect < 1 ? 0.56 : 0.72) * scaleDown;
    let baseWidth = (baseHeight * mascotAspect) / safeAspect;
    // Prevent horizontal clipping on narrow/tall portrait viewports while keeping exact aspect ratio
    const maxWidth = 1.72 * scaleDown;
    if (baseWidth > maxWidth) {
      baseWidth = maxWidth;
      baseHeight = (baseWidth * safeAspect) / mascotAspect;
    }

    const isReduced = motion === "reduced";
    const bobPx = isReduced
      ? 0
      : (Math.floor(t * 1.6) % 2) * (2 / Math.max(internalSize.height, 1));
    const px = isReduced
      ? 0
      : pointerSmooth.x * (3 * (2 / Math.max(internalSize.width, 1)));
    const py = isReduced
      ? 0
      : pointerSmooth.y * (3 * (2 / Math.max(internalSize.height, 1)));

    mascotMesh.scale.set(baseWidth, baseHeight, 1);
    mascotMesh.position.set(px, -0.06 + bobPx + py, 0);
  }

  function updateSteam(dt, t) {
    const isReduced = motion === "reduced";
    let activeCount = tier >= 3 ? 10 : 8;
    if (particlesScale < 0.8) activeCount = 4;
    if (isReduced) activeCount = 0;

    steamMesh.visible = activeCount > 0;
    if (activeCount === 0) return;

    const posAttr = steamGeo.attributes.position;
    const opAttr = steamGeo.attributes.aOpacity;
    const aspect = internalSize.width / Math.max(internalSize.height, 1);
    const pxStepX = 1 / Math.max(internalSize.width, 1);
    const pxStepY = 1 / Math.max(internalSize.height, 1);

    for (let i = 0; i < MAX_STEAM; i += 1) {
      const p = steamParticles[i];
      if (i >= activeCount) {
        for (let k = 0; k < 4; k += 1) {
          posAttr.setXYZ(i * 4 + k, 0, 0, -2);
          opAttr.setX(i * 4 + k, 0);
        }
        continue;
      }

      p.age += dt;
      if (p.age >= p.life) {
        p.age %= p.life;
      }

      const norm = p.age / p.life;
      const alpha =
        norm < 0.2 ? norm / 0.2 : Math.max(0, 1 - (norm - 0.2) / 0.8);
      const rawX =
        p.x0 +
        Math.sin(p.age * 3.0 + p.seed) * 0.035 +
        pointerSmooth.x * (3 * pxStepX);
      const rawY = p.y0 + p.age * p.vy + pointerSmooth.y * (3 * pxStepY);

      const cx = Math.round(rawX / pxStepX) * pxStepX;
      const cy = Math.round(rawY / pxStepY) * pxStepY;
      const hw = (p.size * (0.8 + norm * 0.5)) / Math.max(aspect, 0.05);
      const hh = p.size * (0.8 + norm * 0.5);

      const vBase = i * 4;
      posAttr.setXYZ(vBase + 0, cx - hw, cy - hh, 0);
      posAttr.setXYZ(vBase + 1, cx + hw, cy - hh, 0);
      posAttr.setXYZ(vBase + 2, cx + hw, cy + hh, 0);
      posAttr.setXYZ(vBase + 3, cx - hw, cy + hh, 0);

      for (let k = 0; k < 4; k += 1) {
        opAttr.setX(vBase + k, alpha * (0.7 + 0.3 * Math.sin(t + p.seed)));
      }
    }

    posAttr.needsUpdate = true;
    opAttr.needsUpdate = true;
  }

  let loadedMascotTex = null;
  const mascotSrc =
    data?.mascotSrc || "/assets/img/brand/mascot-tamal-512.webp";
  const ready = loadPixelTexture(mascotSrc, { filter: "linear" }).then(
    (tex) => {
      if (disposed) {
        tex.dispose();
        return;
      }
      loadedMascotTex = tex;
      mascotUniforms.uMap.value = tex;
      const imgW = tex.image?.width || 512;
      const imgH = tex.image?.height || 428;
      mascotAspect = imgW / Math.max(imgH, 1);
      mascotUniforms.uTexelSize.value.set(1 / imgW, 1 / imgH);
      mascotMesh.visible = true;
      precompileScene(renderer, scene, camera);
    },
  );

  // Precompile initial geometry/shaders immediately
  precompileScene(renderer, scene, camera);

  // Passive listeners for scroll speed & desktop pointer parallax
  const finePointer =
    typeof window !== "undefined" && typeof window.matchMedia === "function"
      ? window.matchMedia("(pointer: fine)").matches
      : false;

  const onScroll = () => {
    const now = performance.now();
    const y = window.scrollY || 0;
    const dtMs = Math.max(8, now - lastScrollTime);
    const vel = Math.abs(y - lastScrollY) / (dtMs / 1000);
    scrollVelocity = Math.max(scrollVelocity, Math.min(2400, vel));
    lastScrollY = y;
    lastScrollTime = now;
  };

  const onPointerMove = (e) => {
    if (!finePointer || motion === "reduced") return;
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    pointerTarget.set((e.clientX / w) * 2 - 1, -((e.clientY / h) * 2 - 1));
  };

  if (typeof window !== "undefined") {
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
  }

  return {
    ready,
    scene,
    camera,

    update(t, dt, heroEl = null) {
      const isReduced = motion === "reduced";
      const safeDt = Math.min(0.05, Math.max(0, dt || 0));

      if (isReduced) {
        gridUniforms.uSpeed.value = 0;
        pointerSmooth.set(0, 0);
      } else {
        scrollVelocity *= Math.exp(-safeDt * 4.5);
        const speed = 0.6 + Math.min(2.4, scrollVelocity * 0.0015);
        gridUniforms.uSpeed.value = speed;
        scrollOffset += speed * safeDt;
        gridUniforms.uScrollOffset.value = scrollOffset;
        pointerSmooth.lerp(pointerTarget, Math.min(1, safeDt * 8));
      }

      gridUniforms.uTime.value = isReduced ? 0 : t;
      starsUniforms.uTime.value = isReduced ? 0 : t;
      mascotUniforms.uTime.value = isReduced ? 0 : t;
      steamUniforms.uTime.value = isReduced ? 0 : t;

      let heroScrollProgress = 0;
      if (heroEl && typeof heroEl.getBoundingClientRect === "function") {
        const rect = heroEl.getBoundingClientRect();
        if (rect.height > 0) {
          heroScrollProgress = Math.max(
            0,
            Math.min(1, -rect.top / rect.height),
          );
        }
      }

      updateMascotTransform(isReduced ? 0 : t, heroScrollProgress);
      updateSteam(safeDt, isReduced ? 0 : t);
    },

    render(targetSize) {
      if (targetSize) {
        internalSize = { width: targetSize.width, height: targetSize.height };
        gridUniforms.uResolution.value.set(
          internalSize.width,
          internalSize.height,
        );
        starsUniforms.uResolution.value.set(
          internalSize.width,
          internalSize.height,
        );
      }
      renderer.render(scene, camera);
    },

    resize(w, h) {
      internalSize = { width: Math.max(1, w), height: Math.max(1, h) };
      gridUniforms.uResolution.value.set(
        internalSize.width,
        internalSize.height,
      );
      starsUniforms.uResolution.value.set(
        internalSize.width,
        internalSize.height,
      );
    },

    setTheme(tokens) {
      if (!tokens?.linear) return;
      gridUniforms.uLineColor.value = tokens.linear.grid;
      gridUniforms.uGlowColor.value = tokens.linear.grid;
      gridUniforms.uBgTop.value = tokens.linear.bgDeep;
      gridUniforms.uBgHorizon.value = tokens.linear.skyHorizon;
      starsUniforms.uColor.value = tokens.linear.text2;
      starsUniforms.uAccent.value = tokens.linear.accent2;
      mascotUniforms.uRim.value = tokens.linear.accent2;
      steamUniforms.uRim.value = tokens.linear.accent2;
    },

    setMotion(nextMotion) {
      motion = nextMotion === "reduced" ? "reduced" : "full";
      if (motion === "reduced") {
        pointerTarget.set(0, 0);
        pointerSmooth.set(0, 0);
      }
    },

    setParticlesScale(scale = 1, nextTier = tier) {
      particlesScale = Number.isFinite(scale) ? scale : 1;
      tier = nextTier;
      starsUniforms.uCount.value = computeStarCount();
    },

    dispose() {
      disposed = true;
      if (typeof window !== "undefined") {
        window.removeEventListener("scroll", onScroll);
        window.removeEventListener("pointermove", onPointerMove);
      }
      scene.remove(gridMesh, starsPoints, mascotMesh, steamMesh);
      gridGeo.dispose();
      gridMat.dispose();
      starsGeo.dispose();
      starsMat.dispose();
      mascotGeo.dispose();
      mascotMat.dispose();
      steamGeo.dispose();
      steamMat.dispose();
      mascotFallbackTex.dispose();
      loadedMascotTex?.dispose?.();
      steamTex.dispose();
    },
  };
}
