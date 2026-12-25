#!/usr/bin/env node
/**
 * TR-F3 — Cartridge Shells (6x front 80x96 + 6x side 10x96) & Console Hardware Sprites (4x 128x128).
 *
 * Generates:
 *   - assets/img/cartridges/{gameboy,arcade,n64,pc,vr,generic}.{png,webp}
 *   - assets/img/cartridges/{gameboy,arcade,n64,pc,vr,generic}-side.{png,webp}
 *   - assets/img/cartridges/shells-sheet.{png,webp,json}
 *   - assets/img/consoles/console-{dmg,arcade,station-front,station-3q}.{png,webp}
 *   - assets/img/consoles/consoles-sheet.{png,webp,json}
 *   - docs/99-archive/v0.4-redesign/approvals/F3-shells-consoles-sheet.png
 *
 * All pixel art is authored at 1x native resolution on an integer grid,
 * quantised via `magick +dither -remap tools/palettes/extended-night.png PNG8:`,
 * and exported as lossless WebP alongside PNG-8.
 *
 * Usage:
 *   node tools/make-f3-sprites.mjs
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const PALETTE_PATH = path.join(ROOT, "tools/palettes/extended-night.png");
const CARTRIDGES_DIR = path.join(ROOT, "assets/img/cartridges");
const CONSOLES_DIR = path.join(ROOT, "assets/img/consoles");
const APPROVALS_DIR = path.join(
  ROOT,
  "docs/99-archive/v0.4-redesign/approvals",
);
const COVERS_DIR = path.join(ROOT, "assets/img/covers");

const LABEL_WINDOW = { x: 10, y: 26, w: 60, h: 54 };
const MAX_SINGLE_BYTES = 8192;
const MAX_SHEET_BYTES = 30720;

// Exact 16-color Night Arcade extended palette (tools/palettes/extended-night.png)
const PAL = {
  VOID: "#150E28", // 0: outlines / deepest shadow
  NIGHT: "#1C0D2F", // 1: dark shadow / night bg
  PANEL: "#27183A", // 2: dark plum body
  SKY: "#2A1245", // 3: plum mid-dark
  LINE: "#402563", // 4: indigo midtone / grooves
  GRID: "#7B3FBF", // 5: synthwave purple accent
  INK: "#FEFEFC", // 6: pure white specular
  LILAC: "#B8A9E0", // 7: light grey-lilac highlight
  MUTED: "#A89BC4", // 8: cool grey-lilac body
  CORAL: "#E78889", // 9: primary coral accent
  CORAL_DARK: "#BF6C6A", // 10: coral shadow
  CORAL_HI: "#F4B1B1", // 11: coral bevel highlight
  HUSK: "#D19574", // 12: warm corn husk / gold pins
  PLATE: "#AEB4E8", // 13: slate / plate blue
  COIN: "#E2E6F3", // 14: silver-platinum bright
  OK: "#8BAC0F", // 15: DMG green / power LED
};

function hexToRgba(hex) {
  const clean = hex.replace("#", "");
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
    255,
  ];
}

class PixelCanvas {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.data = Buffer.alloc(w * h * 4);
  }

  inBounds(x, y) {
    return x >= 0 && x < this.w && y >= 0 && y < this.h;
  }

  getAlpha(x, y) {
    if (!this.inBounds(x, y)) return 0;
    return this.data[(y * this.w + x) * 4 + 3];
  }

  getHex(x, y) {
    if (!this.inBounds(x, y)) return null;
    const idx = (y * this.w + x) * 4;
    if (this.data[idx + 3] === 0) return null;
    const r = this.data[idx].toString(16).padStart(2, "0");
    const g = this.data[idx + 1].toString(16).padStart(2, "0");
    const b = this.data[idx + 2].toString(16).padStart(2, "0");
    return `#${r}${g}${b}`.toUpperCase();
  }

  set(x, y, hex) {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (!this.inBounds(ix, iy)) return;
    const idx = (iy * this.w + ix) * 4;
    if (!hex) {
      this.data[idx] = 0;
      this.data[idx + 1] = 0;
      this.data[idx + 2] = 0;
      this.data[idx + 3] = 0;
      return;
    }
    const [r, g, b, a] = hexToRgba(hex);
    this.data[idx] = r;
    this.data[idx + 1] = g;
    this.data[idx + 2] = b;
    this.data[idx + 3] = a;
  }

  rect(x, y, w, h, hex) {
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        this.set(x + dx, y + dy, hex);
      }
    }
  }

  clearRect(x, y, w, h) {
    this.rect(x, y, w, h, null);
  }

  hline(x, y, len, hex) {
    this.rect(x, y, len, 1, hex);
  }

  vline(x, y, len, hex) {
    this.rect(x, y, 1, len, hex);
  }

  strokeRect(x, y, w, h, hex) {
    this.hline(x, y, w, hex);
    this.hline(x, y + h - 1, w, hex);
    this.vline(x, y, h, hex);
    this.vline(x + w - 1, y, h, hex);
  }

  line(x0, y0, x1, y1, hex) {
    let cx = Math.round(x0);
    let cy = Math.round(y0);
    const tx = Math.round(x1);
    const ty = Math.round(y1);
    const dx = Math.abs(tx - cx);
    const dy = -Math.abs(ty - cy);
    const sx = cx < tx ? 1 : -1;
    const sy = cy < ty ? 1 : -1;
    let err = dx + dy;
    while (true) {
      this.set(cx, cy, hex);
      if (cx === tx && cy === ty) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        cx += sx;
      }
      if (e2 <= dx) {
        err += dx;
        cy += sy;
      }
    }
  }

  fillPoly(points, hex) {
    let minY = this.h - 1;
    let maxY = 0;
    for (const [, py] of points) {
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
    }
    minY = Math.max(0, Math.floor(minY));
    maxY = Math.min(this.h - 1, Math.ceil(maxY));

    for (let y = minY; y <= maxY; y++) {
      const sy = y + 0.5;
      const xs = [];
      for (let i = 0; i < points.length; i++) {
        const [x1, y1] = points[i];
        const [x2, y2] = points[(i + 1) % points.length];
        if ((y1 <= sy && y2 > sy) || (y2 <= sy && y1 > sy)) {
          const t = (sy - y1) / (y2 - y1);
          xs.push(x1 + t * (x2 - x1));
        }
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) {
        const startX = Math.max(0, Math.ceil(xs[i] - 0.5));
        const endX = Math.min(this.w - 1, Math.floor(xs[i + 1] - 0.5));
        for (let x = startX; x <= endX; x++) {
          this.set(x, y, hex);
        }
      }
    }
  }

  fillCircle(cx, cy, r, hex) {
    const r2 = r * r;
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy <= r2) {
          this.set(cx + dx, cy + dy, hex);
        }
      }
    }
  }

  /**
   * Draw a 1px outline around all non-transparent pixels in 4-connected neighbors
   * where pixels are currently transparent.
   */
  applyOutline(outlineHex = PAL.VOID) {
    const toOutline = [];
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (this.getAlpha(x, y) !== 0) continue;
        if (
          this.getAlpha(x - 1, y) > 0 ||
          this.getAlpha(x + 1, y) > 0 ||
          this.getAlpha(x, y - 1) > 0 ||
          this.getAlpha(x, y + 1) > 0
        ) {
          toOutline.push([x, y]);
        }
      }
    }
    for (const [x, y] of toOutline) {
      this.set(x, y, outlineHex);
    }
  }

  /**
   * Draw crisp 3x5 pixel bitmap glyphs (uppercase) for tiny hardware markings.
   */
  drawTinyText(x, y, text, hex, spacing = 1) {
    const FONT = {
      A: ["010", "101", "111", "101", "101"],
      B: ["110", "101", "110", "101", "110"],
      C: ["011", "100", "100", "100", "011"],
      D: ["110", "101", "101", "101", "110"],
      E: ["111", "100", "110", "100", "111"],
      F: ["111", "100", "110", "100", "100"],
      G: ["111", "100", "101", "101", "111"],
      H: ["101", "101", "111", "101", "101"],
      I: ["111", "010", "010", "010", "111"],
      K: ["101", "101", "110", "101", "101"],
      L: ["100", "100", "100", "100", "111"],
      M: ["101", "111", "111", "101", "101"],
      N: ["101", "111", "111", "111", "101"],
      O: ["111", "101", "101", "101", "111"],
      P: ["111", "101", "111", "100", "100"],
      R: ["110", "101", "110", "101", "101"],
      S: ["011", "100", "010", "001", "110"],
      T: ["111", "010", "010", "010", "010"],
      U: ["101", "101", "101", "101", "111"],
      V: ["101", "101", "101", "101", "010"],
      3: ["111", "001", "111", "001", "111"],
      4: ["101", "101", "111", "001", "001"],
      6: ["111", "100", "111", "101", "111"],
      " ": ["000", "000", "000", "000", "000"],
    };
    let cx = x;
    for (const ch of text.toUpperCase()) {
      const glyph = FONT[ch];
      if (glyph) {
        for (let row = 0; row < glyph.length; row++) {
          for (let col = 0; col < glyph[row].length; col++) {
            if (glyph[row][col] === "1") {
              this.set(cx + col, y + row, hex);
            }
          }
        }
      }
      cx += 3 + spacing;
    }
  }

  usedPalette() {
    const seen = new Set();
    for (let i = 0; i < this.data.length; i += 4) {
      if (this.data[i + 3] === 0) continue;
      const hex = `#${this.data[i].toString(16).padStart(2, "0")}${this.data[
        i + 1
      ]
        .toString(16)
        .padStart(
          2,
          "0",
        )}${this.data[i + 2].toString(16).padStart(2, "0")}`.toUpperCase();
      seen.add(hex);
    }
    return Array.from(seen);
  }
}

/**
 * Helper to draw the crisp recessed 1px/2px frame surrounding the 60x54 label window at (10, 26),
 * then force-clear the exact 60x54 interior cutout to alpha=0.
 */
function finishLabelWindow(c, { hi, mid, dark }) {
  const { x, y, w, h } = LABEL_WINDOW;
  // Recessed shadow along top/left outside cutout, highlight along bottom/right outside cutout
  c.hline(x - 1, y - 1, w + 2, dark);
  c.vline(x - 1, y - 1, h + 2, dark);
  c.hline(x - 1, y + h, w + 2, hi);
  c.vline(x + w, y - 1, h + 2, hi);
  // Subtle outer bevel frame 2px out
  c.hline(x - 2, y - 2, w + 4, mid);
  c.vline(x - 2, y - 2, h + 4, mid);
  c.hline(x - 2, y + h + 1, w + 4, mid);
  c.vline(x + w + 1, y - 2, h + 4, mid);
  // 1px dark outline right on the inner cutout edge? Keep cutout 60x54 strictly alpha=0!
  c.clearRect(x, y, w, h);
}

/* ============================================================================
 * 1. CARTRIDGE SHELLS (80x96 front + 10x96 side)
 * ========================================================================== */

function drawGameboyFront() {
  const c = new PixelCanvas(80, 96);
  // Main shell silhouette (inside 1px VOID outline at outer perimeter)
  // Interior body: x=3..76, y=3..92, with classic top-right notch cutout (x>=67, y<=13)
  c.rect(3, 3, 74, 90, PAL.MUTED);
  // Top-right DMG notch cutout
  c.clearRect(67, 3, 10, 10);
  // Side grip rails (left & right lower indentations)
  c.rect(3, 20, 4, 70, PAL.LILAC);
  c.rect(73, 20, 4, 70, PAL.LINE);

  // Top bevel highlight & bottom/right shadow
  c.hline(3, 3, 64, PAL.COIN);
  c.hline(3, 4, 64, PAL.LILAC);
  c.vline(3, 3, 90, PAL.LILAC);
  c.hline(67, 13, 10, PAL.COIN);
  c.vline(66, 3, 11, PAL.LINE);
  c.hline(3, 92, 74, PAL.LINE);
  c.hline(4, 91, 72, PAL.LINE);
  c.vline(76, 13, 80, PAL.LINE);

  // Horizontal DMG top grip grooves (5 grooves on left & right of header)
  for (let i = 0; i < 4; i++) {
    const gy = 6 + i * 3;
    c.hline(5, gy, 15, PAL.LINE);
    c.hline(5, gy + 1, 15, PAL.COIN);
    c.hline(57, gy, 8, PAL.LINE);
    c.hline(57, gy + 1, 8, PAL.COIN);
  }

  // Center recessed header pill ("GAME BOY" style groove)
  c.rect(22, 7, 33, 9, PAL.LINE);
  c.rect(23, 8, 31, 7, PAL.MUTED);
  c.hline(23, 8, 31, PAL.LILAC);
  c.hline(23, 14, 31, PAL.COIN);
  c.hline(27, 11, 23, PAL.LINE);

  // Inner raised face around label area
  c.rect(7, 22, 66, 61, PAL.LILAC);
  c.hline(7, 22, 66, PAL.COIN);
  c.vline(7, 22, 61, PAL.COIN);
  c.hline(7, 82, 66, PAL.LINE);
  c.vline(72, 22, 61, PAL.LINE);

  // Bottom eject triangle arrow (pointing down)
  for (let row = 0; row < 5; row++) {
    const w = 9 - row * 2;
    c.hline(35 + row, 84 + row, w, PAL.LINE);
    if (w > 2) {
      c.hline(36 + row, 84 + row, w - 2, PAL.PANEL);
    }
  }
  c.hline(35, 84, 9, PAL.COIN);

  c.applyOutline(PAL.VOID);
  finishLabelWindow(c, { hi: PAL.COIN, mid: PAL.MUTED, dark: PAL.LINE });
  return c;
}

function drawGameboySide() {
  const c = new PixelCanvas(10, 96);
  // Side body x=2..7, y=3..92, with notch step at y=3..12
  c.rect(2, 13, 6, 80, PAL.MUTED);
  c.rect(3, 3, 5, 10, PAL.LINE); // recessed notch face
  c.vline(2, 13, 80, PAL.COIN);
  c.vline(3, 13, 80, PAL.LILAC);
  c.vline(7, 3, 90, PAL.LINE);
  // Top grooves continuing around edge
  for (let i = 0; i < 4; i++) {
    const gy = 6 + i * 3;
    c.hline(3, gy, 5, PAL.PANEL);
    if (gy >= 13) c.hline(2, gy + 1, 6, PAL.COIN);
  }
  // Seam line & bottom bevel
  c.vline(5, 15, 76, PAL.LINE);
  c.hline(2, 92, 6, PAL.LINE);
  c.applyOutline(PAL.VOID);
  return c;
}

function drawArcadeFront() {
  const c = new PixelCanvas(80, 96);
  // Stepped MVS / PCB arcade cart body: top grip shoulders wider at top, narrower lower PCB housing
  c.rect(2, 4, 76, 18, PAL.PANEL);
  c.rect(4, 22, 72, 64, PAL.PANEL);
  // Exposed bottom PCB edge connector (y=86..92)
  c.rect(12, 86, 56, 7, PAL.SKY);

  // Top bevel & side ridges
  c.hline(2, 4, 76, PAL.LINE);
  c.hline(2, 5, 76, PAL.GRID);
  c.vline(2, 4, 18, PAL.LINE);
  c.vline(77, 4, 18, PAL.VOID);
  c.hline(2, 21, 76, PAL.NIGHT);

  // Marquee header band in coral & synthwave purple
  c.rect(6, 8, 68, 10, PAL.NIGHT);
  c.hline(7, 9, 66, PAL.CORAL_HI);
  c.rect(7, 10, 66, 5, PAL.CORAL);
  c.hline(7, 15, 66, PAL.CORAL_DARK);
  // Accent side ticks on marquee
  c.rect(9, 10, 6, 5, PAL.GRID);
  c.rect(65, 10, 6, 5, PAL.GRID);
  c.drawTinyText(28, 10, "ARCADE", PAL.INK, 1);

  // Side grip ribs on main cart body
  for (let y = 26; y <= 78; y += 4) {
    c.hline(4, y, 4, PAL.LINE);
    c.hline(72, y, 4, PAL.NIGHT);
  }

  // PCB gold/platinum edge pins at bottom
  c.hline(12, 86, 56, PAL.NIGHT);
  for (let px = 15; px <= 62; px += 3) {
    const col = px % 6 === 0 ? PAL.COIN : PAL.HUSK;
    c.rect(px, 88, 2, 4, col);
    c.set(px, 88, PAL.INK);
  }
  // Center key slot in PCB edge
  c.clearRect(38, 88, 4, 5);

  c.applyOutline(PAL.VOID);
  finishLabelWindow(c, { hi: PAL.GRID, mid: PAL.LINE, dark: PAL.NIGHT });
  return c;
}

function drawArcadeSide() {
  const c = new PixelCanvas(10, 96);
  c.rect(2, 4, 6, 18, PAL.PANEL);
  c.rect(3, 22, 5, 64, PAL.PANEL);
  c.rect(4, 86, 3, 7, PAL.SKY);
  // Marquee wrap
  c.rect(2, 9, 6, 7, PAL.CORAL);
  c.hline(2, 9, 6, PAL.CORAL_HI);
  c.hline(2, 15, 6, PAL.CORAL_DARK);
  // Bevels & ridges
  c.vline(2, 4, 18, PAL.LINE);
  c.vline(3, 22, 64, PAL.LINE);
  c.vline(7, 4, 82, PAL.NIGHT);
  for (let y = 26; y <= 78; y += 4) {
    c.hline(3, y, 5, PAL.SKY);
  }
  c.rect(4, 88, 3, 4, PAL.HUSK);
  c.applyOutline(PAL.VOID);
  return c;
}

function drawN64Front() {
  const c = new PixelCanvas(80, 96);
  // Charcoal/indigo domed N64 cartridge silhouette
  // Domed top arch: y=3..18 curving outward to full width
  for (let y = 3; y <= 18; y++) {
    const t = (y - 3) / 15;
    const inset = Math.round((1 - Math.sin(t * Math.PI * 0.5)) * 12);
    c.hline(3 + inset, y, 74 - inset * 2, PAL.LINE);
    if (y === 3 || y === 4) {
      c.hline(3 + inset, y, 74 - inset * 2, PAL.PLATE);
    } else if (y < 8) {
      c.hline(3 + inset, y, 74 - inset * 2, PAL.MUTED);
    }
  }
  // Upper body
  c.rect(3, 19, 74, 24, PAL.LINE);
  // Flared side grip wings on lower body (x=1..78, y=43..88)
  c.rect(2, 43, 76, 45, PAL.LINE);
  c.rect(5, 88, 70, 5, PAL.PANEL);

  // Recessed interior panel & bevel shading
  c.rect(6, 20, 68, 66, PAL.PANEL);
  c.hline(6, 20, 68, PAL.SKY);
  c.vline(4, 19, 24, PAL.PLATE);
  c.vline(3, 43, 45, PAL.PLATE);
  c.vline(76, 19, 24, PAL.NIGHT);
  c.vline(77, 43, 45, PAL.NIGHT);

  // N64 top header dome ridges & subtle badge
  c.rect(18, 9, 44, 8, PAL.PANEL);
  c.hline(19, 9, 42, PAL.NIGHT);
  c.hline(19, 16, 42, PAL.PLATE);
  c.drawTinyText(32, 11, "N64", PAL.CORAL, 1);

  // Side grip wing ribs (left & right)
  for (let y = 46; y <= 82; y += 4) {
    c.hline(3, y, 4, PAL.MUTED);
    c.hline(3, y + 1, 4, PAL.NIGHT);
    c.hline(73, y, 4, PAL.SKY);
    c.hline(73, y + 1, 4, PAL.NIGHT);
  }

  // Bottom center notch
  c.rect(26, 89, 28, 4, PAL.NIGHT);
  c.hline(26, 89, 28, PAL.SKY);

  c.applyOutline(PAL.VOID);
  finishLabelWindow(c, { hi: PAL.PLATE, mid: PAL.LINE, dark: PAL.NIGHT });
  return c;
}

function drawN64Side() {
  const c = new PixelCanvas(10, 96);
  // Domed top taper
  c.rect(4, 4, 4, 6, PAL.LINE);
  c.rect(3, 10, 5, 33, PAL.LINE);
  c.rect(2, 43, 6, 45, PAL.LINE);
  c.rect(3, 88, 4, 5, PAL.PANEL);
  c.vline(3, 10, 33, PAL.PLATE);
  c.vline(2, 43, 45, PAL.PLATE);
  c.vline(7, 4, 84, PAL.NIGHT);
  for (let y = 46; y <= 82; y += 4) {
    c.hline(2, y, 5, PAL.MUTED);
    c.hline(2, y + 1, 5, PAL.NIGHT);
  }
  c.applyOutline(PAL.VOID);
  return c;
}

function drawPcFront() {
  const c = new PixelCanvas(80, 96);
  // 3.5" diskette / PC cartridge in slate/plate blue with chamfered top-right corner
  c.rect(3, 3, 74, 90, PAL.LINE);
  // Chamfered top-right corner (5x5 diagonal)
  for (let i = 0; i < 6; i++) {
    c.clearRect(77 - (6 - i), 3 + i, 6 - i, 1);
  }
  // Body face highlight & shadow
  c.rect(5, 5, 70, 86, PAL.PLATE);
  c.hline(3, 3, 68, PAL.COIN);
  c.vline(3, 3, 90, PAL.COIN);
  c.vline(76, 9, 84, PAL.PANEL);
  c.hline(3, 92, 74, PAL.PANEL);

  // Top sliding metallic shutter bar (silver-platinum)
  c.rect(16, 3, 46, 20, PAL.MUTED);
  c.rect(17, 3, 44, 19, PAL.COIN);
  c.vline(17, 3, 19, PAL.INK);
  c.vline(60, 3, 19, PAL.LINE);
  c.hline(16, 22, 46, PAL.PANEL);
  // Shutter aperture cutout
  c.rect(44, 6, 11, 13, PAL.PANEL);
  c.vline(44, 6, 13, PAL.NIGHT);
  c.hline(44, 6, 11, PAL.NIGHT);

  // Subtle recessed label area frame
  c.rect(7, 24, 66, 59, PAL.LINE);
  c.rect(8, 25, 64, 57, PAL.PLATE);

  // Bottom write-protect & HD indicator squares + directional arrow
  c.rect(7, 85, 5, 5, PAL.PANEL);
  c.rect(68, 85, 5, 5, PAL.PANEL);
  c.clearRect(69, 86, 3, 3); // write-protect hole
  // Small floppy arrow at top-left
  c.hline(8, 8, 5, PAL.INK);
  c.hline(9, 7, 3, PAL.INK);
  c.set(10, 6, PAL.INK);

  c.applyOutline(PAL.VOID);
  finishLabelWindow(c, { hi: PAL.COIN, mid: PAL.LINE, dark: PAL.PANEL });
  return c;
}

function drawPcSide() {
  const c = new PixelCanvas(10, 96);
  c.rect(3, 3, 4, 90, PAL.PLATE);
  c.rect(3, 3, 4, 20, PAL.COIN); // metal shutter top wrap
  c.vline(3, 3, 90, PAL.INK);
  c.vline(6, 3, 90, PAL.LINE);
  c.hline(3, 22, 4, PAL.PANEL);
  c.rect(4, 85, 2, 4, PAL.PANEL); // write-protect notch
  c.applyOutline(PAL.VOID);
  return c;
}

function drawVrFront() {
  const c = new PixelCanvas(80, 96);
  // Sleek visor-style holo card with angled top sci-fi shoulders and coral/plate neon trim
  c.rect(3, 8, 74, 85, PAL.PANEL);
  // Angled top visor bridge
  for (let i = 0; i < 6; i++) {
    c.hline(8 - i, 3 + i, 64 + i * 2, PAL.PANEL);
  }
  // Twin visor bridge notch at top center
  c.clearRect(32, 3, 16, 4);

  // Neon seam trim along upper visor edge & sides
  c.hline(8, 3, 24, PAL.PLATE);
  c.hline(48, 3, 24, PAL.PLATE);
  c.hline(32, 7, 16, PAL.CORAL_HI);
  c.line(8, 3, 3, 8, PAL.PLATE);
  c.line(71, 3, 76, 8, PAL.PLATE);
  c.vline(3, 8, 85, PAL.LINE);
  c.vline(76, 8, 85, PAL.NIGHT);
  c.hline(3, 92, 74, PAL.NIGHT);

  // Horizontal coral/plate holo stripe across header
  c.rect(6, 12, 68, 8, PAL.NIGHT);
  c.hline(7, 13, 66, PAL.GRID);
  c.hline(7, 15, 66, PAL.CORAL);
  c.hline(7, 16, 66, PAL.CORAL_HI);
  c.hline(7, 18, 66, PAL.PLATE);
  // Visor optical sensor dots
  c.rect(10, 14, 4, 4, PAL.COIN);
  c.rect(66, 14, 4, 4, PAL.COIN);
  c.drawTinyText(35, 13, "VR", PAL.INK, 1);

  // Side neon trace lines
  c.vline(5, 24, 58, PAL.GRID);
  c.vline(74, 24, 58, PAL.GRID);
  c.set(5, 24, PAL.CORAL);
  c.set(74, 24, PAL.CORAL);
  c.set(5, 81, PAL.PLATE);
  c.set(74, 81, PAL.PLATE);

  // Bottom dock contacts
  c.rect(20, 86, 40, 5, PAL.NIGHT);
  for (let px = 23; px <= 55; px += 4) {
    c.rect(px, 87, 2, 3, PAL.PLATE);
  }

  c.applyOutline(PAL.VOID);
  finishLabelWindow(c, { hi: PAL.CORAL, mid: PAL.GRID, dark: PAL.NIGHT });
  return c;
}

function drawVrSide() {
  const c = new PixelCanvas(10, 96);
  c.rect(3, 4, 4, 89, PAL.PANEL);
  c.vline(3, 4, 89, PAL.LINE);
  c.vline(6, 4, 89, PAL.NIGHT);
  // Neon seam strip running vertically
  c.vline(4, 10, 74, PAL.GRID);
  c.rect(3, 13, 4, 5, PAL.CORAL);
  c.hline(3, 13, 4, PAL.CORAL_HI);
  c.set(4, 84, PAL.PLATE);
  c.applyOutline(PAL.VOID);
  return c;
}

function drawGenericFront() {
  const c = new PixelCanvas(80, 96);
  // Night Arcade studio universal cart with stepped shoulders and warm corn-husk accent notch
  c.rect(3, 4, 74, 89, PAL.PANEL);
  c.rect(6, 4, 68, 86, PAL.LINE);
  c.rect(7, 6, 66, 82, PAL.PANEL);

  // Top bevel & bottom shadow
  c.hline(3, 4, 74, PAL.LILAC);
  c.hline(3, 5, 74, PAL.MUTED);
  c.vline(3, 4, 89, PAL.LINE);
  c.vline(76, 4, 89, PAL.NIGHT);
  c.hline(3, 92, 74, PAL.NIGHT);

  // Warm husk accent notch/tab at top-left & studio stripe
  c.rect(7, 7, 14, 12, PAL.HUSK);
  c.hline(7, 7, 14, PAL.COIN);
  c.vline(7, 7, 12, PAL.COIN);
  c.hline(7, 18, 14, PAL.CORAL_DARK);
  c.rect(10, 10, 8, 6, PAL.CORAL);
  c.hline(10, 10, 8, PAL.CORAL_HI);

  // Top-right horizontal grip lines
  for (let i = 0; i < 4; i++) {
    c.hline(25, 8 + i * 3, 47, PAL.LINE);
    c.hline(25, 9 + i * 3, 47, PAL.SKY);
  }

  // Side micro-notches
  for (let y = 30; y <= 74; y += 6) {
    c.rect(3, y, 3, 3, PAL.SKY);
    c.rect(74, y, 3, 3, PAL.NIGHT);
  }

  // Bottom studio pill badge
  c.rect(28, 84, 24, 6, PAL.SKY);
  c.hline(29, 85, 22, PAL.HUSK);
  c.drawTinyText(36, 84, "TR", PAL.COIN, 1);

  c.applyOutline(PAL.VOID);
  finishLabelWindow(c, { hi: PAL.HUSK, mid: PAL.LINE, dark: PAL.NIGHT });
  return c;
}

function drawGenericSide() {
  const c = new PixelCanvas(10, 96);
  c.rect(2, 4, 6, 89, PAL.PANEL);
  c.vline(2, 4, 89, PAL.LINE);
  c.vline(7, 4, 89, PAL.NIGHT);
  // Husk accent tab wrap
  c.rect(2, 7, 6, 12, PAL.HUSK);
  c.hline(2, 7, 6, PAL.COIN);
  c.hline(2, 18, 6, PAL.CORAL_DARK);
  for (let y = 30; y <= 74; y += 6) {
    c.rect(2, y, 6, 2, PAL.SKY);
  }
  c.applyOutline(PAL.VOID);
  return c;
}

/* ============================================================================
 * 2. CONSOLE HARDWARE SPRITES (128x128)
 * ========================================================================== */

function drawConsoleDmg() {
  const c = new PixelCanvas(128, 128);
  // Classic DMG-01 centered: x=28..99 (72w), y=7..120 (114h)
  const x0 = 28;
  const y0 = 7;
  const w = 72;
  const h = 114;

  // Main housing with chamfered bottom-right corner (10px chamfer)
  c.rect(x0, y0, w, h, PAL.MUTED);
  for (let i = 0; i < 11; i++) {
    c.clearRect(x0 + w - (11 - i), y0 + h - 1 - i, 11 - i, 1);
  }

  // Bevels: top/left highlight, right/bottom shadow
  c.hline(x0, y0, w, PAL.INK);
  c.hline(x0, y0 + 1, w, PAL.COIN);
  c.vline(x0, y0, h, PAL.COIN);
  c.vline(x0 + 1, y0 + 1, h - 2, PAL.LILAC);
  c.vline(x0 + w - 1, y0, h - 11, PAL.LINE);
  c.vline(x0 + w - 2, y0 + 1, h - 12, PAL.LINE);
  c.hline(x0, y0 + h - 1, w - 11, PAL.LINE);
  c.line(x0 + w - 12, y0 + h - 1, x0 + w - 1, y0 + h - 12, PAL.LINE);

  // Top horizontal seam & power switch notches
  c.hline(x0 + 2, y0 + 5, w - 4, PAL.LINE);
  c.vline(x0 + 9, y0, 6, PAL.LINE);
  c.vline(x0 + w - 10, y0, 6, PAL.LINE);
  c.rect(x0 + 12, y0 + 1, 9, 3, PAL.LILAC);

  // Dark screen bezel with chamfered bottom-right
  const bx = x0 + 7;
  const by = y0 + 10;
  const bw = w - 14;
  const bh = 46;
  c.rect(bx, by, bw, bh, PAL.LINE);
  for (let i = 0; i < 6; i++) {
    c.clearRect(bx + bw - (6 - i), by + bh - 1 - i, 6 - i, 1);
    c.hline(bx + bw - (6 - i), by + bh - 1 - i, 6 - i, PAL.MUTED);
  }
  c.hline(bx + 1, by + 1, bw - 2, PAL.PANEL);
  c.hline(bx + 3, by + 3, 20, PAL.CORAL);
  c.hline(bx + 3, by + 5, 20, PAL.PLATE);
  c.hline(bx + 44, by + 3, 11, PAL.CORAL);
  c.hline(bx + 44, by + 5, 11, PAL.PLATE);

  // Coral battery LED
  c.rect(bx + 3, by + 18, 3, 3, PAL.CORAL);
  c.set(bx + 3, by + 18, PAL.CORAL_HI);

  // Olive DMG LCD screen inside bezel
  const sx = bx + 10;
  const sy = by + 9;
  const sw = 38;
  const sh = 31;
  c.rect(sx, sy, sw, sh, PAL.OK);
  // Inner recessed screen frame
  c.hline(sx, sy, sw, PAL.NIGHT);
  c.vline(sx, sy, sh, PAL.NIGHT);
  c.hline(sx + 1, sy + 1, sw - 2, PAL.PANEL);
  c.vline(sx + 1, sy + 1, sh - 2, PAL.PANEL);
  // Subtle pixel screen art (little tamal/platformer horizon inside LCD)
  c.hline(sx + 4, sy + 24, sw - 8, PAL.PANEL);
  c.rect(sx + 13, sy + 12, 12, 8, PAL.COIN);
  c.rect(sx + 15, sy + 14, 8, 4, PAL.PANEL);
  // Diagonal glass glint
  c.line(sx + 5, sy + 9, sx + 12, sy + 2, PAL.COIN);
  c.line(sx + 8, sy + 11, sx + 16, sy + 3, PAL.LILAC);

  // Crisp D-pad (left)
  const dx = x0 + 15;
  const dy = y0 + 70;
  c.rect(dx - 2, dy - 7, 6, 16, PAL.VOID);
  c.rect(dx - 7, dy - 2, 16, 6, PAL.VOID);
  c.rect(dx - 1, dy - 6, 4, 14, PAL.PANEL);
  c.rect(dx - 6, dy - 1, 14, 4, PAL.PANEL);
  c.hline(dx - 1, dy - 6, 4, PAL.LINE);
  c.hline(dx - 6, dy - 1, 5, PAL.LINE);
  c.rect(dx, dy, 2, 2, PAL.NIGHT);

  // Angled Coral A / B buttons (right)
  const drawDmgBtn = (cx, cy) => {
    c.fillCircle(cx, cy, 5, PAL.VOID);
    c.fillCircle(cx, cy, 4, PAL.CORAL);
    c.hline(cx - 2, cy - 3, 4, PAL.CORAL_HI);
    c.hline(cx - 2, cy + 3, 4, PAL.CORAL_DARK);
    c.set(cx - 2, cy - 2, PAL.INK);
  };
  drawDmgBtn(x0 + 49, y0 + 73);
  drawDmgBtn(x0 + 60, y0 + 67);

  // Angled SELECT / START pills
  for (let i = 0; i < 6; i++) {
    c.hline(x0 + 25 + i, y0 + 93 - Math.floor(i / 2), 2, PAL.LINE);
    c.hline(x0 + 25 + i, y0 + 94 - Math.floor(i / 2), 2, PAL.PANEL);
    c.hline(x0 + 37 + i, y0 + 93 - Math.floor(i / 2), 2, PAL.LINE);
    c.hline(x0 + 37 + i, y0 + 94 - Math.floor(i / 2), 2, PAL.PANEL);
  }

  // Diagonal speaker vents (bottom-right)
  for (let slot = 0; slot < 5; slot++) {
    const vx = x0 + 47 + slot * 4;
    const vy = y0 + 104;
    for (let k = 0; k < 7; k++) {
      c.set(vx + k, vy - k, PAL.PANEL);
      c.set(vx + k + 1, vy - k, PAL.COIN);
    }
  }

  c.applyOutline(PAL.VOID);
  return c;
}

function drawConsoleArcade() {
  const c = new PixelCanvas(128, 128);
  // Upright Night Arcade cabinet centered (approx 78x116 inside 128x128)
  // Top marquee overhang (x=25..102, y=6..24)
  c.fillPoly(
    [
      [28, 6],
      [100, 6],
      [104, 24],
      [24, 24],
    ],
    PAL.PANEL,
  );
  // Upper CRT hood & side wings (x=27..100, y=24..64)
  c.rect(27, 24, 74, 40, PAL.PANEL);
  // Protruding control panel deck (x=20..107, y=64..77)
  c.fillPoly(
    [
      [27, 62],
      [101, 62],
      [108, 75],
      [20, 75],
    ],
    PAL.LINE,
  );
  c.rect(20, 75, 88, 6, PAL.PANEL);

  // Lower cabinet pedestal (x=28..99, y=81..120)
  c.rect(28, 81, 72, 39, PAL.PANEL);
  // Cabinet side trim rails (purple grid accent)
  c.vline(28, 24, 38, PAL.GRID);
  c.vline(99, 24, 38, PAL.GRID);
  c.vline(29, 81, 39, PAL.GRID);
  c.vline(98, 81, 39, PAL.GRID);

  // Lit Marquee box
  c.rect(31, 10, 66, 11, PAL.NIGHT);
  c.rect(32, 11, 64, 9, PAL.CORAL);
  c.hline(32, 11, 64, PAL.CORAL_HI);
  c.hline(32, 19, 64, PAL.CORAL_DARK);
  c.rect(34, 12, 10, 7, PAL.GRID);
  c.rect(84, 12, 10, 7, PAL.GRID);
  c.drawTinyText(54, 13, "TAMAL", PAL.INK, 1);

  // Recessed CRT screen bezel
  c.rect(34, 27, 60, 32, PAL.NIGHT);
  c.strokeRect(34, 27, 60, 32, PAL.LINE);
  c.rect(37, 30, 54, 26, PAL.VOID);
  // Mini synthwave grid + horizon glow on CRT screen!
  c.hline(37, 44, 54, PAL.GRID);
  c.hline(37, 48, 54, PAL.LINE);
  c.hline(37, 53, 54, PAL.GRID);
  c.line(54, 44, 42, 55, PAL.GRID);
  c.line(64, 44, 64, 55, PAL.GRID);
  c.line(74, 44, 86, 55, PAL.GRID);
  // Tiny glowing tamal/sprite on screen + CRT glass glint
  c.rect(59, 36, 10, 6, PAL.HUSK);
  c.rect(61, 37, 6, 3, PAL.CORAL);
  c.line(40, 37, 45, 32, PAL.COIN);
  c.line(43, 39, 49, 33, PAL.COIN);

  // Control deck bevel & joysticks + buttons
  c.hline(27, 62, 74, PAL.PLATE);
  c.hline(20, 75, 88, PAL.GRID);
  c.hline(20, 80, 88, PAL.NIGHT);

  // Player 1 Joystick + 3 buttons
  c.vline(39, 63, 7, PAL.COIN);
  c.fillCircle(39, 62, 3, PAL.CORAL);
  c.set(38, 60, PAL.INK);
  c.rect(47, 67, 4, 3, PAL.PLATE);
  c.rect(53, 66, 4, 3, PAL.HUSK);
  c.rect(59, 67, 4, 3, PAL.CORAL);

  // Player 2 Joystick + 3 buttons
  c.vline(70, 63, 7, PAL.COIN);
  c.fillCircle(70, 62, 3, PAL.PLATE);
  c.set(69, 60, PAL.INK);
  c.rect(78, 67, 4, 3, PAL.CORAL);
  c.rect(84, 66, 4, 3, PAL.HUSK);
  c.rect(90, 67, 4, 3, PAL.OK);

  // Coin door on lower pedestal
  c.rect(46, 86, 36, 26, PAL.LINE);
  c.strokeRect(46, 86, 36, 26, PAL.PLATE);
  c.hline(47, 87, 34, PAL.COIN);
  // Twin glowing coral/husk coin reject buttons
  c.rect(53, 91, 8, 9, PAL.NIGHT);
  c.rect(55, 93, 4, 5, PAL.CORAL);
  c.set(56, 94, PAL.CORAL_HI);
  c.rect(67, 91, 8, 9, PAL.NIGHT);
  c.rect(69, 93, 4, 5, PAL.CORAL);
  c.set(70, 94, PAL.CORAL_HI);
  // Coin return trays
  c.rect(54, 103, 6, 5, PAL.VOID);
  c.rect(68, 103, 6, 5, PAL.VOID);

  // Kickplate base
  c.rect(28, 116, 72, 4, PAL.NIGHT);
  c.hline(28, 115, 72, PAL.LINE);

  c.applyOutline(PAL.VOID);
  return c;
}

/**
 * Station Front (128x128) — inspired directly by _source/consoles/GamePi_Custom_BatoceraLinux.jpg:
 * Retroflag NESPi-style "GAME 3 Pi ENTERTAINMENT SYSTEM" mini-console front elevation.
 */
function drawConsoleStationFront() {
  const c = new PixelCanvas(128, 128);
  // Console sits centered horizontally, slightly bottom-weighted with crisp shadow base
  // Top beige/silver-platinum lid (x=14..113, y=34..78)
  c.rect(14, 34, 100, 44, PAL.MUTED);
  c.rect(15, 34, 98, 10, PAL.COIN); // upper bevel face
  c.hline(14, 34, 100, PAL.INK);
  c.vline(14, 34, 44, PAL.COIN);
  c.vline(113, 34, 44, PAL.LINE);

  // Iconic right-side vent louver band (x=82..106, y=34..78)
  c.rect(82, 34, 24, 44, PAL.LILAC);
  for (let vy = 36; vy <= 74; vy += 3) {
    c.hline(83, vy, 22, PAL.LINE);
    c.hline(83, vy + 1, 22, PAL.COIN);
  }
  // Dark vertical accent stripe on right (from NESPi case)
  c.rect(82, 62, 24, 16, PAL.PANEL);
  c.hline(82, 62, 24, PAL.NIGHT);

  // Hinged front cartridge door (left-center, x=18..78, y=46..77)
  c.rect(18, 46, 60, 31, PAL.LILAC);
  c.hline(18, 46, 60, PAL.INK);
  c.vline(18, 46, 31, PAL.COIN);
  c.vline(77, 46, 31, PAL.LINE);
  c.hline(18, 76, 60, PAL.LINE);
  // Coral "GAME 3 Pi" emblem & accent rule on door (matching the red print in photo)
  c.drawTinyText(23, 53, "GAME 3 PI", PAL.CORAL, 1);
  c.hline(23, 60, 49, PAL.CORAL_DARK);
  c.hline(23, 62, 40, PAL.CORAL);
  // Bottom pull-tab latch under door
  c.rect(42, 77, 12, 3, PAL.COIN);

  // Lower dark grey/indigo chassis (x=16..111, y=78..100)
  c.rect(16, 78, 96, 22, PAL.LINE);
  c.rect(17, 78, 94, 2, PAL.PANEL);
  c.hline(16, 99, 96, PAL.PANEL);

  // Power & Reset buttons + DMG-green power LED on lower-left
  c.rect(22, 85, 11, 7, PAL.PANEL);
  c.hline(23, 86, 9, PAL.MUTED);
  c.rect(36, 85, 11, 7, PAL.PANEL);
  c.hline(37, 86, 9, PAL.MUTED);
  c.rect(22, 82, 3, 2, PAL.OK); // Power LED!

  // Twin controller / USB ports on lower-right
  c.rect(68, 83, 16, 11, PAL.PANEL);
  c.rect(70, 85, 12, 7, PAL.VOID);
  c.hline(72, 88, 8, PAL.PLATE);
  c.rect(88, 83, 16, 11, PAL.PANEL);
  c.rect(90, 85, 12, 7, PAL.VOID);
  c.hline(92, 88, 8, PAL.PLATE);

  // Rubber feet
  c.rect(20, 100, 12, 4, PAL.PANEL);
  c.rect(96, 100, 12, 4, PAL.PANEL);

  c.applyOutline(PAL.VOID);
  return c;
}

/**
 * Station 3/4 View (128x128) — mirrors the exact 3/4 camera angle of
 * _source/consoles/GamePi_Custom_BatoceraLinux.jpg!
 */
function drawConsoleStation3q() {
  const c = new PixelCanvas(128, 128);

  // Isometric / 3-quarter coordinates matching the photo's perspective:
  // Back-top corner (68, 22), Left-top (14, 42), Front-center-top (46, 66), Right-top (112, 44)
  // 1. Lower dark base chassis
  c.fillPoly(
    [
      [16, 62],
      [48, 86],
      [111, 63],
      [111, 80],
      [48, 106],
      [16, 80],
    ],
    PAL.PANEL,
  );
  // Right-side base lighter plane
  c.fillPoly(
    [
      [48, 86],
      [111, 63],
      [111, 80],
      [48, 106],
    ],
    PAL.LINE,
  );

  // 2. Main upper shell sides
  // Left-front wall
  c.fillPoly(
    [
      [14, 42],
      [48, 68],
      [48, 89],
      [14, 62],
    ],
    PAL.MUTED,
  );
  // Right-front wall
  c.fillPoly(
    [
      [48, 68],
      [113, 44],
      [113, 64],
      [48, 89],
    ],
    PAL.LILAC,
  );

  // 3. Top deck plane
  c.fillPoly(
    [
      [68, 20],
      [113, 44],
      [48, 68],
      [14, 42],
    ],
    PAL.COIN,
  );

  // Subtle top bevel & edge separation
  c.line(14, 42, 48, 68, PAL.INK);
  c.line(48, 68, 113, 44, PAL.INK);
  c.line(68, 20, 14, 42, PAL.INK);
  c.line(48, 68, 48, 89, PAL.LINE);

  // 4. Right-side recessed louver band & dark stripe (running back-to-front on right side of top)
  // Band from ~65% across top edge toward back-right
  c.fillPoly(
    [
      [57, 25],
      [74, 34],
      [101, 48],
      [84, 54],
    ],
    PAL.LILAC,
  );
  // Louver ribs along the band
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const lx1 = Math.round(59 + t * 25);
    const ly1 = Math.round(26 + t * 26);
    const lx2 = lx1 + 14;
    const ly2 = ly1 - 5;
    c.line(lx1, ly1, lx2, ly2, PAL.LINE);
    c.line(lx1 + 1, ly1 + 1, lx2 + 1, ly2 + 1, PAL.INK);
  }
  // Dark stripe wrapping down the front-right corner (x=86..101)
  c.fillPoly(
    [
      [85, 53],
      [101, 47],
      [101, 68],
      [85, 75],
    ],
    PAL.PANEL,
  );
  c.fillPoly(
    [
      [75, 48],
      [90, 42],
      [101, 47],
      [85, 53],
    ],
    PAL.LINE,
  );

  // 5. Raised hinged front flap ("GAME 3 Pi" door on front-right face)
  c.fillPoly(
    [
      [50, 66],
      [83, 54],
      [83, 76],
      [50, 88],
    ],
    PAL.COIN,
  );
  // Flap top lip
  c.fillPoly(
    [
      [44, 62],
      [77, 50],
      [83, 54],
      [50, 66],
    ],
    PAL.INK,
  );
  c.line(50, 66, 50, 88, PAL.LILAC);
  c.line(50, 88, 83, 76, PAL.LINE);
  c.line(83, 54, 83, 76, PAL.LINE);
  // Coral "GAME 3 Pi" stripes on the angled door
  c.line(54, 71, 67, 66, PAL.CORAL);
  c.line(54, 72, 67, 67, PAL.CORAL_DARK);
  c.line(54, 77, 78, 68, PAL.CORAL);
  c.line(54, 80, 72, 73, PAL.CORAL_DARK);

  // 6. Left side HDMI / USB port hint (matching the side cable port in photo)
  c.fillPoly(
    [
      [21, 56],
      [33, 65],
      [33, 73],
      [21, 64],
    ],
    PAL.VOID,
  );
  c.line(23, 60, 31, 66, PAL.PLATE);

  // 7. Front-lower Power/Reset & green LED
  c.fillPoly(
    [
      [35, 81],
      [44, 88],
      [44, 94],
      [35, 87],
    ],
    PAL.VOID,
  );
  c.set(37, 85, PAL.OK);
  c.set(38, 86, PAL.OK);

  c.applyOutline(PAL.VOID);
  return c;
}

/* ============================================================================
 * 3. EXPORT + QUANTISATION + SHEET PACKING + VERIFICATION
 * ========================================================================== */

async function quantisePng8WithAlpha(inPng, outPng) {
  execFileSync("magick", [
    inPng,
    "(",
    PALETTE_PATH,
    "xc:none",
    "+append",
    "-write",
    "mpr:pal",
    "+delete",
    ")",
    "+dither",
    "-remap",
    "mpr:pal",
    "-strip",
    `PNG8:${outPng}`,
  ]);
}

async function exportQuantisedPair(canvas, outPng, outWebp) {
  const tmpPng = path.join(
    os.tmpdir(),
    `tr-f3-${process.pid}-${Date.now()}-${path.basename(outPng)}`,
  );
  await sharp(canvas.data, {
    raw: { width: canvas.w, height: canvas.h, channels: 4 },
  })
    .png()
    .toFile(tmpPng);

  await quantisePng8WithAlpha(tmpPng, outPng);
  fs.unlinkSync(tmpPng);

  // Verify PNG8 indexed transparency + <= 16 colors
  const meta = await sharp(outPng).metadata();
  if (!meta.hasAlpha) {
    throw new Error(`${outPng} lost alpha channel during PNG8 quantisation`);
  }
  const idInfo = execFileSync(
    "magick",
    ["identify", "-format", "%[channels] %k", outPng],
    { encoding: "utf8" },
  ).trim();
  const [channels, colorCountStr] = idInfo.split(/\s+/);
  const colorCount = Number(colorCountStr);
  if (!channels.includes("a")) {
    throw new Error(`${outPng} is not sRGBA (${idInfo})`);
  }
  if (colorCount > 16) {
    throw new Error(`${outPng} has ${colorCount} > 16 unique colors`);
  }

  // Export lossless WebP directly from the quantised PNG8 so palette matches 1:1
  await sharp(outPng).webp({ lossless: true, effort: 6 }).toFile(outWebp);

  const pngBytes = fs.statSync(outPng).size;
  const webpBytes = fs.statSync(outWebp).size;
  return { pngBytes, webpBytes, colorCount };
}

function assertRectNoOverlap(rects, sheetW, sheetH, label) {
  for (let i = 0; i < rects.length; i++) {
    const a = rects[i];
    if (a.x < 0 || a.y < 0 || a.x + a.w > sheetW || a.y + a.h > sheetH) {
      throw new Error(
        `[${label}] Rect ${a.name} (${JSON.stringify(a)}) out of bounds ${sheetW}x${sheetH}`,
      );
    }
    for (let j = i + 1; j < rects.length; j++) {
      const b = rects[j];
      const overlap =
        a.x < b.x + b.w &&
        a.x + a.w > b.x &&
        a.y < b.y + b.h &&
        a.y + a.h > b.y;
      if (overlap) {
        throw new Error(`[${label}] Overlap between ${a.name} and ${b.name}`);
      }
    }
  }
}

async function generateApprovalSheet(shells, consoles) {
  fs.mkdirSync(APPROVALS_DIR, { recursive: true });
  const W = 1280;
  const H = 1340;

  // Background in Night Arcade #150E28
  const bg = await sharp({
    create: { width: W, height: H, channels: 4, background: "#150E28" },
  })
    .png()
    .toBuffer();

  const composites = [];

  // Header panel SVG
  const headerSvg = Buffer.from(`
    <svg width="${W}" height="82" xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="${W}" height="82" fill="#1C0D2F"/>
      <rect x="0" y="80" width="${W}" height="2" fill="#402563"/>
      <text x="32" y="36" font-family="monospace" font-size="22" font-weight="bold" fill="#FEFEFC">TR-F3 — CARTRIDGE SHELLS &amp; CONSOLE SPRITES (APPROVAL SHEET)</text>
      <text x="32" y="62" font-family="monospace" font-size="14" fill="#B8A9E0">Palette: tools/palettes/extended-night.png (PNG-8, &lt;= 16 colors) | Shells: 80x96 + 10x96 side (60x54 cutout @ 10,26) | Consoles: 128x128</text>
    </svg>
  `);
  composites.push({ input: headerSvg, left: 0, top: 0 });

  // Section 1: Cartridges (3 columns x 2 rows)
  const sampleCovers = [
    "naia-160.webp",
    "el-tesoro-de-boturini-160.webp",
    "super-penguin-rescue-64-160.webp",
    "frutiger-escape-160.webp",
    "dani-mi-verdad-e0-160.webp",
    "supermassive-whitehole-160.webp",
  ];

  const colW = 400;
  const startX = 32;
  const startY = 104;

  for (let i = 0; i < shells.length; i++) {
    const s = shells[i];
    const col = i % 3;
    const row = Math.floor(i / 3);
    const cx = startX + col * (colW + 12);
    const cy = startY + row * 282;

    // Card frame SVG with tri-theme Night/DMG/Day bands behind left 2x shell
    const cardBgSvg = Buffer.from(`
      <svg width="${colW}" height="266" xmlns="http://www.w3.org/2000/svg">
        <rect x="0" y="0" width="${colW}" height="266" fill="#27183A" stroke="#402563" stroke-width="2"/>
        <text x="14" y="24" font-family="monospace" font-size="15" font-weight="bold" fill="#E78889">${s.id.toUpperCase()}</text>
        <text x="108" y="24" font-family="monospace" font-size="11" fill="#A89BC4">2x Night/DMG/Day + side | cover 2x</text>
        <!-- Tri-theme backdrop behind left 2x front shell (160x192) -->
        <rect x="14" y="34" width="160" height="64" fill="#1C0D2F"/>
        <rect x="14" y="98" width="160" height="64" fill="#0F380F"/>
        <rect x="14" y="162" width="160" height="64" fill="#F6EEE3"/>
        <!-- Backdrop behind 2x side -->
        <rect x="180" y="34" width="20" height="192" fill="#1C0D2F"/>
        <!-- Backdrop behind 2x cover composite -->
        <rect x="214" y="34" width="160" height="192" fill="#1C0D2F"/>
        <!-- Palette bar at bottom -->
        <rect x="14" y="234" width="372" height="22" fill="#150E28"/>
      </svg>
    `);
    composites.push({ input: cardBgSvg, left: cx, top: cy });

    // 2x Front shell + 2x Side strip on Night/DMG/Day swatch
    const front2x = await sharp(s.frontPng)
      .resize(160, 192, { kernel: sharp.kernel.nearest })
      .png()
      .toBuffer();
    const side2x = await sharp(s.sidePng)
      .resize(20, 192, { kernel: sharp.kernel.nearest })
      .png()
      .toBuffer();
    composites.push({ input: front2x, left: cx + 14, top: cy + 34 });
    composites.push({ input: side2x, left: cx + 180, top: cy + 34 });

    // 2x Composite preview: sample 10:9 cover scaled to 120x108 behind front2x at (10*2, 26*2) = (20, 52)
    const coverPath = path.join(
      COVERS_DIR,
      sampleCovers[i % sampleCovers.length],
    );
    if (fs.existsSync(coverPath)) {
      const coverBuf = await sharp(coverPath)
        .ensureAlpha()
        .resize(120, 108, { fit: "cover" })
        .png()
        .toBuffer();
      composites.push({
        input: coverBuf,
        left: cx + 214 + 20,
        top: cy + 34 + 52,
      });
    }
    composites.push({ input: front2x, left: cx + 214, top: cy + 34 });

    // Palette swatches at bottom + label
    const swatchRects = s.palette
      .map(
        (hex, k) =>
          `<rect x="${k * 16}" y="2" width="14" height="14" fill="${hex}" stroke="#402563" stroke-width="1"/>`,
      )
      .join("");
    const swSvg = Buffer.from(
      `<svg width="364" height="18" xmlns="http://www.w3.org/2000/svg">${swatchRects}<text x="${s.palette.length * 16 + 6}" y="13" font-family="monospace" font-size="11" fill="#A89BC4">${s.palette.length}c + alpha</text></svg>`,
    );
    composites.push({ input: swSvg, left: cx + 18, top: cy + 236 });
  }

  // Section 2: Consoles (4 across, showing 2x on Night/DMG/Day swatches + 4x detail crop)
  const conStartY = 678;
  const conHeaderSvg = Buffer.from(`
    <svg width="${W - 64}" height="34" xmlns="http://www.w3.org/2000/svg">
      <text x="0" y="22" font-family="monospace" font-size="18" font-weight="bold" fill="#FEFEFC">CONSOLE HARDWARE SPRITES (128x128 -> 2x on Night / DMG / Day + 4x Detail)</text>
    </svg>
  `);
  composites.push({ input: conHeaderSvg, left: 32, top: conStartY });

  const conW = 294;
  for (let i = 0; i < consoles.length; i++) {
    const con = consoles[i];
    const cx = 32 + i * (conW + 13);
    const cy = conStartY + 42;
    const isProvisional = con.id.startsWith("console-station");
    const tag = isProvisional ? "PROVISIONAL (D-05)" : "FINAL CANDIDATE";
    const tagColor = isProvisional ? "#D19574" : "#8BAC0F";

    // Night, DMG, Day tri-band backdrop behind 2x sprite (256x256)
    const conCardSvg = Buffer.from(`
      <svg width="${conW}" height="590" xmlns="http://www.w3.org/2000/svg">
        <rect x="0" y="0" width="${conW}" height="590" fill="#27183A" stroke="#402563" stroke-width="2"/>
        <text x="14" y="24" font-family="monospace" font-size="14" font-weight="bold" fill="#FEFEFC">${con.id}</text>
        <text x="14" y="42" font-family="monospace" font-size="11" fill="${tagColor}">${tag}</text>
        <!-- Tri-theme backdrop behind 2x sprite -->
        <rect x="19" y="52" width="256" height="86" fill="#1C0D2F"/>
        <rect x="19" y="138" width="256" height="85" fill="#0F380F"/>
        <rect x="19" y="223" width="256" height="85" fill="#F6EEE3"/>
        <text x="24" y="66" font-family="monospace" font-size="10" fill="#A89BC4">NIGHT</text>
        <text x="24" y="152" font-family="monospace" font-size="10" fill="#9BBC0F">DMG</text>
        <text x="24" y="237" font-family="monospace" font-size="10" fill="#2A1A33">DAY</text>
        <!-- 4x Detail crop box -->
        <rect x="19" y="322" width="256" height="256" fill="#1C0D2F" stroke="#402563" stroke-width="1"/>
      </svg>
    `);
    composites.push({ input: conCardSvg, left: cx, top: cy });

    const con2x = await sharp(con.pngPath)
      .resize(256, 256, { kernel: sharp.kernel.nearest })
      .toBuffer();
    composites.push({ input: con2x, left: cx + 19, top: cy + 52 });

    // 4x center 64x64 detail crop -> 256x256
    const con4x = await sharp(con.pngPath)
      .extract({ left: 32, top: 32, width: 64, height: 64 })
      .resize(256, 256, { kernel: sharp.kernel.nearest })
      .toBuffer();
    composites.push({ input: con4x, left: cx + 19, top: cy + 322 });
  }

  const sheetOut = path.join(APPROVALS_DIR, "F3-shells-consoles-sheet.png");
  await sharp(bg)
    .composite(composites)
    .png({ compressionLevel: 9 })
    .toFile(sheetOut);
  return sheetOut;
}

async function main() {
  fs.mkdirSync(CARTRIDGES_DIR, { recursive: true });
  fs.mkdirSync(CONSOLES_DIR, { recursive: true });
  fs.mkdirSync(APPROVALS_DIR, { recursive: true });

  const shellSpecs = [
    { id: "gameboy", drawFront: drawGameboyFront, drawSide: drawGameboySide },
    { id: "arcade", drawFront: drawArcadeFront, drawSide: drawArcadeSide },
    { id: "n64", drawFront: drawN64Front, drawSide: drawN64Side },
    { id: "pc", drawFront: drawPcFront, drawSide: drawPcSide },
    { id: "vr", drawFront: drawVrFront, drawSide: drawVrSide },
    { id: "generic", drawFront: drawGenericFront, drawSide: drawGenericSide },
  ];

  const shellResults = [];
  for (const spec of shellSpecs) {
    const front = spec.drawFront();
    const side = spec.drawSide();
    if (front.w !== 80 || front.h !== 96)
      throw new Error(`${spec.id} front wrong dims`);
    if (side.w !== 10 || side.h !== 96)
      throw new Error(`${spec.id} side wrong dims`);

    const frontPng = path.join(CARTRIDGES_DIR, `${spec.id}.png`);
    const frontWebp = path.join(CARTRIDGES_DIR, `${spec.id}.webp`);
    const sidePng = path.join(CARTRIDGES_DIR, `${spec.id}-side.png`);
    const sideWebp = path.join(CARTRIDGES_DIR, `${spec.id}-side.webp`);

    const fSizes = await exportQuantisedPair(front, frontPng, frontWebp);
    const sSizes = await exportQuantisedPair(side, sidePng, sideWebp);

    for (const [label, sz] of [
      [`${spec.id}.png`, fSizes.pngBytes],
      [`${spec.id}.webp`, fSizes.webpBytes],
      [`${spec.id}-side.png`, sSizes.pngBytes],
      [`${spec.id}-side.webp`, sSizes.webpBytes],
    ]) {
      if (sz > MAX_SINGLE_BYTES) {
        throw new Error(`${label} exceeded 8 KB budget: ${sz} B`);
      }
    }

    // Verify 60x54+10+26 mean alpha == 0 via magick
    const alphaCheck = execFileSync(
      "magick",
      [
        frontPng,
        "-crop",
        "60x54+10+26",
        "+repage",
        "-format",
        "%[fx:mean.a]",
        "info:",
      ],
      { encoding: "utf8" },
    ).trim();
    if (Number(alphaCheck) !== 0) {
      throw new Error(
        `${spec.id}.png labelWindow mean alpha expected 0, got ${alphaCheck}`,
      );
    }

    shellResults.push({
      id: spec.id,
      front,
      side,
      frontPng,
      sidePng,
      palette: front.usedPalette(),
      fSizes,
      sSizes,
    });
  }

  // Pack shells-sheet.{png,webp,json} in a clean 3x2 grid (pad 4px)
  const pad = 4;
  const gap = 2;
  const cellW = 80 + gap + 10; // 92
  const cellH = 96;
  const cols = 3;
  const rows = 2;
  const sheetW = pad + cols * (cellW + pad); // 292
  const sheetH = pad + rows * (cellH + pad); // 204

  const shellSheetComposites = [];
  const shellsMeta = {
    sheet: { w: sheetW, h: sheetH },
    sprites: {},
  };
  const shellRects = [];

  for (let i = 0; i < shellResults.length; i++) {
    const s = shellResults[i];
    const col = i % cols;
    const row = Math.floor(i / cols);
    const fx = pad + col * (cellW + pad);
    const fy = pad + row * (cellH + pad);
    const sx = fx + 80 + gap;
    const sy = fy;

    shellSheetComposites.push({ input: s.frontPng, left: fx, top: fy });
    shellSheetComposites.push({ input: s.sidePng, left: sx, top: sy });

    const frameRect = { x: fx, y: fy, w: 80, h: 96 };
    const sideRect = { x: sx, y: sy, w: 10, h: 96 };
    shellRects.push({ name: `${s.id}.frame`, ...frameRect });
    shellRects.push({ name: `${s.id}.side`, ...sideRect });

    shellsMeta.sprites[s.id] = {
      frame: frameRect,
      side: sideRect,
      labelWindow: { ...LABEL_WINDOW },
      palette: s.palette,
    };
  }
  assertRectNoOverlap(shellRects, sheetW, sheetH, "shells-sheet");

  const shellsRawPng = path.join(
    os.tmpdir(),
    `tr-f3-shells-sheet-${process.pid}.png`,
  );
  await sharp({
    create: {
      width: sheetW,
      height: sheetH,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite(shellSheetComposites)
    .png()
    .toFile(shellsRawPng);

  const shellsSheetPng = path.join(CARTRIDGES_DIR, "shells-sheet.png");
  const shellsSheetWebp = path.join(CARTRIDGES_DIR, "shells-sheet.webp");
  const shellsSheetJson = path.join(CARTRIDGES_DIR, "shells-sheet.json");

  await quantisePng8WithAlpha(shellsRawPng, shellsSheetPng);
  fs.unlinkSync(shellsRawPng);
  await sharp(shellsSheetPng)
    .webp({ lossless: true, effort: 6 })
    .toFile(shellsSheetWebp);
  fs.writeFileSync(
    shellsSheetJson,
    JSON.stringify(shellsMeta, null, 2) + "\n",
    "utf8",
  );

  const shellsSheetPngSize = fs.statSync(shellsSheetPng).size;
  if (shellsSheetPngSize > MAX_SHEET_BYTES) {
    throw new Error(`shells-sheet.png exceeded 30 KB: ${shellsSheetPngSize} B`);
  }

  // Consoles (4x 128x128)
  const consoleSpecs = [
    { id: "console-dmg", draw: drawConsoleDmg, provisional: false },
    { id: "console-arcade", draw: drawConsoleArcade, provisional: false },
    {
      id: "console-station-front",
      draw: drawConsoleStationFront,
      provisional: true,
    },
    { id: "console-station-3q", draw: drawConsoleStation3q, provisional: true },
  ];

  const consoleResults = [];
  for (const spec of consoleSpecs) {
    const canvas = spec.draw();
    if (canvas.w !== 128 || canvas.h !== 128)
      throw new Error(`${spec.id} wrong dims`);

    const pngPath = path.join(CONSOLES_DIR, `${spec.id}.png`);
    const webpPath = path.join(CONSOLES_DIR, `${spec.id}.webp`);
    const sizes = await exportQuantisedPair(canvas, pngPath, webpPath);

    if (
      sizes.pngBytes > MAX_SINGLE_BYTES ||
      sizes.webpBytes > MAX_SINGLE_BYTES
    ) {
      throw new Error(
        `${spec.id} exceeded 8 KB budget: PNG=${sizes.pngBytes}, WebP=${sizes.webpBytes}`,
      );
    }

    consoleResults.push({
      id: spec.id,
      pngPath,
      webpPath,
      palette: canvas.usedPalette(),
      provisional: spec.provisional,
      sizes,
    });
  }

  // Pack consoles-sheet.{png,webp,json} in 2x2 grid (pad 4px)
  const cPad = 4;
  const cSheetW = cPad + 2 * (128 + cPad); // 268
  const cSheetH = cPad + 2 * (128 + cPad); // 268
  const conComposites = [];
  const conMeta = {
    sheet: { w: cSheetW, h: cSheetH },
    sprites: {},
  };
  const conRects = [];

  for (let i = 0; i < consoleResults.length; i++) {
    const con = consoleResults[i];
    const col = i % 2;
    const row = Math.floor(i / 2);
    const fx = cPad + col * (128 + cPad);
    const fy = cPad + row * (128 + cPad);

    conComposites.push({ input: con.pngPath, left: fx, top: fy });
    const frameRect = { x: fx, y: fy, w: 128, h: 128 };
    conRects.push({ name: con.id, ...frameRect });
    conMeta.sprites[con.id] = {
      frame: frameRect,
      palette: con.palette,
      provisional: con.provisional,
    };
  }
  assertRectNoOverlap(conRects, cSheetW, cSheetH, "consoles-sheet");

  const conRawPng = path.join(
    os.tmpdir(),
    `tr-f3-consoles-sheet-${process.pid}.png`,
  );
  await sharp({
    create: {
      width: cSheetW,
      height: cSheetH,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite(conComposites)
    .png()
    .toFile(conRawPng);

  const consolesSheetPng = path.join(CONSOLES_DIR, "consoles-sheet.png");
  const consolesSheetWebp = path.join(CONSOLES_DIR, "consoles-sheet.webp");
  const consolesSheetJson = path.join(CONSOLES_DIR, "consoles-sheet.json");

  await quantisePng8WithAlpha(conRawPng, consolesSheetPng);
  fs.unlinkSync(conRawPng);
  await sharp(consolesSheetPng)
    .webp({ lossless: true, effort: 6 })
    .toFile(consolesSheetWebp);
  fs.writeFileSync(
    consolesSheetJson,
    JSON.stringify(conMeta, null, 2) + "\n",
    "utf8",
  );

  const approvalPath = await generateApprovalSheet(
    shellResults,
    consoleResults,
  );

  console.log(
    "TR-F3 generated all cartridge shells, console sprites, sheets, and approval sheet:",
  );
  for (const s of shellResults) {
    console.log(
      `  - ${s.id}: PNG ${s.fSizes.pngBytes} B / WebP ${s.fSizes.webpBytes} B | side: PNG ${s.sSizes.pngBytes} B / WebP ${s.sSizes.webpBytes} B (${s.palette.length} colors)`,
    );
  }
  console.log(
    `  - shells-sheet: PNG ${shellsSheetPngSize} B / WebP ${fs.statSync(shellsSheetWebp).size} B (${sheetW}x${sheetH})`,
  );
  for (const c of consoleResults) {
    console.log(
      `  - ${c.id}: PNG ${c.sizes.pngBytes} B / WebP ${c.sizes.webpBytes} B (${c.palette.length} colors)${c.provisional ? " [provisional D-05]" : ""}`,
    );
  }
  console.log(
    `  - consoles-sheet: PNG ${fs.statSync(consolesSheetPng).size} B / WebP ${fs.statSync(consolesSheetWebp).size} B (${cSheetW}x${cSheetH})`,
  );
  console.log(
    `  - approval sheet: ${path.relative(ROOT, approvalPath)} (${fs.statSync(approvalPath).size} B)`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
