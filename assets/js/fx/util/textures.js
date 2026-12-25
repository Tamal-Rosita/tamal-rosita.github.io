/**
 * textures.js — TextureLoader wrapper and cover atlas builder enforcing explicit
 * nearest/linear filtering, sRGB color space, zero mipmaps, and zero duplicate fetches.
 */

import * as THREE from "../../../vendor/three/three.module.min.js";

/**
 * Load an image texture with explicit filtering (`'nearest'` for pixel art,
 * `'linear'` for painterly mascot/covers). Rejects cleanly on load error.
 */
export function loadPixelTexture(url, { filter = "nearest" } = {}) {
  return new Promise((resolve, reject) => {
    if (!url) {
      reject(new Error("texture-url-missing"));
      return;
    }

    const loader = new THREE.TextureLoader();
    loader.load(
      url,
      (texture) => {
        const mode =
          filter === "linear" ? THREE.LinearFilter : THREE.NearestFilter;
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.generateMipmaps = false;
        texture.minFilter = mode;
        texture.magFilter = mode;
        texture.wrapS = THREE.ClampToEdgeWrapping;
        texture.wrapT = THREE.ClampToEdgeWrapping;
        texture.needsUpdate = true;
        resolve(texture);
      },
      undefined,
      () => {
        reject(new Error(`texture-load-failed:${url}`));
      },
    );
  });
}

function paintPlaceholder(ctx, x, y, w, h) {
  if (!ctx) return;
  ctx.fillStyle = "#27183A";
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = "#402563";
  ctx.lineWidth = Math.max(1, Math.round(Math.min(w, h) * 0.02));
  ctx.strokeRect(x + 1, y + 1, Math.max(1, w - 2), Math.max(1, h - 2));
}

/**
 * Pack DOM cover `<img>` elements into a single offscreen `<canvas>` atlas
 * (`<= maxDim x maxDim`) with zero duplicate network fetches.
 *
 * @param {Iterable<HTMLImageElement>} imgEls
 * @param {{ cellW?: number, cellH?: number, maxDim?: number }} [opts]
 */
export function buildCoverAtlas(
  imgEls,
  { cellW = 320, cellH = 288, maxDim = 2048 } = {},
) {
  const imgs = Array.from(imgEls || []);
  const count = Math.max(1, imgs.length);
  const cols = Math.max(1, Math.ceil(Math.sqrt(count)));
  const rows = Math.max(1, Math.ceil(count / cols));

  const safeCellW = Math.max(1, Math.floor(Number(cellW) || 320));
  const safeCellH = Math.max(1, Math.floor(Number(cellH) || 288));
  const safeMax = Math.max(1, Math.floor(Number(maxDim) || 2048));

  const scale = Math.min(
    1,
    safeMax / (cols * safeCellW),
    safeMax / (rows * safeCellH),
  );
  const effCellW = Math.max(1, Math.floor(safeCellW * scale));
  const effCellH = Math.max(1, Math.floor(safeCellH * scale));
  const width = Math.max(1, cols * effCellW);
  const height = Math.max(1, rows * effCellH);

  let canvas = null;
  let ctx = null;
  let texture = null;

  if (
    typeof document !== "undefined" &&
    typeof document.createElement === "function"
  ) {
    canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    ctx = canvas.getContext?.("2d") || null;
    texture = new THREE.CanvasTexture(canvas);
  } else {
    const data = new Uint8Array(width * height * 4);
    texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat);
  }

  texture.minFilter = THREE.NearestFilter;
  texture.magFilter = THREE.NearestFilter;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.generateMipmaps = false;
  texture.colorSpace = THREE.SRGBColorSpace;

  let disposed = false;
  const pendingListeners = [];
  const rects = [];

  const drawCellImage = (img, x, y) => {
    if (!ctx || disposed) return;
    try {
      ctx.drawImage(img, x, y, effCellW, effCellH);
      texture.needsUpdate = true;
    } catch {
      // Ignore broken/unrenderable image elements without crashing scene.
    }
  };

  for (let i = 0; i < imgs.length; i += 1) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = col * effCellW;
    const y = row * effCellH;

    // CanvasTexture has flipY = true by default: canvas y=0 is WebGL v=1.0.
    const u0 = x / width;
    const uw = effCellW / width;
    const vh = effCellH / height;
    const v0 =
      texture.flipY === false ? y / height : 1 - (y + effCellH) / height;
    rects.push({ u0, v0, uw, vh });

    paintPlaceholder(ctx, x, y, effCellW, effCellH);

    const img = imgs[i];
    if (!img) continue;

    if (img.complete && img.naturalWidth > 0) {
      drawCellImage(img, x, y);
    } else if (typeof img.addEventListener === "function") {
      const onLoad = () => {
        if (disposed || !(img.naturalWidth > 0)) return;
        drawCellImage(img, x, y);
        if (typeof img.decode === "function") {
          img
            .decode()
            .then(() => {
              if (!disposed) {
                drawCellImage(img, x, y);
              }
            })
            .catch(() => {});
        }
      };
      img.addEventListener("load", onLoad, { once: true });
      pendingListeners.push([img, onLoad]);
    }
  }

  texture.needsUpdate = true;

  return {
    texture,
    rects,
    width,
    height,
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const [img, fn] of pendingListeners) {
        img.removeEventListener?.("load", fn);
      }
      pendingListeners.length = 0;
      texture.dispose();
    },
  };
}
