/**
 * carousel3d.js — 3D cartridge carousel scene with critically damped 60 Hz arc springs
 * and holographic foil labels (TR-E5).
 */

import * as THREE from "../../../vendor/three/three.module.min.js";
import { createShaderMaterial, precompileScene } from "../util/renderer.js";
import { buildCoverAtlas } from "../util/textures.js";
import { cssColorToLinearVec3 } from "../util/palette.js";
import foilShader from "../shaders/foil.glsl.js";

const FIXED_DT = 1 / 60;
const MAX_SUBSTEPS = 4;
const SPRING_OMEGA = 14;
const SPRING_ZETA = 1.0;

// Shell base colors mapped from assets/img/cartridges/shells-sheet.json
const CONSOLE_SHELL_HEX = {
  gameboy: "#B8A9E0",
  arcade: "#7B3FBF",
  n64: "#AEB4E8",
  pc: "#E2E6F3",
  vr: "#F4B1B1",
  generic: "#402563",
};

// Strictly quantized 4-color DMG palette for Game Boy mode
const DMG_SHELL_HEX = {
  gameboy: "#306230",
  arcade: "#0F380F",
  n64: "#306230",
  pc: "#8BAC0F",
  vr: "#0F380F",
  generic: "#306230",
};

const DAY_SHELL_HEX = {
  gameboy: "#C8C4BC",
  arcade: "#8D5CA8",
  n64: "#495287",
  pc: "#EADFD0",
  vr: "#9A3F58",
  generic: "#8C7760",
};

function clamp(v, min, max) {
  return Math.min(max, Math.max(min, v));
}

function readAttr(el, dataKey, attrName) {
  if (!el) return "";
  if (
    el.dataset &&
    dataKey in el.dataset &&
    el.dataset[dataKey] !== undefined
  ) {
    return String(el.dataset[dataKey]);
  }
  return el.getAttribute?.(attrName) || "";
}

function resolveInitialIndex(carouselEl, cardEls) {
  const fromCtrl = carouselEl?._trCarousel?.getState?.()?.index;
  if (
    Number.isInteger(fromCtrl) &&
    fromCtrl >= 0 &&
    fromCtrl < cardEls.length
  ) {
    return fromCtrl;
  }
  const domIdx = cardEls.findIndex((card) => {
    const item = card.closest?.(".tr-carousel__item");
    return (
      card.classList?.contains?.("is-selected") ||
      item?.classList?.contains?.("is-selected") ||
      Boolean(card.querySelector?.('[aria-current="true"]'))
    );
  });
  return domIdx >= 0 ? domIdx : 0;
}

function computeTarget(index, selected) {
  const d = index - selected;
  if (d === 0) {
    return { x: 0, y: 0, z: 0.6, scale: 1.25, rotY: 0 };
  }
  return {
    x: d * 1.15,
    y: 0,
    z: -Math.abs(d) * 0.45,
    scale: 1.0,
    rotY: clamp(-d * 0.436, -0.436, 0.436),
  };
}

function stepSpringAxis(axis, target, dt) {
  const a =
    SPRING_OMEGA * SPRING_OMEGA * (target - axis.val) -
    2 * SPRING_ZETA * SPRING_OMEGA * axis.vel;
  axis.vel += a * dt;
  axis.val += axis.vel * dt;
}

export function create({ renderer, size, theme, data = {} } = {}) {
  const carouselEl = data?.carouselEl || null;
  const stageEl = data?.stageEl || carouselEl || null;
  const cardEls = Array.from(
    carouselEl?.querySelectorAll?.("[data-game-card]") || [],
  );

  const scene = new THREE.Scene();
  const aspect = Math.max(
    0.25,
    (size?.width || 480) / Math.max(1, size?.height || 270),
  );
  const camera = new THREE.PerspectiveCamera(38, aspect, 0.1, 40);
  camera.position.set(0, 0.1, 4.2);
  camera.lookAt(0, 0, 0);

  const ambientLight = new THREE.AmbientLight(0xffffff, 1.7);
  const dirLight = new THREE.DirectionalLight(0xffffff, 1.3);
  dirLight.position.set(2.2, 3.0, 4.5);
  scene.add(ambientLight, dirLight);

  let motion = data?.motion === "reduced" ? "reduced" : "full";
  let disposed = false;
  let targetIdx = resolveInitialIndex(carouselEl, cardEls);
  let hoveredIdx = targetIdx;
  let accumulator = 0;

  const foilColor = new THREE.Vector3(0.6, 0.3, 0.2);
  if (theme?.linear?.accent2) {
    foilColor.copy(theme.linear.accent2);
  }

  const tiltTarget = new THREE.Vector2(0, 0);
  const tiltSmooth = new THREE.Vector2(0, 0);
  const tmpColorVec = new THREE.Vector3();

  const imgEls = cardEls.map(
    (card) =>
      card.querySelector?.(".tr-cart__img") ||
      card.querySelector?.("img") ||
      null,
  );
  const atlas = buildCoverAtlas(imgEls);

  const shellGeo = new THREE.BoxGeometry(1.0, 1.2, 0.12);
  const labelGeo = new THREE.PlaneGeometry(0.82, 0.738);

  const hitTargets = [];
  const cards = cardEls.map((cardEl, index) => {
    const consoleType =
      readAttr(cardEl, "console", "data-console") || "generic";
    const featuredAttr = readAttr(cardEl, "featured", "data-featured");
    const featured = featuredAttr === "" ? true : featuredAttr === "true";
    const rect = atlas.rects[index] || { u0: 0, v0: 0, uw: 1, vh: 1 };

    const shellMat = new THREE.MeshLambertMaterial({
      color: 0x402563,
      depthTest: true,
      depthWrite: true,
    });

    const labelUniforms = {
      uMap: { value: atlas.texture },
      uUvRect: { value: new THREE.Vector4(rect.u0, rect.v0, rect.uw, rect.vh) },
      uTilt: { value: new THREE.Vector2(0, 0) },
      uFoilColor: { value: foilColor },
      uFeatured: { value: motion === "reduced" || !featured ? 0.0 : 1.0 },
      uTime: { value: 0 },
    };

    const labelMat = createShaderMaterial({
      name: `${foilShader.name}-${index}`,
      vert: foilShader.vert,
      frag: foilShader.frag,
      uniforms: labelUniforms,
      transparent: false,
      depthTest: true,
      depthWrite: true,
    });

    const group = new THREE.Group();
    group.userData.cardIndex = index;

    const shellMesh = new THREE.Mesh(shellGeo, shellMat);
    shellMesh.userData.cardIndex = index;

    const labelMesh = new THREE.Mesh(labelGeo, labelMat);
    labelMesh.position.z = 0.061;
    labelMesh.userData.cardIndex = index;

    group.add(shellMesh, labelMesh);
    scene.add(group);
    hitTargets.push(shellMesh, labelMesh);

    const initTarget = computeTarget(index, targetIdx);
    const springs = {
      x: { val: initTarget.x, vel: 0 },
      y: { val: initTarget.y, vel: 0 },
      z: { val: initTarget.z, vel: 0 },
      scale: { val: initTarget.scale, vel: 0 },
      rotY: { val: initTarget.rotY, vel: 0 },
    };

    return {
      index,
      cardEl,
      consoleType,
      featured,
      group,
      shellMat,
      labelMat,
      labelUniforms,
      springs,
    };
  });

  function applyCardTransforms() {
    for (const card of cards) {
      const s = card.springs;
      card.group.position.set(s.x.val, s.y.val, s.z.val);
      card.group.rotation.y = s.rotY.val;
      card.group.scale.setScalar(s.scale.val);
    }
  }

  function snapSprings() {
    for (const card of cards) {
      const tgt = computeTarget(card.index, targetIdx);
      card.springs.x.val = tgt.x;
      card.springs.x.vel = 0;
      card.springs.y.val = tgt.y;
      card.springs.y.vel = 0;
      card.springs.z.val = tgt.z;
      card.springs.z.vel = 0;
      card.springs.scale.val = tgt.scale;
      card.springs.scale.vel = 0;
      card.springs.rotY.val = tgt.rotY;
      card.springs.rotY.vel = 0;
    }
    applyCardTransforms();
  }

  function stepSprings(dt) {
    for (const card of cards) {
      const tgt = computeTarget(card.index, targetIdx);
      stepSpringAxis(card.springs.x, tgt.x, dt);
      stepSpringAxis(card.springs.y, tgt.y, dt);
      stepSpringAxis(card.springs.z, tgt.z, dt);
      stepSpringAxis(card.springs.scale, tgt.scale, dt);
      stepSpringAxis(card.springs.rotY, tgt.rotY, dt);
    }
  }

  function applyTheme(tokens) {
    if (!tokens) return;
    if (tokens.linear?.accent2) {
      foilColor.copy(tokens.linear.accent2);
    }
    const mode = tokens.theme || "night";
    const paletteMap =
      mode === "dmg"
        ? DMG_SHELL_HEX
        : mode === "day"
          ? DAY_SHELL_HEX
          : CONSOLE_SHELL_HEX;

    for (const card of cards) {
      const hex = paletteMap[card.consoleType] || paletteMap.generic;
      cssColorToLinearVec3(hex, tmpColorVec);
      card.shellMat.color.setRGB(tmpColorVec.x, tmpColorVec.y, tmpColorVec.z);
    }
  }

  function syncFoilState(t) {
    const isReduced = motion === "reduced";
    for (const card of cards) {
      card.labelUniforms.uTime.value = isReduced ? 0 : t;
      card.labelUniforms.uFeatured.value =
        !isReduced && card.featured ? 1.0 : 0.0;
      if (isReduced) {
        card.labelUniforms.uTilt.value.set(0, 0);
      } else if (card.index === hoveredIdx || card.index === targetIdx) {
        card.labelUniforms.uTilt.value.copy(tiltSmooth);
      } else {
        card.labelUniforms.uTilt.value.multiplyScalar(0.82);
      }
    }
  }

  applyTheme(theme);
  snapSprings();
  precompileScene(renderer, scene, camera);

  // Sync with DOM carousel events & pointer tilt/click
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();

  const onSelect = (event) => {
    if (disposed || cards.length === 0) return;
    const idx = event?.detail?.index;
    if (!Number.isFinite(idx)) return;
    targetIdx =
      ((Math.trunc(idx) % cards.length) + cards.length) % cards.length;
    hoveredIdx = targetIdx;
    if (motion === "reduced") {
      snapSprings();
    }
  };

  const onPointerMove = (event) => {
    if (disposed || motion === "reduced") return;
    const host = stageEl || carouselEl;
    const rect = host?.getBoundingClientRect?.();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;

    const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -(((event.clientY - rect.top) / rect.height) * 2 - 1);
    tiltTarget.set(clamp(nx, -1, 1), clamp(ny, -1, 1));

    const itemEl = event.target?.closest?.(".tr-carousel__item");
    if (itemEl) {
      const idx = cards.findIndex(
        (c) => c.cardEl.closest?.(".tr-carousel__item") === itemEl,
      );
      if (idx >= 0) hoveredIdx = idx;
    } else {
      hoveredIdx = targetIdx;
    }
  };

  const onPointerLeave = () => {
    tiltTarget.set(0, 0);
    hoveredIdx = targetIdx;
  };

  const onClick = (event) => {
    if (disposed || event.defaultPrevented) return;
    // carousel.js already handles clicks inside .tr-carousel__item
    if (event.target?.closest?.(".tr-carousel__item")) return;
    const host = stageEl || carouselEl;
    const rect = host?.getBoundingClientRect?.();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;

    const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -(((event.clientY - rect.top) / rect.height) * 2 - 1);
    raycaster.setFromCamera(pointerNdc.set(nx, ny), camera);
    const hits = raycaster.intersectObjects(hitTargets, false);
    if (hits.length > 0) {
      const hitIdx = hits[0].object?.userData?.cardIndex;
      if (Number.isInteger(hitIdx) && hitIdx >= 0 && hitIdx < cards.length) {
        carouselEl?._trCarousel?.select?.(hitIdx, "pointer");
      }
    }
  };

  if (
    typeof document !== "undefined" &&
    typeof document.addEventListener === "function"
  ) {
    document.addEventListener("tr:select", onSelect);
  }
  if (carouselEl && typeof carouselEl.addEventListener === "function") {
    carouselEl.addEventListener("pointermove", onPointerMove, {
      passive: true,
    });
    carouselEl.addEventListener("pointerleave", onPointerLeave, {
      passive: true,
    });
    carouselEl.addEventListener("click", onClick);
  }

  return {
    ready: Promise.resolve(),
    scene,
    camera,

    update(t = 0, dt = 0) {
      if (disposed) return;

      if (motion === "reduced") {
        accumulator = 0;
        tiltTarget.set(0, 0);
        tiltSmooth.set(0, 0);
        snapSprings();
        for (const card of cards) {
          card.labelUniforms.uTime.value = 0;
          card.labelUniforms.uFeatured.value = 0.0;
          card.labelUniforms.uTilt.value.set(0, 0);
        }
        return;
      }

      const safeDt = Math.min(FIXED_DT * MAX_SUBSTEPS, Math.max(0, dt || 0));
      accumulator = Math.min(FIXED_DT * MAX_SUBSTEPS, accumulator + safeDt);
      let substeps = 0;
      while (accumulator >= FIXED_DT && substeps < MAX_SUBSTEPS) {
        stepSprings(FIXED_DT);
        accumulator -= FIXED_DT;
        substeps += 1;
      }
      applyCardTransforms();

      tiltSmooth.lerp(tiltTarget, Math.min(1, safeDt * 12));
      for (const card of cards) {
        card.labelUniforms.uTime.value = t;
        card.labelUniforms.uFeatured.value = card.featured ? 1.0 : 0.0;
        if (card.index === hoveredIdx || card.index === targetIdx) {
          card.labelUniforms.uTilt.value.copy(tiltSmooth);
        } else {
          card.labelUniforms.uTilt.value.multiplyScalar(0.82);
        }
      }
    },

    render(targetSize) {
      if (disposed) return;
      if (targetSize?.width > 0 && targetSize?.height > 0) {
        const nextAspect = Math.max(0.25, targetSize.width / targetSize.height);
        if (Math.abs(camera.aspect - nextAspect) > 1e-4) {
          camera.aspect = nextAspect;
          camera.updateProjectionMatrix();
        }
      }
      renderer?.render?.(scene, camera);
    },

    resize(w, h) {
      if (disposed) return;
      const nextAspect = Math.max(0.25, (w || 1) / Math.max(1, h || 1));
      if (Math.abs(camera.aspect - nextAspect) > 1e-4) {
        camera.aspect = nextAspect;
        camera.updateProjectionMatrix();
      }
    },

    setTheme(tokens) {
      applyTheme(tokens);
    },

    setMotion(nextMotion) {
      motion = nextMotion === "reduced" ? "reduced" : "full";
      if (motion === "reduced") {
        accumulator = 0;
        tiltTarget.set(0, 0);
        tiltSmooth.set(0, 0);
        snapSprings();
        syncFoilState(0);
      }
    },

    dispose() {
      if (disposed) return;
      disposed = true;
      if (
        typeof document !== "undefined" &&
        typeof document.removeEventListener === "function"
      ) {
        document.removeEventListener("tr:select", onSelect);
      }
      if (carouselEl && typeof carouselEl.removeEventListener === "function") {
        carouselEl.removeEventListener("pointermove", onPointerMove);
        carouselEl.removeEventListener("pointerleave", onPointerLeave);
        carouselEl.removeEventListener("click", onClick);
      }
      for (const card of cards) {
        scene.remove(card.group);
        card.shellMat.dispose();
        card.labelMat.dispose();
      }
      scene.remove(ambientLight, dirLight);
      shellGeo.dispose();
      labelGeo.dispose();
      atlas.dispose();
    },
  };
}
