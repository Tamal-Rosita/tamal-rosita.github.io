#!/usr/bin/env node
/**
 * TR-F5 — Backgrounds & Hero Static Pre-Render Generator (Tier 0/1 fallback).
 *
 * Generates:
 *   - E-01 Hero static fallback set:
 *       assets/img/hero/hero-static-{1920,960,480,540x960}.{webp,avif}
 *   - E-02 Tileable starfield:
 *       assets/img/bg/starfield-tile.png
 *       assets/img/bg/starfield-tile-f2.png
 *   - E-03 Grid horizon strip:
 *       assets/img/bg/grid-horizon.{webp,png}
 *   - E-04 4x4 Bayer ordered-dither pattern tiles + base64 data URIs:
 *       assets/img/bg/dither-{night,dmg,day}.png
 *       tools/palettes/dither-datauris.json
 *   - E-06 Tier 1 parallax layers:
 *       assets/img/hero/parallax-{far-stars,mid-sparkles,near-dust}.png
 *
 * Usage:
 *   node tools/render-hero-static.mjs
 *   node tools/render-hero-static.mjs --from-webgl [--url http://127.0.0.1:4000]
 *
 * Equivalent CSS gradient stops for Tier 0/1 sub-banners (E-03):
 *   background:
 *     linear-gradient(180deg, #150E28 0%, #2A1245 55%, #1C0D2F 100%),
 *     radial-gradient(ellipse 80% 40% at 50% 55%, rgb(123 63 191 / 0.35), transparent 70%);
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const HERO_DIR = path.join(ROOT, "assets/img/hero");
const BG_DIR = path.join(ROOT, "assets/img/bg");
const PALETTES_DIR = path.join(ROOT, "tools/palettes");
const MASCOT_SRC = path.join(ROOT, "assets/img/brand/mascot-tamal-1024.png");

const NIGHT_PALETTE = path.join(PALETTES_DIR, "night.png");
const DMG_PALETTE = path.join(PALETTES_DIR, "dmg.png");
const DAY_PALETTE = path.join(PALETTES_DIR, "day.png");

// Night Arcade palette colors
const C = {
  void900: [0x15, 0x0e, 0x28],
  night800: [0x1c, 0x0d, 0x2f],
  panel700: [0x27, 0x18, 0x3a],
  skyHorizon: [0x2a, 0x12, 0x45],
  grid500: [0x7b, 0x3f, 0xbf],
  ink50: [0xfe, 0xfe, 0xfc],
  lilac300: [0xb8, 0xa9, 0xe0],
  plate300: [0xae, 0xb4, 0xe8],
  husk400: [0xd1, 0x95, 0x74],
  coral400: [0xe7, 0x88, 0x89],
  dmg0: [0x0f, 0x38, 0x0f],
  dmg1: [0x30, 0x62, 0x30],
  dayBg: [0xf6, 0xee, 0xe3],
  daySurf: [0xea, 0xdf, 0xd0],
};

function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function blendPixel(buf, idx, r, g, b, alpha) {
  const a = clamp(alpha, 0, 1);
  if (a <= 0) return;
  const inv = 1 - a;
  buf[idx] = Math.round(buf[idx] * inv + r * a);
  buf[idx + 1] = Math.round(buf[idx + 1] * inv + g * a);
  buf[idx + 2] = Math.round(buf[idx + 2] * inv + b * a);
}

function setPixel(buf, w, h, x, y, [r, g, b], a = 255) {
  if (x < 0 || x >= w || y < 0 || y >= h) return;
  const idx = (y * w + x) * 4;
  if (a >= 255) {
    buf[idx] = r;
    buf[idx + 1] = g;
    buf[idx + 2] = b;
    buf[idx + 3] = 255;
  } else {
    blendPixel(buf, idx, r, g, b, a / 255);
    buf[idx + 3] = Math.max(buf[idx + 3], a);
  }
}

function fillRect(buf, w, h, x0, y0, rw, rh, rgb, a = 255) {
  for (let dy = 0; dy < rh; dy++) {
    for (let dx = 0; dx < rw; dx++) {
      setPixel(buf, w, h, x0 + dx, y0 + dy, rgb, a);
    }
  }
}

function setWrappedPixel(buf, size, x, y, [r, g, b], a = 255) {
  const wx = ((x % size) + size) % size;
  const wy = ((y % size) + size) % size;
  const idx = (wy * size + wx) * 4;
  buf[idx] = r;
  buf[idx + 1] = g;
  buf[idx + 2] = b;
  buf[idx + 3] = a;
}

function drawWrappedCross(buf, size, cx, cy, rgb, armLen = 1) {
  setWrappedPixel(buf, size, cx, cy, rgb, 255);
  for (let d = 1; d <= armLen; d++) {
    setWrappedPixel(buf, size, cx - d, cy, rgb, 255);
    setWrappedPixel(buf, size, cx + d, cy, rgb, 255);
    setWrappedPixel(buf, size, cx, cy - d, rgb, 255);
    setWrappedPixel(buf, size, cx, cy + d, rgb, 255);
  }
}

/**
 * Draw an anti-aliased line segment onto an RGBA buffer with alpha blending.
 */
function drawLine(buf, w, h, x0, y0, x1, y1, rgb, thickness, alpha) {
  const minX = Math.max(0, Math.floor(Math.min(x0, x1) - thickness - 1));
  const maxX = Math.min(w - 1, Math.ceil(Math.max(x0, x1) + thickness + 1));
  const minY = Math.max(0, Math.floor(Math.min(y0, y1) - thickness - 1));
  const maxY = Math.min(h - 1, Math.ceil(Math.max(y0, y1) + thickness + 1));

  const dx = x1 - x0;
  const dy = y1 - y0;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return;

  const half = thickness * 0.5;
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const px = x + 0.5 - x0;
      const py = y + 0.5 - y0;
      const t = clamp((px * dx + py * dy) / lenSq, 0, 1);
      const cx = x0 + t * dx;
      const cy = y0 + t * dy;
      const dist = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      if (dist <= half + 0.8) {
        const edge = clamp(half + 0.8 - dist, 0, 1);
        const idx = (y * w + x) * 4;
        blendPixel(buf, idx, rgb[0], rgb[1], rgb[2], alpha * edge);
      }
    }
  }
}

/**
 * Render the hero background buffer (without mascot) at target dimensions.
 */
function renderHeroBackground(
  w,
  h,
  { artPx, mascotCx, mascotCy, mascotRx, mascotRy, seed },
) {
  const buf = Buffer.alloc(w * h * 4);
  const horizonY = Math.round(h * 0.55);
  const rand = mulberry32(seed);

  // 1. Sky + floor base gradient + horizon glow + warm mascot halo + vignette
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      let r, g, b;

      if (y <= horizonY) {
        const t = y / Math.max(1, horizonY);
        const smoothT = t * t * (3 - 2 * t);
        r = lerp(C.void900[0], C.skyHorizon[0], smoothT);
        g = lerp(C.void900[1], C.skyHorizon[1], smoothT);
        b = lerp(C.void900[2], C.skyHorizon[2], smoothT);
      } else {
        const t = (y - horizonY) / Math.max(1, h - horizonY);
        r = lerp(C.skyHorizon[0] * 0.82, C.void900[0], Math.pow(t, 0.75));
        g = lerp(C.skyHorizon[1] * 0.82, C.void900[1], Math.pow(t, 0.75));
        b = lerp(C.skyHorizon[2] * 0.82, C.void900[2], Math.pow(t, 0.75));
      }

      buf[idx] = Math.round(r);
      buf[idx + 1] = Math.round(g);
      buf[idx + 2] = Math.round(b);
      buf[idx + 3] = 255;

      // Horizon radial glow (#7B3FBF at 35% alpha)
      const hdx = (x - w * 0.5) / (w * 0.62);
      const hdy = (y - horizonY) / (h * 0.22);
      const hd = Math.hypot(hdx, hdy);
      if (hd < 1) {
        const glow = Math.pow(1 - hd, 2.1) * 0.35;
        blendPixel(buf, idx, C.grid500[0], C.grid500[1], C.grid500[2], glow);
      }

      // Warm rim halo behind mascot (#D19574 at ~25% alpha)
      const mdx = (x - mascotCx) / mascotRx;
      const mdy = (y - mascotCy) / mascotRy;
      const md = Math.hypot(mdx, mdy);
      if (md < 1) {
        const halo = Math.pow(1 - md, 2.2) * 0.26;
        blendPixel(buf, idx, C.husk400[0], C.husk400[1], C.husk400[2], halo);
      }
    }
  }

  // 2. Pixel starfield in upper 55% sky band (snapped to artPx grid)
  const cols = Math.floor(w / artPx);
  const skyRows = Math.floor((horizonY - artPx * 2) / artPx);
  const starCount = Math.round(cols * skyRows * 0.0085);
  const starPalette = [
    C.ink50,
    C.lilac300,
    C.plate300,
    C.ink50,
    C.lilac300,
    C.husk400,
  ];

  for (let i = 0; i < starCount; i++) {
    const gx = Math.floor(rand() * cols);
    const gy = Math.floor(rand() * skyRows);
    const px = gx * artPx;
    const py = gy * artPx;
    // Fade probability near horizon glow
    const skyRatio = py / horizonY;
    if (skyRatio > 0.82 && rand() < 0.65) continue;

    const col = starPalette[Math.floor(rand() * starPalette.length)];
    const brightness = 0.45 + rand() * 0.55;
    const alpha = Math.round(brightness * 255);
    const isSparkle = rand() < 0.12 && gy > 1 && gx > 1 && gx < cols - 2;

    if (isSparkle) {
      fillRect(buf, w, h, px, py, artPx, artPx, C.ink50, 255);
      fillRect(buf, w, h, px - artPx, py, artPx, artPx, C.lilac300, 175);
      fillRect(buf, w, h, px + artPx, py, artPx, artPx, C.lilac300, 175);
      fillRect(buf, w, h, px, py - artPx, artPx, artPx, C.lilac300, 175);
      fillRect(buf, w, h, px, py + artPx, artPx, artPx, C.lilac300, 175);
    } else {
      fillRect(buf, w, h, px, py, artPx, artPx, col, alpha);
    }
  }

  // 3. Synthwave perspective horizon grid (horizon at 55% height)
  const floorH = h - horizonY;
  const vanishX = w * 0.5;
  const vanishY = horizonY - floorH * 0.06;

  // Horizon bright baseline
  fillRect(
    buf,
    w,
    h,
    0,
    horizonY,
    w,
    Math.max(2, Math.round(artPx * 0.6)),
    C.grid500,
    235,
  );

  // Horizontal perspective-spaced lines
  const hLines = 12;
  for (let i = 1; i <= hLines; i++) {
    const t = i / hLines;
    const y = Math.round(horizonY + Math.pow(t, 2.15) * floorH);
    if (y >= h) continue;
    const thickness = Math.max(1.2, artPx * 0.45 * (0.55 + t * 0.65));
    const alpha = 0.35 + t * 0.45;
    drawLine(buf, w, h, 0, y, w, y, C.grid500, thickness, alpha);
  }

  // Converging perspective rays
  const rayCount = w >= h ? 18 : 10;
  const spread = w * 2.1;
  for (let i = -rayCount; i <= rayCount; i++) {
    const bx = vanishX + (i / rayCount) * spread;
    // Intersect ray from (vanishX, vanishY) -> (bx, h) with y = horizonY
    const tHoriz = (horizonY - vanishY) / (h - vanishY);
    const hx = vanishX + (bx - vanishX) * tHoriz;
    const distNorm = Math.min(1, Math.abs(i) / (rayCount * 0.85));
    const alpha = (1 - distNorm * 0.45) * 0.68;
    const thickness = Math.max(1.2, artPx * 0.45);
    drawLine(buf, w, h, hx, horizonY, bx, h, C.grid500, thickness, alpha);
  }

  // 4. Subtle CRT vignette + gentle scanline texture (<= 3% luminance modulation)
  for (let y = 0; y < h; y++) {
    const scanFactor = y % artPx === 0 ? 0.96 : 1.0;
    const ny = (y / h - 0.5) * 2;
    for (let x = 0; x < w; x++) {
      const nx = (x / w - 0.5) * 2;
      const r2 = nx * nx * 0.85 + ny * ny;
      const vig = clamp(1 - Math.max(0, r2 - 0.55) * 0.36, 0.58, 1);
      const factor = vig * scanFactor;
      const idx = (y * w + x) * 4;
      buf[idx] = Math.round(buf[idx] * factor);
      buf[idx + 1] = Math.round(buf[idx + 1] * factor);
      buf[idx + 2] = Math.round(buf[idx + 2] * factor);
    }
  }

  return buf;
}

async function encodeWithBudget(
  sharpInput,
  { format, outPath, maxBytes, startQuality, minQuality = 28 },
) {
  let q = startQuality;
  let bestBuf = null;

  while (q >= minQuality) {
    const pipeline = sharpInput.clone();
    const buf =
      format === "webp"
        ? await pipeline.webp({ quality: q, effort: 6 }).toBuffer()
        : await pipeline.avif({ quality: q, effort: 5 }).toBuffer();

    bestBuf = buf;
    if (buf.length <= maxBytes) {
      fs.writeFileSync(outPath, buf);
      return { bytes: buf.length, quality: q };
    }
    q -= 4;
  }

  // Final fallback via avifenc if sharp AVIF didn't hit budget
  if (format === "avif") {
    const tmpPng = `${outPath}.tmp.png`;
    await sharpInput.clone().png().toFile(tmpPng);
    let aq = 46;
    while (aq >= 20) {
      execFileSync("avifenc", [
        "-q",
        String(aq),
        "--speed",
        "4",
        tmpPng,
        outPath,
      ]);
      const sz = fs.statSync(outPath).size;
      if (sz <= maxBytes) {
        fs.unlinkSync(tmpPng);
        return { bytes: sz, quality: aq };
      }
      aq -= 4;
    }
    fs.unlinkSync(tmpPng);
  }

  fs.writeFileSync(outPath, bestBuf);
  throw new Error(
    `Budget exceeded for ${outPath}: ${bestBuf.length} B > ${maxBytes} B`,
  );
}

async function generateHeroStatic() {
  fs.mkdirSync(HERO_DIR, { recursive: true });
  if (!fs.existsSync(MASCOT_SRC)) {
    throw new Error(`Missing mascot source: ${MASCOT_SRC}`);
  }

  const mascotMeta = await sharp(MASCOT_SRC).metadata();
  const aspect = mascotMeta.height / mascotMeta.width;

  // 1. Landscape 1920x1080 master composition
  const landW = 1920;
  const landH = 1080;
  const landMascotW = 900;
  const landMascotH = Math.round(landMascotW * aspect);
  const landMascotLeft = Math.round((landW - landMascotW) / 2);
  const landMascotTop = Math.round(landH * 0.37);

  const landBg = renderHeroBackground(landW, landH, {
    artPx: 4,
    mascotCx: landW * 0.5,
    mascotCy: landMascotTop + landMascotH * 0.52,
    mascotRx: landMascotW * 0.68,
    mascotRy: landMascotH * 0.72,
    seed: 0x7a3a1051,
  });

  const landMascotBuf = await sharp(MASCOT_SRC)
    .resize(landMascotW, landMascotH, { kernel: sharp.kernel.lanczos3 })
    .toBuffer();

  const landComposedBuf = await sharp(landBg, {
    raw: { width: landW, height: landH, channels: 4 },
  })
    .composite([
      { input: landMascotBuf, left: landMascotLeft, top: landMascotTop },
    ])
    .raw()
    .toBuffer();

  const landMaster = sharp(landComposedBuf, {
    raw: { width: landW, height: landH, channels: 4 },
  });

  const landscapeTargets = [
    {
      w: 1920,
      h: 1080,
      name: "hero-static-1920",
      webpMax: 81920,
      avifMax: 61440,
      webpQ: 80,
      avifQ: 50,
    },
    {
      w: 960,
      h: 540,
      name: "hero-static-960",
      webpMax: 46080,
      avifMax: 35840,
      webpQ: 80,
      avifQ: 50,
    },
    {
      w: 480,
      h: 270,
      name: "hero-static-480",
      webpMax: 20480,
      avifMax: 16384,
      webpQ: 80,
      avifQ: 50,
    },
  ];

  const results = [];
  for (const t of landscapeTargets) {
    const resized =
      t.w === landW
        ? landMaster.clone()
        : landMaster
            .clone()
            .resize(t.w, t.h, { kernel: sharp.kernel.lanczos3 });

    const webpRes = await encodeWithBudget(resized, {
      format: "webp",
      outPath: path.join(HERO_DIR, `${t.name}.webp`),
      maxBytes: t.webpMax,
      startQuality: t.webpQ,
    });
    const avifRes = await encodeWithBudget(resized, {
      format: "avif",
      outPath: path.join(HERO_DIR, `${t.name}.avif`),
      maxBytes: t.avifMax,
      startQuality: t.avifQ,
    });
    results.push(
      {
        file: `assets/img/hero/${t.name}.webp`,
        dims: `${t.w}x${t.h}`,
        ...webpRes,
      },
      {
        file: `assets/img/hero/${t.name}.avif`,
        dims: `${t.w}x${t.h}`,
        ...avifRes,
      },
    );
  }

  // 2. Portrait 540x960 composition
  const portW = 540;
  const portH = 960;
  const portMascotW = 440;
  const portMascotH = Math.round(portMascotW * aspect);
  const portMascotLeft = Math.round((portW - portMascotW) / 2);
  const portMascotTop = Math.round(portH * 0.45);

  const portBg = renderHeroBackground(portW, portH, {
    artPx: 2,
    mascotCx: portW * 0.5,
    mascotCy: portMascotTop + portMascotH * 0.52,
    mascotRx: portMascotW * 0.72,
    mascotRy: portMascotH * 0.78,
    seed: 0x7a3a1052,
  });

  const portMascotBuf = await sharp(MASCOT_SRC)
    .resize(portMascotW, portMascotH, { kernel: sharp.kernel.lanczos3 })
    .toBuffer();

  const portComposedBuf = await sharp(portBg, {
    raw: { width: portW, height: portH, channels: 4 },
  })
    .composite([
      { input: portMascotBuf, left: portMascotLeft, top: portMascotTop },
    ])
    .raw()
    .toBuffer();

  const portMaster = sharp(portComposedBuf, {
    raw: { width: portW, height: portH, channels: 4 },
  });

  const portWebp = await encodeWithBudget(portMaster, {
    format: "webp",
    outPath: path.join(HERO_DIR, "hero-static-540x960.webp"),
    maxBytes: 61440,
    startQuality: 80,
  });
  const portAvif = await encodeWithBudget(portMaster, {
    format: "avif",
    outPath: path.join(HERO_DIR, "hero-static-540x960.avif"),
    maxBytes: 46080,
    startQuality: 50,
  });
  results.push(
    {
      file: "assets/img/hero/hero-static-540x960.webp",
      dims: "540x960",
      ...portWebp,
    },
    {
      file: "assets/img/hero/hero-static-540x960.avif",
      dims: "540x960",
      ...portAvif,
    },
  );

  return results;
}

async function writeQuantisedPng8(rawBuf, width, height, palettePath, outPath) {
  const tmpPng = path.join(
    os.tmpdir(),
    `tr-f5-${Date.now()}-${path.basename(outPath)}`,
  );
  await sharp(rawBuf, { raw: { width, height, channels: 4 } })
    .png()
    .toFile(tmpPng);
  execFileSync("magick", [
    tmpPng,
    "+dither",
    "-remap",
    palettePath,
    "-strip",
    `PNG8:${outPath}`,
  ]);
  fs.unlinkSync(tmpPng);
  return fs.statSync(outPath).size;
}

async function generateStarfieldTiles() {
  fs.mkdirSync(BG_DIR, { recursive: true });
  const size = 256;
  const rand = mulberry32(0x57a2f1e1);

  const stars = [];
  for (let i = 0; i < 120; i++) {
    const x = Math.floor(rand() * size);
    const y = Math.floor(rand() * size);
    const kind = rand();
    const color = kind < 0.25 ? C.ink50 : kind < 0.65 ? C.lilac300 : C.plate300;
    const isSparkle = rand() < 0.14;
    const is2x2 = !isSparkle && rand() < 0.18;
    stars.push({ x, y, color, isSparkle, is2x2, twinklePhase: rand() < 0.45 });
  }

  const f1 = Buffer.alloc(size * size * 4);
  const f2 = Buffer.alloc(size * size * 4);

  for (const s of stars) {
    if (s.isSparkle) {
      drawWrappedCross(f1, size, s.x, s.y, s.color, 1);
      // In frame 2, twinkle brightness swap
      const altCol = s.twinklePhase ? C.lilac300 : C.ink50;
      drawWrappedCross(f2, size, s.x, s.y, altCol, s.twinklePhase ? 1 : 2);
    } else if (s.is2x2) {
      for (let dy = 0; dy < 2; dy++) {
        for (let dx = 0; dx < 2; dx++) {
          setWrappedPixel(f1, size, s.x + dx, s.y + dy, s.color, 255);
          if (!s.twinklePhase) {
            setWrappedPixel(f2, size, s.x + dx, s.y + dy, s.color, 255);
          }
        }
      }
      if (s.twinklePhase) {
        setWrappedPixel(f2, size, s.x, s.y, C.ink50, 255);
      }
    } else {
      setWrappedPixel(f1, size, s.x, s.y, s.color, 255);
      const col2 = s.twinklePhase
        ? s.color === C.ink50
          ? C.lilac300
          : C.ink50
        : s.color;
      setWrappedPixel(f2, size, s.x, s.y, col2, 255);
    }
  }

  const out1 = path.join(BG_DIR, "starfield-tile.png");
  const out2 = path.join(BG_DIR, "starfield-tile-f2.png");
  const b1 = await writeQuantisedPng8(f1, size, size, NIGHT_PALETTE, out1);
  const b2 = await writeQuantisedPng8(f2, size, size, NIGHT_PALETTE, out2);

  return [
    { file: "assets/img/bg/starfield-tile.png", dims: "256x256", bytes: b1 },
    { file: "assets/img/bg/starfield-tile-f2.png", dims: "256x256", bytes: b2 },
  ];
}

async function generateGridHorizon() {
  fs.mkdirSync(BG_DIR, { recursive: true });
  const w = 1920;
  const h = 360;
  const buf = Buffer.alloc(w * h * 4);

  // Pixel-stepped synthwave horizon floor over #150E28 -> #2A1245
  for (let y = 0; y < h; y++) {
    const t = y / (h - 1);
    const band = Math.floor(t * 8) / 8;
    const r = Math.round(lerp(C.skyHorizon[0], C.void900[0], band));
    const g = Math.round(lerp(C.skyHorizon[1], C.void900[1], band));
    const b = Math.round(lerp(C.skyHorizon[2], C.void900[2], band));
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      buf[idx] = r;
      buf[idx + 1] = g;
      buf[idx + 2] = b;
      buf[idx + 3] = 255;
    }
  }

  // Horizon edge line (pixel-stepped 4px)
  fillRect(buf, w, h, 0, 0, w, 4, C.grid500, 255);

  // Horizontal stepped grid lines (omit bottom edge so floor extends cleanly)
  const hSteps = 9;
  for (let i = 1; i <= hSteps; i++) {
    const t = i / (hSteps + 1);
    const y = Math.round(Math.pow(t, 2.05) * (h - 4));
    const thickness = y > 180 ? 4 : 2;
    fillRect(buf, w, h, 0, y, w, thickness, C.grid500, 255);
  }

  // Pixel-stepped perspective rays (connected 2px/4px pixel columns)
  const vanishX = w * 0.5;
  const vanishY = -36;
  const rayCount = 16;
  const spread = w * 1.95;
  for (let i = -rayCount; i <= rayCount; i++) {
    const bx = vanishX + (i / rayCount) * spread;
    for (let y = 0; y < h; y++) {
      const ty = (y - vanishY) / (h - vanishY);
      const rx = Math.round((vanishX + (bx - vanishX) * ty) / 2) * 2;
      const thickness = y > 180 ? 4 : 2;
      fillRect(buf, w, h, rx, y, thickness, 1, C.grid500, 255);
    }
  }

  const outWebp = path.join(BG_DIR, "grid-horizon.webp");
  const outPng = path.join(BG_DIR, "grid-horizon.png");

  const webpRes = await encodeWithBudget(
    sharp(buf, { raw: { width: w, height: h, channels: 4 } }),
    { format: "webp", outPath: outWebp, maxBytes: 25600, startQuality: 80 },
  );

  const pngBytes = await writeQuantisedPng8(buf, w, h, NIGHT_PALETTE, outPng);

  return [
    { file: "assets/img/bg/grid-horizon.webp", dims: `${w}x${h}`, ...webpRes },
    {
      file: "assets/img/bg/grid-horizon.png",
      dims: `${w}x${h}`,
      bytes: pngBytes,
    },
  ];
}

async function generateDitherTiles() {
  fs.mkdirSync(BG_DIR, { recursive: true });
  const size = 8;
  // 4x4 Bayer ordered dither matrix normalized to [0..15]
  const bayer4 = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5],
  ];

  const themes = [
    {
      name: "night",
      palette: NIGHT_PALETTE,
      pickColor: (v) => (v < 8 ? C.void900 : v < 14 ? C.night800 : C.panel700),
    },
    {
      name: "dmg",
      palette: DMG_PALETTE,
      pickColor: (v) => (v < 11 ? C.dmg0 : C.dmg1),
    },
    {
      name: "day",
      palette: DAY_PALETTE,
      pickColor: (v) => (v < 10 ? C.dayBg : C.daySurf),
    },
  ];

  const dataUris = {};
  const results = [];

  for (const theme of themes) {
    const buf = Buffer.alloc(size * size * 4);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const val = bayer4[y % 4][x % 4];
        const col = theme.pickColor(val);
        setPixel(buf, size, size, x, y, col, 255);
      }
    }
    const outPath = path.join(BG_DIR, `dither-${theme.name}.png`);
    const bytes = await writeQuantisedPng8(
      buf,
      size,
      size,
      theme.palette,
      outPath,
    );
    if (bytes >= 400) {
      throw new Error(`Dither tile ${outPath} is ${bytes} B >= 400 B limit`);
    }
    const b64 = fs.readFileSync(outPath).toString("base64");
    dataUris[theme.name] = `data:image/png;base64,${b64}`;
    results.push({
      file: `assets/img/bg/dither-${theme.name}.png`,
      dims: "8x8",
      bytes,
    });
  }

  const jsonPath = path.join(PALETTES_DIR, "dither-datauris.json");
  fs.writeFileSync(jsonPath, JSON.stringify(dataUris, null, 2) + "\n", "utf8");
  return results;
}

async function generateParallaxLayers() {
  fs.mkdirSync(HERO_DIR, { recursive: true });
  const size = 256;

  const layers = [
    {
      name: "parallax-far-stars.png",
      seed: 0x1010a,
      count: 68,
      colors: [C.lilac300, C.plate300],
      mode: "dots",
    },
    {
      name: "parallax-mid-sparkles.png",
      seed: 0x2020b,
      count: 34,
      colors: [C.ink50, C.lilac300, C.plate300],
      mode: "sparkles",
    },
    {
      name: "parallax-near-dust.png",
      seed: 0x3030c,
      count: 28,
      colors: [C.husk400, C.coral400, C.ink50],
      mode: "dust",
    },
  ];

  const results = [];
  for (const layer of layers) {
    const buf = Buffer.alloc(size * size * 4);
    const rand = mulberry32(layer.seed);
    for (let i = 0; i < layer.count; i++) {
      const x = Math.floor(rand() * size);
      const y = Math.floor(rand() * size);
      const col = layer.colors[Math.floor(rand() * layer.colors.length)];
      if (layer.mode === "sparkles" && rand() < 0.45) {
        drawWrappedCross(buf, size, x, y, col, 1);
      } else if (layer.mode === "dust" && rand() < 0.35) {
        setWrappedPixel(buf, size, x, y, col, 255);
        setWrappedPixel(buf, size, x + 1, y, col, 255);
        setWrappedPixel(buf, size, x, y + 1, col, 255);
        setWrappedPixel(buf, size, x + 1, y + 1, col, 255);
      } else {
        setWrappedPixel(buf, size, x, y, col, 255);
      }
    }
    const outPath = path.join(HERO_DIR, layer.name);
    const bytes = await writeQuantisedPng8(
      buf,
      size,
      size,
      NIGHT_PALETTE,
      outPath,
    );
    if (bytes > 4096) {
      throw new Error(`Parallax layer ${outPath} is ${bytes} B > 4096 B limit`);
    }
    results.push({
      file: `assets/img/hero/${layer.name}`,
      dims: "256x256",
      bytes,
    });
  }
  return results;
}

async function runFromWebGL(baseUrl) {
  let playwright;
  try {
    playwright = await import("playwright");
  } catch {
    throw new Error(
      "--from-webgl requires playwright to be installed/available in Node resolution.",
    );
  }

  const browser = await playwright.chromium.launch();
  try {
    const targets = [
      {
        w: 1920,
        h: 1080,
        name: "hero-static-1920",
        webpMax: 81920,
        avifMax: 61440,
      },
      {
        w: 540,
        h: 960,
        name: "hero-static-540x960",
        webpMax: 61440,
        avifMax: 46080,
      },
    ];
    for (const t of targets) {
      const page = await browser.newPage({
        viewport: { width: t.w, height: t.h },
      });
      await page.goto(`${baseUrl}/?fx=2&debug=fx&t=0`, {
        waitUntil: "networkidle",
      });
      await page.addStyleTag({
        content:
          ".tr-hero__content, .tr-hud, .tr-bottom-tabs, .tr-fx-debug { display: none !important; }",
      });
      const pngBuf = await page.screenshot({ type: "png" });
      const s = sharp(pngBuf);
      await encodeWithBudget(s, {
        format: "webp",
        outPath: path.join(HERO_DIR, `${t.name}.webp`),
        maxBytes: t.webpMax,
        startQuality: 80,
      });
      await encodeWithBudget(s, {
        format: "avif",
        outPath: path.join(HERO_DIR, `${t.name}.avif`),
        maxBytes: t.avifMax,
        startQuality: 50,
      });
      if (t.w === 1920) {
        for (const sub of [
          {
            w: 960,
            h: 540,
            name: "hero-static-960",
            webpMax: 46080,
            avifMax: 35840,
          },
          {
            w: 480,
            h: 270,
            name: "hero-static-480",
            webpMax: 20480,
            avifMax: 16384,
          },
        ]) {
          const rs = s
            .clone()
            .resize(sub.w, sub.h, { kernel: sharp.kernel.lanczos3 });
          await encodeWithBudget(rs, {
            format: "webp",
            outPath: path.join(HERO_DIR, `${sub.name}.webp`),
            maxBytes: sub.webpMax,
            startQuality: 80,
          });
          await encodeWithBudget(rs, {
            format: "avif",
            outPath: path.join(HERO_DIR, `${sub.name}.avif`),
            maxBytes: sub.avifMax,
            startQuality: 50,
          });
        }
      }
      await page.close();
    }
  } finally {
    await browser.close();
  }
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes("--from-webgl")) {
    const urlIdx = args.indexOf("--url");
    const baseUrl =
      urlIdx !== -1 && args[urlIdx + 1]
        ? args[urlIdx + 1]
        : "http://127.0.0.1:4000";
    await runFromWebGL(baseUrl);
    console.log("Captured hero-static-* via --from-webgl.");
    return;
  }

  const heroResults = await generateHeroStatic();
  const starResults = await generateStarfieldTiles();
  const gridResults = await generateGridHorizon();
  const ditherResults = await generateDitherTiles();
  const parallaxResults = await generateParallaxLayers();

  const all = [
    ...heroResults,
    ...starResults,
    ...gridResults,
    ...ditherResults,
    ...parallaxResults,
  ];
  console.log(
    `TR-F5 generated ${all.length} raster assets + dither-datauris.json:`,
  );
  for (const r of all) {
    console.log(`  - ${r.file} (${r.dims}): ${r.bytes} B`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
