#!/usr/bin/env node
/**
 * TR-F4 — UI Kit & Team Portrait Generator
 *
 * Generates all TR-F4 pixel-art UI assets deterministically from integer grids
 * and canonical palettes in tools/palettes/:
 *   - U-01: assets/img/ui/panel-9slice-{mask,night,dmg,day}.png (24x24, corner 6, PNG-8)
 *   - E-05: assets/img/ui/crt-frame-9slice.{png,webp} (48x48, corner 12, PNG-8 + lossless WebP)
 *   - U-03: assets/img/ui/icons/*.svg (25 new crisp <rect> SVGs, preserving 16 existing)
 *           + assets/img/ui/icons/png/*.png (41 x 16x16 1-bit PNG-8 masks)
 *   - U-05: assets/img/ui/glyphs/{dpad,a,b,start,select}.{svg,png} (16x16)
 *   - U-04: assets/img/ui/cursor-hand.png (hotspot 5,1) & cursor-hand-press.png (hotspot 5,2) (16x16)
 *   - U-06: assets/img/ui/ribbons/ribbon-{new,jam,web,gb,year}.png (24x12 / 32x12)
 *   - C-03: assets/img/ui/badges/platform-{pc,vr,gb,browser,arduboy,arcade,jam}.{png,webp} (32x32)
 *   - U-07: assets/img/ui/trophies/trophy-{first-boot,theme-hopper,cart-collector,night-owl,konami,high-scorer,explorer,completionist,locked}.{png,webp} (24x24)
 *   - T-01: assets/img/team/jaime-hdz{,-idle}.{png,webp} & placeholder-{caffeineworks,d-corona,seb-porthoz}{,-idle}.{png,webp} (64x64)
 *   - Contact sheet: docs/99-archive/v0.4-redesign/approvals/F4-uikit-contact-sheet.png
 *
 * Usage:
 *   node tools/make-f4-uikit.mjs
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const PALETTES = {
  night: path.join(ROOT, "tools/palettes/night.png"),
  dmg: path.join(ROOT, "tools/palettes/dmg.png"),
  day: path.join(ROOT, "tools/palettes/day.png"),
  ext: path.join(ROOT, "tools/palettes/extended-night.png"),
};

const UI_DIR = path.join(ROOT, "assets/img/ui");
const ICONS_DIR = path.join(UI_DIR, "icons");
const ICONS_PNG_DIR = path.join(ICONS_DIR, "png");
const GLYPHS_DIR = path.join(UI_DIR, "glyphs");
const RIBBONS_DIR = path.join(UI_DIR, "ribbons");
const BADGES_DIR = path.join(UI_DIR, "badges");
const TROPHIES_DIR = path.join(UI_DIR, "trophies");
const TEAM_DIR = path.join(ROOT, "assets/img/team");
const APPROVALS_DIR = path.join(
  ROOT,
  "docs/99-archive/v0.4-redesign/approvals",
);

const TMP_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "tr-f4-"));

// Canonical palette RGB values (exact match to tools/palettes/*.png)
const RGB = {
  // Extended Night (16 colors)
  void: [0x15, 0x0e, 0x28], // #150E28
  night: [0x1c, 0x0d, 0x2f], // #1C0D2F
  panel: [0x27, 0x18, 0x3a], // #27183A
  plum: [0x2a, 0x12, 0x45], // #2A1245
  line: [0x40, 0x25, 0x63], // #402563
  grid: [0x7b, 0x3f, 0xbf], // #7B3FBF
  ink: [0xfe, 0xfe, 0xfc], // #FEFEFC
  lilac: [0xb8, 0xa9, 0xe0], // #B8A9E0
  muted: [0xa8, 0x9b, 0xc4], // #A89BC4
  coral: [0xe7, 0x88, 0x89], // #E78889
  coralHi: [0xf4, 0xb1, 0xb1], // #F4B1B1
  coralLo: [0xbf, 0x6c, 0x6a], // #BF6C6A
  husk: [0xd1, 0x95, 0x74], // #D19574
  plate: [0xae, 0xb4, 0xe8], // #AEB4E8
  coin: [0xe2, 0xe6, 0xf3], // #E2E6F3
  ok: [0x8b, 0xac, 0x0f], // #8BAC0F

  // DMG (4 colors)
  dmg0: [0x0f, 0x38, 0x0f], // #0F380F
  dmg1: [0x30, 0x62, 0x30], // #306230
  dmg2: [0x8b, 0xac, 0x0f], // #8BAC0F
  dmg3: [0x9b, 0xbc, 0x0f], // #9BBC0F

  // Day (9 colors)
  dayBg: [0xf6, 0xee, 0xe3], // #F6EEE3
  daySurf: [0xea, 0xdf, 0xd0], // #EADFD0
  dayDeep: [0xe5, 0xd9, 0xc8], // #E5D9C8
  dayLine: [0x8c, 0x77, 0x60], // #8C7760
  dayText: [0x2a, 0x1a, 0x33], // #2A1A33
  dayText2: [0x51, 0x3a, 0x5e], // #513A5E
  dayText3: [0x63, 0x4b, 0x70], // #634B70
  dayAcc: [0x9a, 0x3f, 0x58], // #9A3F58
  dayAccLo: [0x7a, 0x2d, 0x43], // #7A2D43
};

const EXT_CHAR_MAP = {
  ".": null,
  " ": null,
  k: RGB.void,
  n: RGB.night,
  p: RGB.panel,
  u: RGB.plum,
  l: RGB.line,
  g: RGB.grid,
  w: RGB.ink,
  i: RGB.lilac,
  m: RGB.muted,
  c: RGB.coral,
  h: RGB.coralHi,
  d: RGB.coralLo,
  o: RGB.husk,
  b: RGB.plate,
  s: RGB.coin,
  v: RGB.ok,
};

function ensureDirs() {
  for (const dir of [
    UI_DIR,
    ICONS_DIR,
    ICONS_PNG_DIR,
    GLYPHS_DIR,
    RIBBONS_DIR,
    BADGES_DIR,
    TROPHIES_DIR,
    TEAM_DIR,
    APPROVALS_DIR,
  ]) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function createCanvas(w, h) {
  return Buffer.alloc(w * h * 4);
}

function setPx(buf, w, h, x, y, rgb, a = 255) {
  if (x < 0 || x >= w || y < 0 || y >= h || !rgb) return;
  const idx = (y * w + x) * 4;
  buf[idx] = rgb[0];
  buf[idx + 1] = rgb[1];
  buf[idx + 2] = rgb[2];
  buf[idx + 3] = a;
}

function fillRect(buf, w, h, x, y, rw, rh, rgb, a = 255) {
  for (let dy = 0; dy < rh; dy++) {
    for (let dx = 0; dx < rw; dx++) {
      setPx(buf, w, h, x + dx, y + dy, rgb, a);
    }
  }
}

function renderGrid(rows, charMap = EXT_CHAR_MAP) {
  const h = rows.length;
  const w = rows[0].length;
  const buf = createCanvas(w, h);
  for (let y = 0; y < h; y++) {
    const row = rows[y];
    if (row.length !== w) {
      throw new Error(`Grid row ${y} length ${row.length} != ${w}`);
    }
    for (let x = 0; x < w; x++) {
      const ch = row[x];
      if (ch === "." || ch === " ") continue;
      const rgb = charMap[ch];
      if (!rgb) throw new Error(`Unknown palette char '${ch}' at (${x},${y})`);
      setPx(buf, w, h, x, y, rgb, 255);
    }
  }
  return { buf, w, h };
}

let tmpCounter = 0;
async function writePng8(
  buf,
  w,
  h,
  outPath,
  palettePath = PALETTES.ext,
  maxColors = 16,
) {
  const tmpPng = path.join(TMP_DIR, `tmp-${++tmpCounter}.png`);
  await sharp(buf, { raw: { width: w, height: h, channels: 4 } })
    .png()
    .toFile(tmpPng);
  const args = [tmpPng, "+dither"];
  if (palettePath) {
    args.push("-remap", palettePath);
  } else {
    args.push("-colors", String(maxColors));
  }
  args.push("-strip", `PNG8:${outPath}`);
  execFileSync("magick", args);
  return fs.statSync(outPath).size;
}

async function writeLosslessWebpFromPng(pngPath, webpPath) {
  await sharp(pngPath).webp({ lossless: true, effort: 6 }).toFile(webpPath);
  return fs.statSync(webpPath).size;
}

async function writePng8AndWebp(
  buf,
  w,
  h,
  basePath,
  palettePath = PALETTES.ext,
) {
  const pngPath = `${basePath}.png`;
  const webpPath = `${basePath}.webp`;
  const pngBytes = await writePng8(buf, w, h, pngPath, palettePath);
  const webpBytes = await writeLosslessWebpFromPng(pngPath, webpPath);
  return { pngPath, webpPath, pngBytes, webpBytes };
}

/**
 * Convert a 16x16 '.' / '#' grid into minimal merged integer <rect> elements.
 */
function gridToSvgRects(rows) {
  const h = rows.length;
  const w = rows[0].length;
  const grid = rows.map((r) => [...r].map((c) => c !== "." && c !== " "));
  const visited = Array.from({ length: h }, () => Array(w).fill(false));
  const rects = [];

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!grid[y][x] || visited[y][x]) continue;
      let rw = 1;
      while (x + rw < w && grid[y][x + rw] && !visited[y][x + rw]) rw++;
      let rh = 1;
      outer: while (y + rh < h) {
        for (let dx = 0; dx < rw; dx++) {
          if (!grid[y + rh][x + dx] || visited[y + rh][x + dx]) break outer;
        }
        rh++;
      }
      for (let dy = 0; dy < rh; dy++) {
        for (let dx = 0; dx < rw; dx++) {
          visited[y + dy][x + dx] = true;
        }
      }
      rects.push({ x, y, width: rw, height: rh });
    }
  }
  return rects;
}

function buildSvgFromGrid(rows, fill = "#fff") {
  const rects = gridToSvgRects(rows);
  const lines = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="16" height="16" shape-rendering="crispEdges" fill="${fill}">`,
    ...rects.map(
      (r) =>
        `  <rect x="${r.x}" y="${r.y}" width="${r.width}" height="${r.height}"/>`,
    ),
    `</svg>`,
  ];
  return lines.join("\n") + "\n";
}

function parseSvgRects(svgText) {
  const rects = [];
  const re = /<rect\b([^>]*)\/?>/g;
  let m;
  while ((m = re.exec(svgText)) !== null) {
    const attrs = m[1];
    const getNum = (name, def = 0) => {
      const am = attrs.match(new RegExp(`\\b${name}=["']([0-9]+)["']`));
      return am ? Number(am[1]) : def;
    };
    rects.push({
      x: getNum("x"),
      y: getNum("y"),
      width: getNum("width", 1),
      height: getNum("height", 1),
    });
  }
  return rects;
}

async function rasterizeSvgToMaskPng8(svgPath, pngOutPath) {
  const svgText = fs.readFileSync(svgPath, "utf8");
  const rects = parseSvgRects(svgText);
  const buf = createCanvas(16, 16);
  for (const r of rects) {
    fillRect(buf, 16, 16, r.x, r.y, r.width, r.height, RGB.ink, 255);
  }
  const tmpPng = path.join(TMP_DIR, `icon-mask-${++tmpCounter}.png`);
  await sharp(buf, { raw: { width: 16, height: 16, channels: 4 } })
    .png()
    .toFile(tmpPng);
  execFileSync("magick", [
    tmpPng,
    "+dither",
    "-colors",
    "2",
    "-strip",
    `PNG8:${pngOutPath}`,
  ]);
  return fs.statSync(pngOutPath).size;
}

/* ============================================================================
 * 1. U-01: 9-Slice Panels (24x24, corner 6)
 * ========================================================================== */
async function generatePanel9Slices() {
  const w = 24;
  const h = 24;
  const results = [];

  // Mask (1-bit alpha mask for CSS mask/border-image tinting)
  {
    const buf = createCanvas(w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        // Stepped outer corner cutouts
        if ((x === 0 || x === 23) && (y === 0 || y === 23)) continue;
        const inEdge = x < 2 || x > 21 || y < 2 || y > 21;
        const innerCornerStep = (x === 2 || x === 21) && (y === 2 || y === 21);
        if (inEdge || innerCornerStep) {
          setPx(buf, w, h, x, y, RGB.ink, 255);
        }
      }
    }
    const outPath = path.join(UI_DIR, "panel-9slice-mask.png");
    const tmp = path.join(TMP_DIR, `panel-mask.png`);
    await sharp(buf, { raw: { width: w, height: h, channels: 4 } })
      .png()
      .toFile(tmp);
    execFileSync("magick", [
      tmp,
      "+dither",
      "-colors",
      "2",
      "-strip",
      `PNG8:${outPath}`,
    ]);
    results.push({
      file: "assets/img/ui/panel-9slice-mask.png",
      bytes: fs.statSync(outPath).size,
    });
  }

  // Theme variants: uniform along edges x=6..17 and y=6..17, stepped 6x6 corners, transparent interior
  const variants = [
    {
      name: "night",
      palette: PALETTES.night,
      outline: RGB.void,
      hi: RGB.grid,
      cornerGlint: RGB.lilac,
      mid: RGB.line,
      lo: RGB.panel,
    },
    {
      name: "dmg",
      palette: PALETTES.dmg,
      outline: RGB.dmg0,
      hi: RGB.dmg3,
      cornerGlint: RGB.dmg3,
      mid: RGB.dmg2,
      lo: RGB.dmg1,
    },
    {
      name: "day",
      palette: PALETTES.day,
      outline: RGB.dayText2,
      hi: RGB.dayBg,
      cornerGlint: RGB.dayBg,
      mid: RGB.dayLine,
      lo: RGB.dayText3,
    },
  ];

  for (const v of variants) {
    const buf = createCanvas(w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        // 1px outer chamfer cutout at all 4 corners
        if ((x === 0 || x === 23) && (y === 0 || y === 23)) continue;
        // 3px border ring (0..2 and 21..23); center 3..20 (including 6..17 slice) is transparent
        const dTop = y;
        const dBot = 23 - y;
        const dLeft = x;
        const dRight = 23 - x;
        const dMin = Math.min(dTop, dBot, dLeft, dRight);

        // Stepped inner corner pixel at (3,3), (20,3), (3,20), (20,20)
        const isInnerStep = (x === 3 || x === 20) && (y === 3 || y === 20);
        if (dMin > 2 && !isInnerStep) continue;

        let col = v.mid;
        if (dMin === 0 || ((x === 1 || x === 22) && (y === 1 || y === 22))) {
          col = v.outline;
        } else if (isInnerStep) {
          col = x < 12 && y < 12 ? v.cornerGlint : v.outline;
        } else if (dTop === 1 || dLeft === 1) {
          col = v.mid;
        } else if (dTop === 2 || dLeft === 2) {
          col = dBot <= 2 || dRight <= 2 ? v.lo : v.hi;
        } else if (dBot === 1 || dRight === 1) {
          col = v.mid;
        } else if (dBot === 2 || dRight === 2) {
          col = v.lo;
        }
        // Subtle top-left corner highlight
        if (
          (x === 1 && y === 2) ||
          (x === 2 && y === 1) ||
          (x === 2 && y === 2)
        ) {
          col = v.cornerGlint;
        }
        setPx(buf, w, h, x, y, col, 255);
      }
    }
    const outPath = path.join(UI_DIR, `panel-9slice-${v.name}.png`);
    const bytes = await writePng8(buf, w, h, outPath, v.palette);
    results.push({ file: `assets/img/ui/panel-9slice-${v.name}.png`, bytes });
  }

  return results;
}

/* ============================================================================
 * 2. E-05: CRT Frame 9-Slice (48x48, corner 12)
 * ========================================================================== */
async function generateCrtFrame() {
  const w = 48;
  const h = 48;
  const buf = createCanvas(w, h);

  // Outer bezel occupies 0..7 and 40..47 (8px thick), leaving 8..39 (including 12..35 center) transparent.
  // Edges (12..35) are uniform along their stretch axis; corners (0..11, 36..47) hold stepped curves, glint & LED.
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      // Stepped outer corners (2px chamfer)
      const dxEdge = Math.min(x, w - 1 - x);
      const dyEdge = Math.min(y, h - 1 - y);
      if (dxEdge + dyEdge < 2) continue;

      // Inner viewport cutout: 8..39 with 2px stepped corners inside 12x12 corner slice
      const inX = x >= 8 && x <= 39;
      const inY = y >= 8 && y <= 39;
      if (inX && inY) {
        const ix = Math.min(x - 8, 39 - x);
        const iy = Math.min(y - 8, 39 - y);
        // Keep stepped inner CRT corners at ix+iy < 2
        if (ix + iy >= 2) continue;
        // Inner stepped corner pixels are dark screen lip
        setPx(buf, w, h, x, y, RGB.void, 255);
        continue;
      }

      const dMin = Math.min(dxEdge, dyEdge);
      const isTopOrLeft = y < 8 || x < 8;
      let col = RGB.panel;

      if (dMin === 0 || dxEdge + dyEdge === 2) {
        col = RGB.void; // 1px outer outline
      } else if (dMin === 1) {
        col = isTopOrLeft && !(x > 39 || y > 39) ? RGB.line : RGB.void;
      } else if (dMin >= 2 && dMin <= 5) {
        col = RGB.panel; // chunky CRT plastic casing
        if (dMin === 2 && (y === 2 || x === 2) && x <= 44 && y <= 44) {
          col = RGB.line;
        }
      } else if (dMin === 6) {
        col = RGB.line; // inner bezel bevel
      } else if (dMin === 7) {
        col = RGB.void; // recessed CRT screen shadow lip
      }
      setPx(buf, w, h, x, y, col, 255);
    }
  }

  // Top-left corner glint (#AEB4E8 + #402563) inside 12x12 corner
  setPx(buf, w, h, 3, 2, RGB.plate, 255);
  setPx(buf, w, h, 4, 2, RGB.plate, 255);
  setPx(buf, w, h, 2, 3, RGB.plate, 255);
  setPx(buf, w, h, 2, 4, RGB.plate, 255);
  setPx(buf, w, h, 3, 3, RGB.lilac, 255);

  // Top-right corner subtle highlight
  setPx(buf, w, h, 43, 2, RGB.line, 255);
  setPx(buf, w, h, 44, 3, RGB.line, 255);

  // Bottom-left speaker vents inside 12x12 corner (x=4..9, y=42..45)
  for (const vx of [4, 6, 8]) {
    setPx(buf, w, h, vx, 43, RGB.void, 255);
    setPx(buf, w, h, vx, 44, RGB.void, 255);
  }

  // Bottom-right power LED + bezel glint inside 12x12 corner
  // Power button housing + glowing LED (#8BAC0F / #AEB4E8 glint)
  fillRect(buf, w, h, 38, 42, 4, 3, RGB.void, 255);
  setPx(buf, w, h, 39, 43, RGB.ok, 255);
  setPx(buf, w, h, 40, 43, RGB.plate, 255);
  setPx(buf, w, h, 43, 43, RGB.plate, 255);

  const res = await writePng8AndWebp(
    buf,
    w,
    h,
    path.join(UI_DIR, "crt-frame-9slice"),
    PALETTES.night,
  );
  return [
    { file: "assets/img/ui/crt-frame-9slice.png", bytes: res.pngBytes },
    { file: "assets/img/ui/crt-frame-9slice.webp", bytes: res.webpBytes },
  ];
}

/* ============================================================================
 * 3. U-03: 16x16 Icons (25 new SVGs + 41 PNG-8 masks)
 * ========================================================================== */
const NEW_ICON_GRIDS = {
  back: [
    "................",
    "......##........",
    "....####........",
    "..######........",
    "##########......",
    "..########.##...",
    "....####....##..",
    "......##.....##.",
    ".............##.",
    ".............##.",
    "............##..",
    "....#########...",
    "....#######.....",
    "................",
    "................",
    "................",
  ],
  "chevron-up": [
    "................",
    "................",
    "................",
    ".......##.......",
    "......####......",
    ".....######.....",
    "....###..###....",
    "...###....###...",
    "..###......###..",
    "..##........##..",
    "................",
    "................",
    "................",
    "................",
    "................",
    "................",
  ],
  "chevron-down": [
    "................",
    "................",
    "................",
    "................",
    "................",
    "..##........##..",
    "..###......###..",
    "...###....###...",
    "....###..###....",
    ".....######.....",
    "......####......",
    ".......##.......",
    "................",
    "................",
    "................",
    "................",
  ],
  star: [
    ".......##.......",
    ".......##.......",
    "......####......",
    "......####......",
    ".##############.",
    ".##############.",
    "...##########...",
    "....########....",
    "....########....",
    "...##########...",
    "...####..####...",
    "..####....####..",
    "..###......###..",
    "..#..........#..",
    "................",
    "................",
  ],
  share: [
    "................",
    "..........####..",
    ".........######.",
    ".........######.",
    ".......###.###..",
    "......##........",
    "..####..........",
    ".######.........",
    ".######.........",
    "..####.##.......",
    "........###.....",
    ".........#####..",
    ".........######.",
    ".........######.",
    "..........####..",
    "................",
  ],
  copy: [
    "................",
    "..########......",
    "..########......",
    "..##............",
    "..##..########..",
    "..##..########..",
    "..##..##....##..",
    "..##..##....##..",
    "..##..##....##..",
    "..##..##....##..",
    "......##....##..",
    "......##....##..",
    "......########..",
    "......########..",
    "................",
    "................",
  ],
  search: [
    "................",
    "....######......",
    "..##########....",
    "..###....###....",
    ".##........##...",
    ".##........##...",
    ".##........##...",
    "..###....###....",
    "..##########....",
    "....######.##...",
    "..........####..",
    "...........####.",
    "............###.",
    ".............##.",
    "................",
    "................",
  ],
  filter: [
    "................",
    ".##############.",
    ".##############.",
    "..############..",
    "...##########...",
    "....########....",
    ".....######.....",
    "......####......",
    "......####......",
    "......####......",
    "......####......",
    "......####......",
    ".......###......",
    "........##......",
    "................",
    "................",
  ],
  brush: [
    "................",
    "............###.",
    "...........####.",
    "..........####..",
    ".........####...",
    "........####....",
    ".......##.#.....",
    "......##.#......",
    "....#####.......",
    "...######.......",
    "..#######.......",
    "..######........",
    ".######.........",
    ".####...........",
    "..##............",
    "................",
  ],
  book: [
    "................",
    "..#####..#####..",
    ".######..######.",
    ".##..##..##..##.",
    ".##..##..##..##.",
    ".##..##..##..##.",
    ".##..##..##..##.",
    ".##..##..##..##.",
    ".##..##..##..##.",
    ".##..##..##..##.",
    ".######..######.",
    ".##############.",
    "..#####..#####..",
    "................",
    "................",
    "................",
  ],
  controller: [
    "................",
    "................",
    "....########....",
    "..############..",
    ".##############.",
    ".###.######.###.",
    ".##...####.#.##.",
    ".###.######.###.",
    ".##############.",
    ".#####....#####.",
    ".####......####.",
    "..##........##..",
    "................",
    "................",
    "................",
    "................",
  ],
  keyboard: [
    "................",
    "................",
    "................",
    ".##############.",
    ".##############.",
    ".##.#.#.#.#.#.#.",
    ".##############.",
    ".#.#.#.#.#.#.##.",
    ".##############.",
    ".###.######.###.",
    ".##############.",
    ".##############.",
    "................",
    "................",
    "................",
    "................",
  ],
  touch: [
    "....########....",
    "..##........##..",
    "......####......",
    "......####......",
    "......####......",
    "......####......",
    "......#######...",
    "......#########.",
    "....###########.",
    "...############.",
    "...############.",
    "....###########.",
    ".....#########..",
    ".....#########..",
    "................",
    "................",
  ],
  itchio: [
    "................",
    "..############..",
    ".##############.",
    ".##..##..##..##.",
    ".##############.",
    ".##.########.##.",
    ".##..........##.",
    ".##..##..##..##.",
    ".##..........##.",
    ".##.########.##.",
    ".##..######..##.",
    ".##############.",
    "..############..",
    "................",
    "................",
    "................",
  ],
  instagram: [
    "................",
    "..############..",
    ".##############.",
    ".##..........##.",
    ".##........#.##.",
    ".##...####...##.",
    ".##..######..##.",
    ".##..##..##..##.",
    ".##..##..##..##.",
    ".##..######..##.",
    ".##...####...##.",
    ".##..........##.",
    ".##############.",
    "..############..",
    "................",
    "................",
  ],
  tiktok: [
    "................",
    "........###.....",
    "........#####...",
    "........#######.",
    "........###..##.",
    "........###.....",
    "........###.....",
    "....#######.....",
    "..#########.....",
    ".####...###.....",
    ".###....###.....",
    ".###....###.....",
    ".####..####.....",
    "..########......",
    "....####........",
    "................",
  ],
  github: [
    "................",
    "...##......##...",
    "...###....###...",
    "..############..",
    ".##############.",
    ".##############.",
    ".##############.",
    ".##############.",
    "..############..",
    "...##########...",
    ".#...######.....",
    "..##.######.....",
    "....########....",
    "....##.##.##....",
    "....##.##.##....",
    "................",
  ],
  mail: [
    "................",
    "................",
    ".##############.",
    ".##############.",
    ".###........###.",
    ".##.##....##.##.",
    ".##..##..##..##.",
    ".##...####...##.",
    ".##..........##.",
    ".##..........##.",
    ".##..........##.",
    ".##############.",
    ".##############.",
    "................",
    "................",
    "................",
  ],
  gb: [
    "...#########....",
    "...##########...",
    "...##......##...",
    "...##......##...",
    "...##......##...",
    "...##......##...",
    "...##########...",
    "...##########...",
    "...####.#####...",
    "...##.....###...",
    "...####.####.#..",
    "...########.#...",
    "...#########....",
    "....#######.....",
    "................",
    "................",
  ],
  arcade: [
    "...##########...",
    "...##########...",
    "...##......##...",
    "...##......##...",
    "...##......##...",
    "...##########...",
    "..############..",
    "..####.#######..",
    "...##########...",
    "...###....###...",
    "...###....###...",
    "...##########...",
    "...##########...",
    "...##########...",
    "................",
    "................",
  ],
  browser: [
    "................",
    ".##############.",
    ".##.#.#########.",
    ".##############.",
    ".##..........##.",
    ".##...####...##.",
    ".##..######..##.",
    ".##..##..##..##.",
    ".##..######..##.",
    ".##...####...##.",
    ".##..........##.",
    ".##############.",
    ".##############.",
    "................",
    "................",
    "................",
  ],
  pc: [
    "................",
    "..############..",
    "..############..",
    "..##........##..",
    "..##........##..",
    "..##........##..",
    "..##........##..",
    "..############..",
    "..############..",
    "......####......",
    ".##############.",
    ".##############.",
    "................",
    "................",
    "................",
    "................",
  ],
  vr: [
    "................",
    "................",
    "....########....",
    "..############..",
    ".##############.",
    ".##..######..##.",
    ".##..######..##.",
    ".##############.",
    ".##############.",
    ".#####....#####.",
    "..###......###..",
    "................",
    "................",
    "................",
    "................",
    "................",
  ],
  jam: [
    "....########....",
    "....########....",
    "...##########...",
    "..############..",
    "..##........##..",
    "..##...##...##..",
    "..##..####..##..",
    "..##.######.##..",
    "..##..####..##..",
    "..##...##...##..",
    "..##........##..",
    "..############..",
    "...##########...",
    "................",
    "................",
    "................",
  ],
  new: [
    ".......##.......",
    ".......##.......",
    "..#....##....#..",
    "..##..####..##..",
    "...##########...",
    "...##########...",
    "################",
    "################",
    "...##########...",
    "...##########...",
    "..##..####..##..",
    "..#....##....#..",
    ".......##.......",
    ".......##.......",
    "................",
    "................",
  ],
};

async function generateIcons() {
  const results = [];

  for (const [name, grid] of Object.entries(NEW_ICON_GRIDS)) {
    const svgContent = buildSvgFromGrid(grid, "#fff");
    const svgPath = path.join(ICONS_DIR, `${name}.svg`);
    fs.writeFileSync(svgPath, svgContent, "utf8");
  }

  // Generate matching 16x16 1-bit PNG-8 masks for ALL SVGs in icons/
  const svgFiles = fs
    .readdirSync(ICONS_DIR)
    .filter((f) => f.endsWith(".svg"))
    .sort();
  for (const svgFile of svgFiles) {
    const svgPath = path.join(ICONS_DIR, svgFile);
    const pngName = svgFile.replace(/\.svg$/, ".png");
    const pngPath = path.join(ICONS_PNG_DIR, pngName);
    const bytes = await rasterizeSvgToMaskPng8(svgPath, pngPath);
    results.push({
      name: svgFile.replace(/\.svg$/, ""),
      svgBytes: fs.statSync(svgPath).size,
      pngBytes: bytes,
    });
  }
  return results;
}

/* ============================================================================
 * 4. U-05: Button-Hint Glyphs (16x16)
 * ========================================================================== */
const GLYPH_GRIDS = {
  dpad: {
    png: [
      ".....kkkkkk.....",
      "....kiiiiik.....",
      "....kilbbik.....",
      "....kilbbik.....",
      ".kkkkilbbikkkkk.",
      "kiiiiilbbiliiiik",
      "kilbbblbbblbbbik",
      "kilbbbknnkbbbbik",
      "kilbbbknnkbbbbik",
      "kippplpppppppdpk",
      ".kkkkippplkkkkk.",
      "....kipppk......",
      "....kipppk......",
      "....kipppk......",
      ".....kkkk.......",
      "................",
    ],
    // Wait: let's make D-pad 100% symmetric (16x16 centered)!
  },
};

// Re-define symmetric 16x16 glyphs cleanly:
const SYMMETRIC_GLYPHS = {
  dpad: {
    png: [
      ".....kkkkkk.....",
      "....kiiiiik.....",
      "....kilbbik.....",
      "....kilbbik.....",
      ".kkkkilbbikkkkk.",
      "kiiiiilbbiliiiik",
      "kilbbblbbblbbbik",
      "kilbbbknnkbbbbik",
      "kilbbbknnkbbbbik",
      "kilbbblppplbbbik",
      "kpppppplpplppppk",
      ".kkkkippplkkkkk.",
      "....kipppk......",
      "....kipppk......",
      "....kppppk......",
      ".....kkkk.......",
    ],
    svg: [
      ".....######.....",
      ".....######.....",
      ".....##..##.....",
      ".....######.....",
      ".....######.....",
      "################",
      "###..######..###",
      "#######..#######",
      "#######..#######",
      "###..######..###",
      "################",
      ".....######.....",
      ".....######.....",
      ".....##..##.....",
      ".....######.....",
      ".....######.....",
    ],
  },
  a: {
    png: [
      "................",
      ".....kkkkkk.....",
      "...kkhhhhhhkk...",
      "..khhccccccddk..",
      ".khccckwwkcccdk.",
      ".khcckwwwwkccdk.",
      ".khcckwkkwkccdk.",
      ".khcckwkkwkccdk.",
      ".khcckwwwwkccdk.",
      ".khcckwkkwkccdk.",
      ".khcckwkkwkccdk.",
      "..kccddddddcdk..",
      "...kkddddddkk...",
      ".....kkkkkk.....",
      "................",
      "................",
    ],
    svg: [
      "................",
      ".....######.....",
      "...##########...",
      "..############..",
      ".######..######.",
      ".#####....#####.",
      ".#####.##.#####.",
      ".#####.##.#####.",
      ".#####....#####.",
      ".#####.##.#####.",
      ".#####.##.#####.",
      "..############..",
      "...##########...",
      ".....######.....",
      "................",
      "................",
    ],
  },
  b: {
    png: [
      "................",
      ".....kkkkkk.....",
      "...kksssssskk...",
      "..kssooooooddk..",
      ".ksookwwwkooddk.",
      ".ksockwkkwkoodk.",
      ".ksockwkkwkoodk.",
      ".ksockwwwkooddk.",
      ".ksockwkkwkoodk.",
      ".ksockwkkwkoodk.",
      ".ksockwwwkooddk.",
      "..kooddddddddk..",
      "...kkddddddkk...",
      ".....kkkkkk.....",
      "................",
      "................",
    ],
    svg: [
      "................",
      ".....######.....",
      "...##########...",
      "..############..",
      ".#####...######.",
      ".#####.##.#####.",
      ".#####.##.#####.",
      ".#####...######.",
      ".#####.##.#####.",
      ".#####.##.#####.",
      ".#####...######.",
      "..############..",
      "...##########...",
      ".....######.....",
      "................",
      "................",
    ],
  },
  start: {
    // 16x10 pill with crisp ST + play-like bevel (or STA)
    png: [
      "................",
      "................",
      "................",
      ".kkkkkkkkkkkkkk.",
      "kiiiiiiiiiiiiiik",
      "kiwwwlwwwlwwllik",
      "kiwlllwlwlwlwlik",
      "kiwwwllwlwwwwlik",
      "killwllwlwlwllik",
      "kiwwwllwlwlwllik",
      "kppppppppppppppk",
      ".kkkkkkkkkkkkkk.",
      "................",
      "................",
      "................",
      "................",
    ],
    svg: [
      "................",
      "................",
      "................",
      ".##############.",
      "################",
      "##...#...#..####",
      "##.###.###.#.###",
      "##...###.#....##",
      "####.###.#.#.###",
      "##...###.#.#.###",
      "################",
      ".##############.",
      "................",
      "................",
      "................",
      "................",
    ],
  },
  select: {
    // 16x10 pill with crisp SEL (3x5 letters: S at 2..4, E at 6..8, L at 10..12)
    png: [
      "................",
      "................",
      "................",
      ".kkkkkkkkkkkkkk.",
      "kiiiiiiiiiiiiiik",
      "kiwwwlwwwlwlllik",
      "kiwlllwlllwlllik",
      "kiwwwlwwllwlllik",
      "killwlwlllwlllik",
      "kiwwwlwwwlwwwlik",
      "kppppppppppppppk",
      ".kkkkkkkkkkkkkk.",
      "................",
      "................",
      "................",
      "................",
    ],
    svg: [
      "................",
      "................",
      "................",
      ".##############.",
      "################",
      "##...#...#.#####",
      "##.###.###.#####",
      "##...#..##.#####",
      "####.#.###.#####",
      "##...#...#...###",
      "################",
      ".##############.",
      "................",
      "................",
      "................",
      "................",
    ],
  },
};

// Fix D-pad SVG/PNG row lengths (verify all 16 chars per row)
SYMMETRIC_GLYPHS.dpad.png = [
  ".....kkkkkk.....",
  "....kiiiiik.....",
  "....kilbbik.....",
  "....kilbbik.....",
  ".kkkkilbbikkkkk.",
  "kiiiiilbbiliiiik",
  "kilbbblbbblbbbik",
  "kilbbbknnkbbbbik",
  "kilbbbknnkbbbbik",
  "kilbbblppplbbbik",
  "kpppppplpplppppk",
  ".kkkkippplkkkkk.",
  "....kipppk......",
  "....kipppk......",
  "....kppppk......",
  ".....kkkkk......",
].map((r) => r.slice(0, 16));

// Let's make dpad perfectly centered at x=5..10 (width 6, 16px wide -> 5 left, 6 middle, 5 right!)
SYMMETRIC_GLYPHS.dpad.png = [
  ".....kkkkkk.....",
  "....kiiiiik.....",
  "....kilbbik.....",
  "....kilbbik.....",
  ".kkkkilbbikkkkk.",
  "kiiiiilbbiliiiik",
  "kilbbblbbblbbbik",
  "kilbbbknnkbbbbik",
  "kilbbbknnkbbbbik",
  "kilbbblppplbbbik",
  "kpppppplpplppppk",
  ".kkkkippplkkkkk.",
  "....kippppk.....",
  "....kippppk.....",
  "....kpppppk.....",
  ".....kkkkkk.....",
];
// Verify rows 1..3 width: '....kiiiiik.....' is 4+1+5+1+5 = 16! Let's center 'k' symmetrically: 4 dots, 8 chars? No: 5+6+5 = 16! So center 6px arm is x=5..10: outline at x=4 and x=11 -> '....kiiiiik....' is 15! 4 dots + k(1) + 6 inner + k(1) + 4 dots = 16!
SYMMETRIC_GLYPHS.dpad.png = [
  ".....kkkkkk.....",
  "....kiiiiik.....",
  "....kilbbik.....",
  "....kilbbik.....",
  ".kkkkilbbikkkkk.",
  "kiiiiilbbiliiiik",
  "kilbbblbbblbbbik",
  "kilbbbknnkbbbbik",
  "kilbbbknnkbbbbik",
  "kilbbblppplbbbik",
  "kpppppplpplppppk",
  ".kkkkippplkkkkk.",
  "....kippppk.....",
  "....kippppk.....",
  "....kpppppk.....",
  ".....kkkkkk.....",
];
// Wait: count row 1: '....kiiiiik.....' = 4 + 1 + 5 + 1 + 5 = 16, whereas '....kippppk.....' = 4 + 1 + 5 + 1 + 5 = 16 (wait 4+1+4+1+5=15? No, 'kippppk' is 7 chars, 4+7+5 = 16). Let's make rows 1..3 and 12..14 match exactly 4 + 8 + 4 = 16!
SYMMETRIC_GLYPHS.dpad.png = [
  ".....kkkkkk.....",
  "....kiiiiiiik...",
  "....kilbbblik...",
  "....kilbbblik...",
  ".kkkkilbbblikkkk",
  "kiiiiilbbbliiiik",
  "kilbbblbbblbbbik",
  "kilbbbkllkbbbbik",
  "kilbbbkllkbbbbik",
  "kilbbblppplbbbik",
  "kpppppplpplppppk",
  ".kkkkippplkkkkkk",
  "....kippppk.....",
  "....kippppk.....",
  "....kpppppk.....",
  ".....kkkkkk.....",
];
// Actually let's normalize all rows dynamically or hand-check every single row length cleanly:
SYMMETRIC_GLYPHS.dpad.png = [
  ".....kkkkkk.....", // 5+6+5=16
  "....kiiiiiiik...", // 4+9+3=16 -> oops, let's make arm x=5..10 (6px) + outline x=4,11: 4+8+4=16!
];
SYMMETRIC_GLYPHS.dpad.png = [
  ".....kkkkkk.....", // 5 + 6 + 5
  "....kiiiiik.....", // 4 + 7 + 5 -> 6 wide inner is x=5..10, outline x=4 & x=11 -> '....kiiiiik....' is 15! So inner is 4px (x=6..9) + outline (x=5,10) + 5 dots = 16!
];
// Let's write a clean helper or exact 16-char rows:
// Top arm: x=5..10 (outline x=5,10; inner x=6..9) -> 5 dots + 6 chars + 5 dots = 16!
SYMMETRIC_GLYPHS.dpad.png = [
  "......kkkk......",
  ".....kiiipk.....",
  ".....kilbpk.....",
  ".....kilbpk.....",
  ".kkkkkilbpkllll.",
  "kiiiiilbbpliiiik",
  "kilbbblbbblbbbik",
  "kilbbbknnkbbbbik",
  "kilbbbknnkbbbbik",
  "kilbbblppplbbbik",
  "kpppppppppplpppk",
  ".kkkkkipppkkkkk.",
  ".....kipppk.....",
  ".....kipppk.....",
  ".....kppppk.....",
  "......kkkk......",
];
// Let's verify row 4, 5, 10, 11 of dpad:
// row 4: '.kkkkkilbpkllll.' -> let's use k for outline! '.kkkkkilbpkkkkk.' (1+5+4+5+1=16)
SYMMETRIC_GLYPHS.dpad.png = [
  "......kkkk......",
  ".....kiiipk.....",
  ".....kilbpk.....",
  ".....kilbpk.....",
  ".kkkkkilbpkkkkk.",
  "kiiiiilbbbliiiik",
  "kilbbblbbblbbbik",
  "kilbbbknnkbbbbik",
  "kilbbbknnkbbbbik",
  "kilbbblppplbbbik",
  "kpppppplpplppppk",
  ".kkkkkipppkkkkk.",
  ".....kipppk.....",
  ".....kipppk.....",
  ".....kppppk.....",
  "......kkkk......",
];

async function generateGlyphs() {
  const results = [];
  for (const [name, def] of Object.entries(SYMMETRIC_GLYPHS)) {
    const svgContent = buildSvgFromGrid(def.svg, "#fff");
    const svgPath = path.join(GLYPHS_DIR, `${name}.svg`);
    fs.writeFileSync(svgPath, svgContent, "utf8");

    const { buf, w, h } = renderGrid(def.png);
    const pngPath = path.join(GLYPHS_DIR, `${name}.png`);
    const pngBytes = await writePng8(buf, w, h, pngPath, PALETTES.ext);
    results.push({ name, svgBytes: fs.statSync(svgPath).size, pngBytes });
  }
  return results;
}

/* ============================================================================
 * 5. U-04: Cursors (16x16, hotspots 5,1 and 5,2)
 * ========================================================================== */
const CURSOR_GRIDS = {
  // Hotspot (5, 1): fingertip pixel at x=5, y=1!
  "cursor-hand": [
    "....kkk.........",
    "....kwk.........",
    "....kwk.........",
    "....kwwk........",
    "....kwwkkk......",
    "....kwwkwwkkk...",
    ".kkk.wwkwwkwwk..",
    "kwwkkwwkwwkwwkk.",
    "kwwwkwwwwwwwwwwk",
    ".kwwwwwwwwwwwwwk",
    "..kwwwwwwwbbwwwk",
    "..kwwwwwwbbbbwwk",
    "...kwwwwwbbbbwk.",
    "...kiiiiiiiicik.",
    "....kkkkkkkkkk..",
    "................",
  ],
  // Hotspot (5, 2): pressed down 1px, fingertip at x=5, y=2!
  "cursor-hand-press": [
    "................",
    "....kkk.........",
    "....kck.........",
    "....kcck........",
    "....kwwkkk......",
    "....kwwkwwkkk...",
    ".kkkkwwkwwkwwk..",
    "kwwkkwwkwwkwwkk.",
    "kwwwkwwwwwwwwwwk",
    ".kwwwwwwwwwwwwwk",
    "..kwwwwwwwbbwwwk",
    "..kwwwwwwbbbbwwk",
    "...kwwwwwbbbbwk.",
    "...kcccccccccik.",
    "....kkkkkkkkkk..",
    "................",
  ],
};

async function generateCursors() {
  const results = [];
  for (const [name, grid] of Object.entries(CURSOR_GRIDS)) {
    const { buf, w, h } = renderGrid(grid);
    const outPath = path.join(UI_DIR, `${name}.png`);
    const bytes = await writePng8(buf, w, h, outPath, PALETTES.ext);
    results.push({ file: `assets/img/ui/${name}.png`, bytes });
  }
  return results;
}

/* ============================================================================
 * 6. U-06: Badge Ribbons (24x12 / 32x12)
 * ========================================================================== */
const PIXEL_FONT_3X5 = {
  N: ["1001", "1101", "1011", "1001", "1001"],
  E: ["111", "100", "110", "100", "111"],
  W: ["10001", "10001", "10101", "11011", "10001"],
  J: ["001", "001", "001", "101", "111"],
  A: ["010", "101", "111", "101", "101"],
  M: ["10001", "11011", "10101", "10001", "10001"],
  B: ["110", "101", "110", "101", "110"],
  G: ["111", "100", "101", "101", "111"],
};

function measureText3x5(text) {
  if (!text) return 0;
  let total = 0;
  for (let i = 0; i < text.length; i++) {
    const g = PIXEL_FONT_3X5[text[i]];
    total += g ? g[0].length : 3;
    if (i < text.length - 1) total += 1;
  }
  return total;
}

function drawText3x5(buf, w, h, text, startX, startY, rgb) {
  let cursorX = startX;
  for (const ch of text) {
    const glyph = PIXEL_FONT_3X5[ch];
    if (!glyph) {
      cursorX += 4;
      continue;
    }
    const gw = glyph[0].length;
    for (let gy = 0; gy < 5; gy++) {
      for (let gx = 0; gx < gw; gx++) {
        if (glyph[gy][gx] === "1") {
          setPx(buf, w, h, cursorX + gx, startY + gy, rgb, 255);
        }
      }
    }
    cursorX += gw + 1;
  }
}

async function generateRibbons() {
  const results = [];
  const labeled = [
    {
      name: "new",
      text: "NEW",
      bg: RGB.coin,
      hi: RGB.ink,
      lo: RGB.plate,
      fg: RGB.void,
    },
    {
      name: "jam",
      text: "JAM",
      bg: RGB.husk,
      hi: RGB.ink,
      lo: RGB.coralLo,
      fg: RGB.void,
    },
    {
      name: "web",
      text: "WEB",
      bg: RGB.plate,
      hi: RGB.coin,
      lo: RGB.grid,
      fg: RGB.void,
    },
    {
      name: "gb",
      text: "GB",
      bg: RGB.ok,
      hi: RGB.ink,
      lo: RGB.line,
      fg: RGB.void,
    },
  ];

  for (const item of labeled) {
    const w = 24;
    const h = 12;
    const buf = createCanvas(w, h);
    // Stepped ribbon tag with notched right tail
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if ((x === 0 || x === w - 1) && (y === 0 || y === h - 1)) continue;
        // Swallowtail notch on right edge (y=4..7, x=22..23)
        if (x === w - 1 && y >= 4 && y <= 7) continue;
        if (x === w - 2 && (y === 5 || y === 6)) continue;

        let col = item.bg;
        if (
          y === 0 ||
          y === h - 1 ||
          x === 0 ||
          x === w - 1 ||
          (x === w - 2 && (y === 4 || y === 7)) ||
          (x === w - 3 && (y === 5 || y === 6))
        ) {
          col = RGB.void;
        } else if (y === 1) {
          col = item.hi;
        } else if (y === h - 2) {
          col = item.lo;
        }
        setPx(buf, w, h, x, y, col, 255);
      }
    }
    const textW = measureText3x5(item.text);
    const tx = Math.floor((w - 3 - textW) / 2) + 1;
    drawText3x5(buf, w, h, item.text, tx, 3, item.fg);

    const outPath = path.join(RIBBONS_DIR, `ribbon-${item.name}.png`);
    const bytes = await writePng8(buf, w, h, outPath, PALETTES.ext);
    results.push({
      file: `assets/img/ui/ribbons/ribbon-${item.name}.png`,
      bytes,
    });
  }

  // ribbon-year.png (32x12 chip template)
  {
    const w = 32;
    const h = 12;
    const buf = createCanvas(w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if ((x === 0 || x === w - 1) && (y === 0 || y === h - 1)) continue;
        let col = RGB.panel;
        if (y === 0 || y === h - 1 || x === 0 || x === w - 1) {
          col = RGB.void;
        } else if (y === 1) {
          col = RGB.lilac;
        } else if (y === h - 2) {
          col = RGB.night;
        } else if (x === 1 || x === w - 2) {
          col = RGB.line;
        }
        setPx(buf, w, h, x, y, col, 255);
      }
    }
    // Side rivets in husk
    setPx(buf, w, h, 2, 5, RGB.husk, 255);
    setPx(buf, w, h, 2, 6, RGB.husk, 255);
    setPx(buf, w, h, w - 3, 5, RGB.husk, 255);
    setPx(buf, w, h, w - 3, 6, RGB.husk, 255);

    const outPath = path.join(RIBBONS_DIR, "ribbon-year.png");
    const bytes = await writePng8(buf, w, h, outPath, PALETTES.ext);
    results.push({ file: "assets/img/ui/ribbons/ribbon-year.png", bytes });
  }

  return results;
}

/* ============================================================================
 * 7. C-03: Platform Badges (32x32)
 * ========================================================================== */
async function generateLegacyBadge(srcRelPath, outBaseName) {
  const srcAbs = path.join(ROOT, srcRelPath);
  const trimmedBuf = await sharp(srcAbs)
    .trim()
    .resize(30, 30, {
      fit: "contain",
      background: { r: 0, g: 0, b: 0, alpha: 0 },
      kernel: sharp.kernel.lanczos3,
    })
    .extend({
      top: 1,
      bottom: 1,
      left: 1,
      right: 1,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png()
    .toBuffer();

  const tmpRaw = path.join(TMP_DIR, `legacy-${outBaseName}-raw.png`);
  fs.writeFileSync(tmpRaw, trimmedBuf);

  const pngPath = path.join(BADGES_DIR, `${outBaseName}.png`);
  const webpPath = path.join(BADGES_DIR, `${outBaseName}.webp`);

  // Crisp alpha threshold + <=15 colors + transparency -> PNG-8 (%k <= 16)
  execFileSync("magick", [
    tmpRaw,
    "-channel",
    "A",
    "-threshold",
    "50%",
    "+channel",
    "+dither",
    "-colors",
    "15",
    "-strip",
    `PNG8:${pngPath}`,
  ]);

  const pngBytes = fs.statSync(pngPath).size;
  const webpBytes = await writeLosslessWebpFromPng(pngPath, webpPath);
  return [
    { file: `assets/img/ui/badges/${outBaseName}.png`, bytes: pngBytes },
    { file: `assets/img/ui/badges/${outBaseName}.webp`, bytes: webpBytes },
  ];
}

function buildPlatformPixelBadges() {
  // 1. platform-gb (32x32 DMG-01 handheld)
  const gb = (() => {
    const w = 32,
      h = 32;
    const b = createCanvas(w, h);
    // Outer DMG body (x=6..25, y=2..29) with bottom-right chamfer
    for (let y = 2; y <= 29; y++) {
      for (let x = 6; x <= 25; x++) {
        if (x === 25 && y >= 27) continue;
        if (x >= 23 && y === 29) continue;
        let col = RGB.coin;
        if (
          x === 6 ||
          x === 25 ||
          y === 2 ||
          y === 29 ||
          (x === 24 && y === 27) ||
          (x === 23 && y === 28)
        ) {
          col = RGB.void;
        } else if (x === 7 || y === 3) {
          col = RGB.ink;
        } else if (x === 24 || y === 28) {
          col = RGB.plate;
        }
        setPx(b, w, h, x, y, col, 255);
      }
    }
    // Screen bezel (x=9..22, y=5..16)
    fillRect(b, w, h, 9, 5, 14, 12, RGB.line, 255);
    fillRect(b, w, h, 9, 5, 14, 1, RGB.void, 255);
    fillRect(b, w, h, 9, 5, 1, 12, RGB.void, 255);
    // Green LCD (x=11..20, y=7..14)
    fillRect(b, w, h, 11, 7, 10, 8, RGB.ok, 255);
    setPx(b, w, h, 10, 9, RGB.coral, 255); // Battery LED
    // Pixel smiley/heart on LCD
    setPx(b, w, h, 14, 9, RGB.void, 255);
    setPx(b, w, h, 17, 9, RGB.void, 255);
    fillRect(b, w, h, 14, 12, 4, 1, RGB.void, 255);
    // D-pad (left)
    fillRect(b, w, h, 10, 19, 2, 6, RGB.void, 255);
    fillRect(b, w, h, 8, 21, 6, 2, RGB.void, 255);
    setPx(b, w, h, 10, 21, RGB.line, 255);
    // A/B buttons (right)
    fillRect(b, w, h, 20, 19, 2, 2, RGB.coral, 255);
    fillRect(b, w, h, 17, 21, 2, 2, RGB.coral, 255);
    // Start/Select + speaker vents
    fillRect(b, w, h, 13, 26, 2, 1, RGB.line, 255);
    fillRect(b, w, h, 16, 26, 2, 1, RGB.line, 255);
    for (let i = 0; i < 3; i++) {
      setPx(b, w, h, 20 + i, 26, RGB.muted, 255);
      setPx(b, w, h, 21 + i, 25, RGB.muted, 255);
    }
    return b;
  })();

  // 2. platform-browser (32x32 retro browser window + globe)
  const browser = (() => {
    const w = 32,
      h = 32;
    const b = createCanvas(w, h);
    // Window frame (x=2..29, y=4..27)
    fillRect(b, w, h, 2, 4, 28, 24, RGB.void, 255);
    fillRect(b, w, h, 3, 5, 26, 22, RGB.panel, 255);
    // Titlebar
    fillRect(b, w, h, 3, 5, 26, 4, RGB.line, 255);
    fillRect(b, w, h, 3, 9, 26, 1, RGB.void, 255);
    setPx(b, w, h, 5, 6, RGB.coral, 255);
    setPx(b, w, h, 8, 6, RGB.husk, 255);
    setPx(b, w, h, 11, 6, RGB.ok, 255);
    fillRect(b, w, h, 15, 6, 12, 2, RGB.night, 255);
    // Centered pixel globe inside viewport (cx=16, cy=18, r=6)
    for (let y = 11; y <= 25; y++) {
      for (let x = 9; x <= 23; x++) {
        const dx = x - 16,
          dy = y - 18;
        const d2 = dx * dx + dy * dy;
        if (d2 <= 42 && d2 >= 32) {
          setPx(b, w, h, x, y, RGB.ink, 255);
        } else if (d2 < 32) {
          let col = RGB.grid;
          if (dx === 0 || dy === 0 || Math.abs(dx) === 3) col = RGB.plate;
          if (dx < -2 && dy < -2) col = RGB.coin;
          setPx(b, w, h, x, y, col, 255);
        }
      }
    }
    return b;
  })();

  // 3. platform-arduboy (32x32 pocket 1-bit console)
  const arduboy = (() => {
    const w = 32,
      h = 32;
    const b = createCanvas(w, h);
    // Credit-card vertical handheld (x=6..25, y=2..29)
    fillRect(b, w, h, 6, 2, 20, 28, RGB.void, 255);
    fillRect(b, w, h, 7, 3, 18, 26, RGB.panel, 255);
    // Silver metallic top plate highlight
    fillRect(b, w, h, 7, 3, 18, 1, RGB.lilac, 255);
    fillRect(b, w, h, 7, 3, 1, 26, RGB.line, 255);
    // Dark OLED bezel (x=9..22, y=5..15)
    fillRect(b, w, h, 9, 5, 14, 11, RGB.void, 255);
    // 1-bit crisp white-on-void OLED screen (x=10..21, y=6..14)
    // Tiny spaceship + stars + planet
    setPx(b, w, h, 11, 7, RGB.ink, 255);
    setPx(b, w, h, 20, 8, RGB.ink, 255);
    fillRect(b, w, h, 17, 7, 3, 3, RGB.ink, 255);
    setPx(b, w, h, 18, 8, RGB.void, 255);
    // Ship
    fillRect(b, w, h, 12, 11, 3, 1, RGB.ink, 255);
    setPx(b, w, h, 13, 10, RGB.ink, 255);
    fillRect(b, w, h, 12, 12, 4, 1, RGB.ink, 255);
    // Lower dark control face (y=17..27)
    fillRect(b, w, h, 8, 17, 16, 11, RGB.night, 255);
    // D-pad (left)
    fillRect(b, w, h, 10, 19, 2, 6, RGB.coin, 255);
    fillRect(b, w, h, 8, 21, 6, 2, RGB.coin, 255);
    // A/B coral buttons (right)
    fillRect(b, w, h, 20, 19, 2, 2, RGB.coral, 255);
    fillRect(b, w, h, 17, 22, 2, 2, RGB.coral, 255);
    return b;
  })();

  // 4. platform-arcade (32x32 upright arcade cabinet)
  const arcade = (() => {
    const w = 32,
      h = 32;
    const b = createCanvas(w, h);
    // Cabinet outline silhouette
    fillRect(b, w, h, 7, 2, 18, 28, RGB.void, 255);
    fillRect(b, w, h, 5, 14, 22, 5, RGB.void, 255);
    // Cabinet body
    fillRect(b, w, h, 8, 3, 16, 26, RGB.panel, 255);
    fillRect(b, w, h, 8, 3, 1, 26, RGB.line, 255);
    fillRect(b, w, h, 23, 3, 1, 26, RGB.night, 255);
    // Glowing marquee (y=4..7)
    fillRect(b, w, h, 9, 4, 14, 4, RGB.coral, 255);
    fillRect(b, w, h, 10, 5, 12, 2, RGB.coralHi, 255);
    fillRect(b, w, h, 9, 8, 14, 1, RGB.void, 255);
    // CRT screen recess (x=10..21, y=9..15)
    fillRect(b, w, h, 10, 9, 12, 6, RGB.void, 255);
    fillRect(b, w, h, 11, 10, 10, 4, RGB.grid, 255);
    setPx(b, w, h, 12, 11, RGB.ink, 255);
    setPx(b, w, h, 17, 12, RGB.coin, 255);
    // Control deck protruding (x=6..25, y=15..18)
    fillRect(b, w, h, 6, 15, 20, 3, RGB.line, 255);
    fillRect(b, w, h, 6, 15, 20, 1, RGB.lilac, 255);
    // Joystick & buttons
    setPx(b, w, h, 10, 13, RGB.coral, 255);
    setPx(b, w, h, 10, 14, RGB.coin, 255);
    setPx(b, w, h, 18, 15, RGB.coral, 255);
    setPx(b, w, h, 20, 15, RGB.husk, 255);
    // Lower coin door
    fillRect(b, w, h, 12, 20, 8, 7, RGB.night, 255);
    fillRect(b, w, h, 13, 21, 6, 5, RGB.line, 255);
    setPx(b, w, h, 14, 23, RGB.coral, 255);
    setPx(b, w, h, 17, 23, RGB.coral, 255);
    return b;
  })();

  // 5. platform-jam (32x32 game jam jar with coral jam + star)
  const jam = (() => {
    const w = 32,
      h = 32;
    const b = createCanvas(w, h);
    // Lid (x=9..22, y=3..7)
    fillRect(b, w, h, 9, 3, 14, 5, RGB.void, 255);
    fillRect(b, w, h, 10, 4, 12, 3, RGB.husk, 255);
    fillRect(b, w, h, 10, 4, 12, 1, RGB.coin, 255);
    // Jar neck (x=10..21, y=8..9)
    fillRect(b, w, h, 10, 8, 12, 2, RGB.void, 255);
    fillRect(b, w, h, 11, 8, 10, 2, RGB.plate, 255);
    // Jar glass body (x=6..25, y=10..28)
    for (let y = 10; y <= 28; y++) {
      for (let x = 6; x <= 25; x++) {
        if ((x === 6 || x === 25) && (y === 10 || y === 28)) continue;
        let col = RGB.plate;
        if (
          x === 6 ||
          x === 25 ||
          y === 10 ||
          y === 28 ||
          ((x === 7 || x === 24) && (y === 11 || y === 27))
        ) {
          col = RGB.void;
        } else if (y >= 13 && y <= 26 && x >= 8 && x <= 23) {
          col = y <= 14 ? RGB.coralHi : RGB.coral;
          if (y >= 24) col = RGB.coralLo;
        }
        setPx(b, w, h, x, y, col, 255);
      }
    }
    // Glass specular streak on left
    fillRect(b, w, h, 9, 13, 1, 11, RGB.ink, 255);
    // Cream/coin label with pixel star (x=11..20, y=16..23)
    fillRect(b, w, h, 11, 16, 10, 8, RGB.void, 255);
    fillRect(b, w, h, 12, 17, 8, 6, RGB.coin, 255);
    // Tiny star on label
    setPx(b, w, h, 15, 18, RGB.coral, 255);
    setPx(b, w, h, 16, 18, RGB.coral, 255);
    fillRect(b, w, h, 14, 19, 4, 2, RGB.coral, 255);
    setPx(b, w, h, 14, 21, RGB.coral, 255);
    setPx(b, w, h, 17, 21, RGB.coral, 255);
    return b;
  })();

  return { gb, browser, arduboy, arcade, jam };
}

async function generatePlatformBadges() {
  const results = [];
  results.push(
    ...(await generateLegacyBadge(
      "_source/legacy/godot-icon.png",
      "platform-pc",
    )),
  );
  results.push(
    ...(await generateLegacyBadge(
      "_source/legacy/vrm-icon.png",
      "platform-vr",
    )),
  );

  const custom = buildPlatformPixelBadges();
  for (const [key, buf] of Object.entries(custom)) {
    const res = await writePng8AndWebp(
      buf,
      32,
      32,
      path.join(BADGES_DIR, `platform-${key}`),
      PALETTES.ext,
    );
    results.push(
      { file: `assets/img/ui/badges/platform-${key}.png`, bytes: res.pngBytes },
      {
        file: `assets/img/ui/badges/platform-${key}.webp`,
        bytes: res.webpBytes,
      },
    );
  }
  return results;
}

/* ============================================================================
 * 8. U-07: Trophy Icons (24x24, #E2E6F3 silver-platinum per D-02a)
 * ========================================================================== */
const TROPHY_GRIDS = {
  "first-boot": [
    "........................",
    "....kkkkkkkkkkkkkkkk....",
    "...kssssssssssssssssk...",
    "..kssppppppppppppppssk..",
    "..kspkkkkkkkkkkkkkkpsk..",
    "..kspkwwwwbbbbbbbbkpsk..",
    "..kspkwssswgggggggkpsk..",
    "..kspksswssgggggggkpsk..",
    "..kspkwssswggwwgggkpsk..",
    "..kspkbbbbggggggggkpsk..",
    "..kspkbbbbggggggggkpsk..",
    "..kspkkkkkkkkkkkkkkpsk..",
    "..kssppppppppppvvppssk..",
    "...kkkkkkkkkkkkkkkkkk...",
    "........kssssssk........",
    ".......kssbbbbssk.......",
    ".....kkssbbbbbbsskk.....",
    "....kwwwwssssssssssk....",
    "....kkkkkkkkkkkkkkkk....",
    "........................",
    "........................",
    "........................",
    "........................",
    "........................",
  ],
  "theme-hopper": [
    "........................",
    "........kkkkkkkk........",
    "......kksssssssskk......",
    ".....kssbbbbbbbbssk.....",
    "....ksbllgggggbbbbkk....",
    "...ksblgwwggggbbbbssk...",
    "...ksblgwwgggvbbbbssk...",
    "..kssblgggggvvvbbbsssk..",
    "..ksbllggggvvvvbbbsssk..",
    "..ksbccccclvvvvcccbssk..",
    "..ksbccccchhccchccbssk..",
    "..ksbccccchhccchccbssk..",
    "...ksbcccdddddddccssk...",
    "...ksbcccdddddddccssk...",
    "....ksbbccccccccbssk....",
    ".....kssbbbbbbbbssk.....",
    "......kksssssssskk......",
    "........kssssssk........",
    "......kkssbbbbsskk......",
    ".....kwwwwssssssssk.....",
    ".....kkkkkkkkkkkkkk.....",
    "........................",
    "........................",
    "........................",
  ],
  "cart-collector": [
    "........................",
    ".......kkkkkkkkkk.......",
    "......kssssssssssk......",
    "..kkkkksbbccccbbskkkkk..",
    ".kssbbkksbccccbbskbbssk.",
    ".kslllbksbbbbbbskllllsk.",
    ".kslcclksssssssskllccsk.",
    ".kslcclksbbbbbbkslccpsk.",
    ".kslllsksssssssskllppsk.",
    ".kssbbkksddddddskbbsssk.",
    "..kssskkkkkkkkkkkssssk..",
    "...kssssssssssssssssk...",
    "....ksbbbbbbbbbbbbssk...",
    "....kssbbbbbbbbbbsssk...",
    ".....kkssssssssssskk....",
    "........kssssssk........",
    ".......kssbbbbssk.......",
    ".....kkssbbbbbbsskk.....",
    "....kwwwwssssssssssk....",
    "....kkkkkkkkkkkkkkkk....",
    "........................",
    "........................",
    "........................",
    "........................",
  ],
  "night-owl": [
    "........................",
    "........kkkkkkkk........",
    "......kksssssssskk......",
    ".....ksswwwbbbbbbssk....",
    "....kswwwsskkbbbbbbk....",
    "...kswwwsskkkbbbbsssk...",
    "...kswwwsk.w.kbbbsssk...",
    "..ksswwwk.....kbbssssk..",
    "..kswwwsk..w..kbbssssk..",
    "..kswwwsk.....kbbssssk..",
    "..ksswwwsk...kbbbssssk..",
    "...kswwwwskkkbbbbsssk...",
    "...ksswwwwssbbbbbsssk...",
    "....ksswwwwsssssbssk....",
    ".....ksssooooooosssk....",
    "......kksssssssskk......",
    "........kssssssk........",
    "......kkssbbbbsskk......",
    ".....kwwwwssssssssk.....",
    ".....kkkkkkkkkkkkkk.....",
    "........................",
    "........................",
    "........................",
    "........................",
  ],
  konami: [
    "........................",
    ".........kkkkkk.........",
    "........kwwwwwwk........",
    "........kssllssk........",
    "...kkkkkksllllskkkkkk...",
    "..kssssssllllllssssssk..",
    "..ksllbbbllllllbbbccsk..",
    "..kslbbkllllllllkchcsk..",
    "..kslbbkllllllllkcccsk..",
    "..ksllbbbllllllbccdcsk..",
    "..ksspppppppppppppppsk..",
    "...kkkkkksllllskkkkkk...",
    "........ksppppsk........",
    "........ksbbbbssk.......",
    ".......kssbbbbbbssk.....",
    "......kwwwwssssssssk....",
    "......kkkkkkkkkkkkkk....",
    ".........kcccck.........",
    "........kchhhcck........",
    ".........kcccck.........",
    "..........kkkk..........",
    "........................",
    "........................",
    "........................",
  ],
  "high-scorer": [
    "........................",
    "...kkk............kkk...",
    "..ksssk...kkkk...ksssk..",
    "..kswwsk.kwwwwk.kssbsk..",
    "...kssskksssssskssbsk...",
    "...kssssssssssssssbsk...",
    "....ksswwwwwwwwwssbk....",
    "....ksswssssssssssbk....",
    "....ksswccsswsssssbk....",
    "....ksswwwsswsssssbk....",
    "....ksscccsswsssssbk....",
    "....ksswsssswsssssbk....",
    "....ksswwwwwwwwwssbk....",
    ".....ksssssssssssbk.....",
    ".....kssbbbbbbbbbbk.....",
    "......kkkkkkkkkkkk......",
    "........kssssssk........",
    ".......kssbbbbssk.......",
    ".....kkssbbbbbbsskk.....",
    "....kwwwwssssssssssk....",
    "....kkkkkkkkkkkkkkkk....",
    "........................",
    "........................",
    "........................",
  ],
  explorer: [
    "........................",
    "........kkkkkkkk........",
    "......kksssssssskk......",
    ".....kssbbbbbbbbssk.....",
    "....ksbbbbbwwbbbbbsk....",
    "...ksbbbbbwwwwbbbbbsk...",
    "...ksbbbbbwccwbbbbbsk...",
    "..kssbbbwssccsswbbbssk..",
    "..ksbbbwssccccsswbbbsk..",
    "..ksbbwwccccccccwwbbsk..",
    "..ksbbbwssbbbbswbbbsk...",
    "..kssbbbwssbbbswbbbssk..",
    "...ksbbbbbwbbwbbbbbsk...",
    "...ksbbbbbwbbwbbbbbsk...",
    "....ksbbbbbwwbbbbbsk....",
    ".....kssbbbbbbbbssk.....",
    "......kksssssssskk......",
    "........kssssssk........",
    "......kkssbbbbsskk......",
    ".....kwwwwssssssssk.....",
    ".....kkkkkkkkkkkkkk.....",
    "........................",
    "........................",
    "........................",
  ],
  completionist: [
    ".......kkkkkkkkkk.......",
    "......kwwwwwwwwwwk......",
    "..kkkksssssssssssskkkk..",
    ".ksssksswwwwwwwwsskbssk.",
    ".ksbsksswccchccwsskbsbk.",
    ".ksbsksswccccccwsskbsbk.",
    "..ksskksswddddwsskkssk..",
    "...kkksswwwwwwwwsskkk...",
    ".....kssssssssssssk.....",
    "......kssbbbbbbssk......",
    ".......kssbbbbssk.......",
    "........kssbbssk........",
    ".........kssssk.........",
    ".........kssssk.........",
    "........kssbbssk........",
    "......kkssbbbbsskk......",
    ".....kwwwwssssssssk.....",
    ".....kssbbbbbbbbssk.....",
    "....kwwwwssssssssssk....",
    "....kkkkkkkkkkkkkkkk....",
    "........................",
    "........................",
    "........................",
    "........................",
  ],
  locked: [
    "........................",
    "........kkkkkkkk........",
    "......kkllllllllkk......",
    ".....kllmmmmmmmmllk.....",
    "....kllmmkkkkkkmmllk....",
    "....klmmk......kmmlk....",
    "....klmmk......kmmlk....",
    "....klmmk......kmmlk....",
    "...kklmmkkkkkkkkmmlkk...",
    "..kppppppppppppppppppk..",
    "..kppllllllllllllllpkk..",
    "..kpplmmmmmmmmmmmmlpkk..",
    "..kpplmmmmlkklmmmmlpkk..",
    "..kpplmmmkmmmmkmmmlpkk..",
    "..kpplmmmkmmmmkmmmlpkk..",
    "..kpplmmmmlkklmmmmlpkk..",
    "..kpplmmmmkllkmmmmlpkk..",
    "..kpplmmmmkllkmmmmlpkk..",
    "..kppllllllllllllllpkk..",
    "...kkkkkkkkkkkkkkkkkk...",
    "........................",
    "........................",
    "........................",
    "........................",
  ],
};

// Fix trophy-explorer rows 10-11 to be 24 chars (earlier had 23)
TROPHY_GRIDS.explorer[10] = "..ksbbbwssbbbbsswbbbsk..";
TROPHY_GRIDS.explorer[11] = "..kssbbbwssbbsswbbbssk..";

async function generateTrophies() {
  const results = [];
  for (const [name, grid] of Object.entries(TROPHY_GRIDS)) {
    const { buf, w, h } = renderGrid(grid);
    const res = await writePng8AndWebp(
      buf,
      w,
      h,
      path.join(TROPHIES_DIR, `trophy-${name}`),
      PALETTES.ext,
    );
    results.push(
      {
        file: `assets/img/ui/trophies/trophy-${name}.png`,
        bytes: res.pngBytes,
      },
      {
        file: `assets/img/ui/trophies/trophy-${name}.webp`,
        bytes: res.webpBytes,
      },
    );
  }
  return results;
}

/* ============================================================================
 * 9. T-01: Team Portraits (4 x 64x64 + -idle)
 * ========================================================================== */
async function generateJaimeHdz() {
  const portraitSrc = path.join(ROOT, "assets/team/character_portrait.png");
  const spritesheetSrc = path.join(
    ROOT,
    "assets/team/character_spritesheet.png",
  );

  // Verify spritesheet row 0 exists (48x48 cell at 0,0) per D-24b
  const sheetMeta = await sharp(spritesheetSrc).metadata();
  if (sheetMeta.width < 48 || sheetMeta.height < 48) {
    throw new Error("Unexpected character_spritesheet.png dimensions");
  }

  // Base portrait: crisp 64x64 quantised to PNG-8 (%k <= 16) preserving original character palette
  const basePng = path.join(TEAM_DIR, "jaime-hdz.png");
  const baseWebp = path.join(TEAM_DIR, "jaime-hdz.webp");
  execFileSync("magick", [
    portraitSrc,
    "-channel",
    "A",
    "-threshold",
    "50%",
    "+channel",
    "+dither",
    "-colors",
    "15",
    "-strip",
    `PNG8:${basePng}`,
  ]);
  const baseWebpBytes = await writeLosslessWebpFromPng(basePng, baseWebp);

  // Idle frame: derived cleanly from base portrait — crisp RPG blink + 1-px head/shoulder bob
  const { data, info } = await sharp(basePng)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const w = info.width;
  const h = info.height;
  const idleBuf = createCanvas(w, h);

  // Shift portrait down 1px (keep bottom row anchored so shoulders stay grounded)
  for (let y = 0; y < h; y++) {
    const srcY = y === 0 ? 0 : y - 1;
    for (let x = 0; x < w; x++) {
      const si = (srcY * w + x) * 4;
      const di = (y * w + x) * 4;
      if (y === 0) {
        idleBuf[di + 3] = 0;
      } else {
        idleBuf[di] = data[si];
        idleBuf[di + 1] = data[si + 1];
        idleBuf[di + 2] = data[si + 2];
        idleBuf[di + 3] = data[si + 3];
      }
    }
  }

  // Sample skin & eyelid shadow colors directly from the quantised portrait
  const samplePx = (x, y) => {
    const i = (y * w + x) * 4;
    return [data[i], data[i + 1], data[i + 2]];
  };
  const skinCol = samplePx(31, 36);
  const lidCol = samplePx(24, 31); // dark eyelash/eyelid tone

  // Apply crisp closed-eye blink across left eye (x=21..27) and right eye (x=36..42)
  // Remember idleBuf is shifted +1 in Y relative to original portrait rows 31..35 -> rows 32..36
  for (const [xStart, xEnd] of [
    [21, 27],
    [36, 42],
  ]) {
    for (let x = xStart; x <= xEnd; x++) {
      // Upper lid -> skin
      setPx(idleBuf, w, h, x, 33, skinCol, 255);
      setPx(idleBuf, w, h, x, 34, skinCol, 255);
      // Closed lash line
      setPx(idleBuf, w, h, x, 35, lidCol, 255);
      // Lower sclera -> skin
      setPx(idleBuf, w, h, x, 36, skinCol, 255);
    }
  }

  const idlePng = path.join(TEAM_DIR, "jaime-hdz-idle.png");
  const idleWebp = path.join(TEAM_DIR, "jaime-hdz-idle.webp");
  const idlePngBytes = await writePng8(idleBuf, w, h, idlePng, null, 15);
  const idleWebpBytes = await writeLosslessWebpFromPng(idlePng, idleWebp);

  return [
    { file: "assets/img/team/jaime-hdz.png", bytes: fs.statSync(basePng).size },
    { file: "assets/img/team/jaime-hdz.webp", bytes: baseWebpBytes },
    { file: "assets/img/team/jaime-hdz-idle.png", bytes: idlePngBytes },
    { file: "assets/img/team/jaime-hdz-idle.webp", bytes: idleWebpBytes },
  ];
}

function drawCircle(buf, w, h, cx, cy, r, rgb) {
  const r2 = r * r;
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 <= r2) {
        setPx(buf, w, h, x, y, rgb, 255);
      }
    }
  }
}

function addOutline1px(buf, w, h, outlineRgb) {
  const copy = Buffer.from(buf);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      if (copy[idx + 3] > 0) continue;
      let touch = false;
      for (const [dx, dy] of [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      ]) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx >= 0 && nx < w && ny >= 0 && ny < h) {
          if (copy[(ny * w + nx) * 4 + 3] > 0) {
            touch = true;
            break;
          }
        }
      }
      if (touch) {
        setPx(buf, w, h, x, y, outlineRgb, 255);
      }
    }
  }
}

function drawQuestionMarkBadge(buf, w, h, accentRgb) {
  // Subtle "PLACEHOLDER" ? emblem in bottom-right corner (10x10)
  fillRect(buf, w, h, 50, 50, 12, 12, RGB.void, 255);
  fillRect(buf, w, h, 51, 51, 10, 10, RGB.night, 255);
  // '?' glyph
  fillRect(buf, w, h, 54, 53, 4, 1, accentRgb, 255);
  setPx(buf, w, h, 57, 54, accentRgb, 255);
  setPx(buf, w, h, 56, 55, accentRgb, 255);
  setPx(buf, w, h, 55, 56, accentRgb, 255);
  setPx(buf, w, h, 55, 58, accentRgb, 255);
}

function buildPlaceholderPortrait(variant, isIdle) {
  const w = 64;
  const h = 64;
  const buf = createCanvas(w, h);
  const dy = isIdle ? 1 : 0;

  // Base RPG silhouette bust (shared proportions, unique class headgear/prop & accent)
  // Shoulders
  for (let y = 44 + dy; y < 63; y++) {
    const halfW = Math.min(22, 12 + Math.floor((y - (44 + dy)) * 0.75));
    fillRect(buf, w, h, 32 - halfW, y, halfW * 2, 1, RGB.panel, 255);
    setPx(buf, w, h, 32 - halfW, y, RGB.line, 255);
    setPx(buf, w, h, 32 - halfW + 1, y, RGB.grid, 255);
  }
  // Neck
  fillRect(buf, w, h, 28, 37 + dy, 8, 8, RGB.line, 255);
  // Head silhouette
  drawCircle(buf, w, h, 31.5, 25 + dy, 13, RGB.line);
  drawCircle(buf, w, h, 32.5, 25.5 + dy, 12, RGB.panel);
  // Subtle inner rim highlight on left side of face/head
  for (let y = 16 + dy; y <= 33 + dy; y++) {
    setPx(buf, w, h, 20, y, RGB.grid, 255);
  }

  if (variant === "caffeineworks") {
    // Hooded dev/mage silhouette + coral scarf + steaming coffee mug
    drawCircle(buf, w, h, 31.5, 22 + dy, 15, RGB.line);
    drawCircle(buf, w, h, 31.5, 25 + dy, 12, RGB.panel);
    // Coral scarf / collar trim
    fillRect(buf, w, h, 22, 40 + dy, 20, 6, RGB.coral, 255);
    fillRect(buf, w, h, 22, 40 + dy, 20, 1, RGB.coralHi, 255);
    fillRect(buf, w, h, 24, 46 + dy, 6, 8, RGB.coralLo, 255);
    // Glowing pixel eyes
    fillRect(buf, w, h, 25, 24 + dy, 3, 2, isIdle ? RGB.ink : RGB.coralHi, 255);
    fillRect(buf, w, h, 35, 24 + dy, 3, 2, isIdle ? RGB.ink : RGB.coralHi, 255);
    // Coffee mug on left
    fillRect(buf, w, h, 10, 48, 9, 10, RGB.coin, 255);
    fillRect(buf, w, h, 19, 50, 2, 5, RGB.plate, 255);
    fillRect(buf, w, h, 11, 49, 7, 2, RGB.husk, 255);
    // Steam wisps (animated on idle)
    const steamShift = isIdle ? -2 : 0;
    setPx(buf, w, h, 13, 44 + steamShift, RGB.lilac, 255);
    setPx(buf, w, h, 12, 42 + steamShift, RGB.lilac, 255);
    setPx(buf, w, h, 16, 43 + steamShift, RGB.ink, 255);
    setPx(buf, w, h, 17, 41 + steamShift, RGB.ink, 255);
  } else if (variant === "d-corona") {
    // Scholar/alchemist silhouette with spiky hair tuft, glasses glint & plate collar
    for (let x = 23; x <= 40; x += 4) {
      fillRect(buf, w, h, x, 10 + dy, 3, 4, RGB.line, 255);
    }
    // Plate blue lab collar
    fillRect(buf, w, h, 21, 41 + dy, 22, 5, RGB.plate, 255);
    fillRect(buf, w, h, 29, 44 + dy, 6, 14, RGB.coin, 255);
    // Glasses frames + glint
    fillRect(buf, w, h, 22, 22 + dy, 8, 5, RGB.plate, 255);
    fillRect(buf, w, h, 33, 22 + dy, 8, 5, RGB.plate, 255);
    fillRect(buf, w, h, 30, 24 + dy, 3, 1, RGB.plate, 255);
    fillRect(buf, w, h, 23, 23 + dy, 6, 3, RGB.night, 255);
    fillRect(buf, w, h, 34, 23 + dy, 6, 3, RGB.night, 255);
    // Animated glasses glint
    const gx = isIdle ? 26 : 24;
    fillRect(buf, w, h, gx, 23 + dy, 2, 2, RGB.ink, 255);
    fillRect(buf, w, h, gx + 11, 23 + dy, 2, 2, RGB.ink, 255);
  } else if (variant === "seb-porthoz") {
    // Artist/composer silhouette with tilted beret + husk shoulder sash + sparkle
    fillRect(buf, w, h, 18, 12 + dy, 25, 6, RGB.husk, 255);
    fillRect(buf, w, h, 21, 10 + dy, 18, 3, RGB.husk, 255);
    setPx(buf, w, h, 30, 9 + dy, RGB.coin, 255);
    // Husk diagonal sash
    for (let i = 0; i < 16; i++) {
      fillRect(
        buf,
        w,
        h,
        20 + i,
        44 + dy + Math.floor(i * 0.7),
        5,
        3,
        RGB.husk,
        255,
      );
    }
    // Calm visor/eyes
    fillRect(buf, w, h, 24, 24 + dy, 4, 2, RGB.coin, 255);
    fillRect(buf, w, h, 35, 24 + dy, 4, 2, RGB.coin, 255);
    // Floating pixel music/star sparkle
    const sx = 12,
      sy = isIdle ? 20 : 22;
    setPx(buf, w, h, sx, sy, RGB.husk, 255);
    setPx(buf, w, h, sx - 1, sy, RGB.ink, 255);
    setPx(buf, w, h, sx + 1, sy, RGB.ink, 255);
    setPx(buf, w, h, sx, sy - 1, RGB.ink, 255);
    setPx(buf, w, h, sx, sy + 1, RGB.ink, 255);
  }

  addOutline1px(buf, w, h, RGB.void);

  const badgeAccent =
    variant === "caffeineworks"
      ? RGB.coral
      : variant === "d-corona"
        ? RGB.plate
        : RGB.husk;
  drawQuestionMarkBadge(buf, w, h, badgeAccent);

  return buf;
}

async function generateTeamPlaceholders() {
  const results = [];
  for (const slug of ["caffeineworks", "d-corona", "seb-porthoz"]) {
    for (const isIdle of [false, true]) {
      const suffix = isIdle ? "-idle" : "";
      const buf = buildPlaceholderPortrait(slug, isIdle);
      const base = path.join(TEAM_DIR, `placeholder-${slug}${suffix}`);
      const res = await writePng8AndWebp(buf, 64, 64, base, PALETTES.ext);
      results.push(
        {
          file: `assets/img/team/placeholder-${slug}${suffix}.png`,
          bytes: res.pngBytes,
        },
        {
          file: `assets/img/team/placeholder-${slug}${suffix}.webp`,
          bytes: res.webpBytes,
        },
      );
    }
  }
  return results;
}

/* ============================================================================
 * 10. Contact Sheet Generator (Night #1C0D2F, DMG #0F380F, Day #F6EEE3)
 * ========================================================================== */
function drawMiniLabel(buf, w, h, text, x, y, rgb) {
  const MINI = {
    A: ["010", "101", "111", "101", "101"],
    B: ["110", "101", "110", "101", "110"],
    C: ["111", "100", "100", "100", "111"],
    D: ["110", "101", "101", "101", "110"],
    E: ["111", "100", "110", "100", "111"],
    F: ["111", "100", "110", "100", "100"],
    G: ["111", "100", "101", "101", "111"],
    H: ["101", "101", "111", "101", "101"],
    I: ["111", "010", "010", "010", "111"],
    J: ["001", "001", "001", "101", "111"],
    K: ["101", "101", "110", "101", "101"],
    L: ["100", "100", "100", "100", "111"],
    M: ["101", "111", "111", "101", "101"],
    N: ["101", "111", "111", "101", "101"],
    O: ["111", "101", "101", "101", "111"],
    P: ["111", "101", "111", "100", "100"],
    Q: ["111", "101", "101", "111", "001"],
    R: ["110", "101", "110", "101", "101"],
    S: ["111", "100", "111", "001", "111"],
    T: ["111", "010", "010", "010", "010"],
    U: ["101", "101", "101", "101", "111"],
    V: ["101", "101", "101", "101", "010"],
    W: ["101", "101", "111", "111", "101"],
    X: ["101", "101", "010", "101", "101"],
    Y: ["101", "101", "010", "010", "010"],
    Z: ["111", "001", "010", "100", "111"],
    0: ["111", "101", "101", "101", "111"],
    1: ["010", "110", "010", "010", "111"],
    2: ["111", "001", "111", "100", "111"],
    3: ["111", "001", "111", "001", "111"],
    4: ["101", "101", "111", "001", "001"],
    5: ["111", "100", "111", "001", "111"],
    6: ["111", "100", "111", "101", "111"],
    7: ["111", "001", "001", "010", "010"],
    8: ["111", "101", "111", "101", "111"],
    9: ["111", "101", "111", "001", "111"],
    "-": ["000", "000", "111", "000", "000"],
    ":": ["000", "010", "000", "010", "000"],
    "/": ["001", "001", "010", "100", "100"],
    ".": ["000", "000", "000", "000", "010"],
    " ": ["000", "000", "000", "000", "000"],
  };
  let cx = x;
  for (const ch of text.toUpperCase()) {
    const g = MINI[ch] || MINI[" "];
    for (let gy = 0; gy < 5; gy++) {
      for (let gx = 0; gx < 3; gx++) {
        if (g[gy][gx] === "1") {
          fillRect(buf, w, h, cx + gx * 2, y + gy * 2, 2, 2, rgb, 255);
        }
      }
    }
    cx += 8;
  }
}

async function blitScaled(
  dstBuf,
  dstW,
  dstH,
  srcPngPath,
  dx,
  dy,
  scale = 2,
  tintRgb = null,
) {
  const { data, info } = await sharp(srcPngPath)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  for (let sy = 0; sy < info.height; sy++) {
    for (let sx = 0; sx < info.width; sx++) {
      const si = (sy * info.width + sx) * 4;
      const a = data[si + 3];
      if (a < 128) continue;
      const col = tintRgb || [data[si], data[si + 1], data[si + 2]];
      fillRect(
        dstBuf,
        dstW,
        dstH,
        dx + sx * scale,
        dy + sy * scale,
        scale,
        scale,
        col,
        255,
      );
    }
  }
}

async function generateContactSheet() {
  const themes = [
    {
      name: "NIGHT #1C0D2F",
      bg: RGB.night,
      fg: RGB.ink,
      tint: RGB.ink,
      panel: "night",
    },
    {
      name: "DMG #0F380F",
      bg: RGB.dmg0,
      fg: RGB.dmg3,
      tint: RGB.dmg3,
      panel: "dmg",
    },
    {
      name: "DAY #F6EEE3",
      bg: RGB.dayBg,
      fg: RGB.dayText,
      tint: RGB.dayText,
      panel: "day",
    },
  ];

  const colW = 460;
  const totalW = colW * 3;
  const totalH = 920;
  const buf = createCanvas(totalW, totalH);

  const iconPngs = fs
    .readdirSync(ICONS_PNG_DIR)
    .filter((f) => f.endsWith(".png"))
    .sort();
  const glyphs = ["dpad", "a", "b", "start", "select"];
  const ribbons = ["new", "jam", "web", "gb", "year"];
  const badges = ["pc", "vr", "gb", "browser", "arduboy", "arcade", "jam"];
  const trophies = [
    "first-boot",
    "theme-hopper",
    "cart-collector",
    "night-owl",
    "konami",
    "high-scorer",
    "explorer",
    "completionist",
    "locked",
  ];
  const team = [
    "jaime-hdz",
    "jaime-hdz-idle",
    "placeholder-caffeineworks",
    "placeholder-caffeineworks-idle",
    "placeholder-d-corona",
    "placeholder-d-corona-idle",
    "placeholder-seb-porthoz",
    "placeholder-seb-porthoz-idle",
  ];

  for (let ti = 0; ti < themes.length; ti++) {
    const t = themes[ti];
    const ox = ti * colW;
    fillRect(buf, totalW, totalH, ox, 0, colW, totalH, t.bg, 255);

    drawMiniLabel(
      buf,
      totalW,
      totalH,
      `TR-F4 UI KIT - ${t.name}`,
      ox + 16,
      16,
      t.fg,
    );

    // Frames (9-slice panel + mask + CRT)
    drawMiniLabel(
      buf,
      totalW,
      totalH,
      "9-SLICE PANELS + CRT BEZEL",
      ox + 16,
      40,
      t.fg,
    );
    await blitScaled(
      buf,
      totalW,
      totalH,
      path.join(UI_DIR, `panel-9slice-${t.panel}.png`),
      ox + 16,
      58,
      2,
    );
    await blitScaled(
      buf,
      totalW,
      totalH,
      path.join(UI_DIR, "panel-9slice-mask.png"),
      ox + 76,
      58,
      2,
      t.tint,
    );
    await blitScaled(
      buf,
      totalW,
      totalH,
      path.join(UI_DIR, "crt-frame-9slice.png"),
      ox + 140,
      58,
      2,
    );

    // Cursors + Glyphs
    drawMiniLabel(
      buf,
      totalW,
      totalH,
      "CURSORS + GLYPHS (2X)",
      ox + 260,
      40,
      t.fg,
    );
    await blitScaled(
      buf,
      totalW,
      totalH,
      path.join(UI_DIR, "cursor-hand.png"),
      ox + 260,
      58,
      2,
    );
    await blitScaled(
      buf,
      totalW,
      totalH,
      path.join(UI_DIR, "cursor-hand-press.png"),
      ox + 300,
      58,
      2,
    );
    for (let gi = 0; gi < glyphs.length; gi++) {
      await blitScaled(
        buf,
        totalW,
        totalH,
        path.join(GLYPHS_DIR, `${glyphs[gi]}.png`),
        ox + 260 + gi * 38,
        98,
        2,
      );
    }

    // 41 Icons (tinted in theme ink)
    drawMiniLabel(
      buf,
      totalW,
      totalH,
      "41 U-03 ICONS (16X16 AT 2X)",
      ox + 16,
      174,
      t.fg,
    );
    for (let ii = 0; ii < iconPngs.length; ii++) {
      const col = ii % 10;
      const row = Math.floor(ii / 10);
      await blitScaled(
        buf,
        totalW,
        totalH,
        path.join(ICONS_PNG_DIR, iconPngs[ii]),
        ox + 16 + col * 42,
        194 + row * 40,
        2,
        t.tint,
      );
    }

    // Ribbons
    drawMiniLabel(buf, totalW, totalH, "U-06 RIBBONS (2X)", ox + 16, 406, t.fg);
    let rx = ox + 16;
    for (const r of ribbons) {
      await blitScaled(
        buf,
        totalW,
        totalH,
        path.join(RIBBONS_DIR, `ribbon-${r}.png`),
        rx,
        424,
        2,
      );
      rx += r === "year" ? 72 : 56;
    }

    // Platform Badges
    drawMiniLabel(
      buf,
      totalW,
      totalH,
      "C-03 PLATFORM BADGES (32X32 AT 2X)",
      ox + 16,
      466,
      t.fg,
    );
    for (let bi = 0; bi < badges.length; bi++) {
      const col = bi % 6;
      const row = Math.floor(bi / 6);
      await blitScaled(
        buf,
        totalW,
        totalH,
        path.join(BADGES_DIR, `platform-${badges[bi]}.png`),
        ox + 16 + col * 72,
        486 + row * 70,
        2,
      );
    }

    // Trophies
    drawMiniLabel(
      buf,
      totalW,
      totalH,
      "U-07 TROPHIES (24X24 AT 2X)",
      ox + 16,
      636,
      t.fg,
    );
    for (let tri = 0; tri < trophies.length; tri++) {
      const col = tri % 8;
      const row = Math.floor(tri / 8);
      await blitScaled(
        buf,
        totalW,
        totalH,
        path.join(TROPHIES_DIR, `trophy-${trophies[tri]}.png`),
        ox + 16 + col * 54,
        654 + row * 54,
        2,
      );
    }

    // Team portraits (64x64 at 1x side-by-side base + idle)
    drawMiniLabel(
      buf,
      totalW,
      totalH,
      "T-01 TEAM PORTRAITS + IDLE (1X)",
      ox + 16,
      766,
      t.fg,
    );
    for (let mi = 0; mi < team.length; mi++) {
      const col = mi % 6;
      const row = Math.floor(mi / 6);
      await blitScaled(
        buf,
        totalW,
        totalH,
        path.join(TEAM_DIR, `${team[mi]}.png`),
        ox + 16 + col * 72,
        784 + row * 68,
        1,
      );
    }
  }

  const outPath = path.join(APPROVALS_DIR, "F4-uikit-contact-sheet.png");
  await sharp(buf, { raw: { width: totalW, height: totalH, channels: 4 } })
    .png({ compressionLevel: 9 })
    .toFile(outPath);
  return {
    file: "docs/99-archive/v0.4-redesign/approvals/F4-uikit-contact-sheet.png",
    bytes: fs.statSync(outPath).size,
  };
}

async function main() {
  ensureDirs();
  try {
    const panels = await generatePanel9Slices();
    const crt = await generateCrtFrame();
    const icons = await generateIcons();
    const glyphs = await generateGlyphs();
    const cursors = await generateCursors();
    const ribbons = await generateRibbons();
    const badges = await generatePlatformBadges();
    const trophies = await generateTrophies();
    const jaime = await generateJaimeHdz();
    const placeholders = await generateTeamPlaceholders();
    const sheet = await generateContactSheet();

    console.log(
      `TR-F4 generated: ${panels.length} panel 9-slices, ${crt.length} CRT frame files, ` +
        `${icons.length} icons (SVG+PNG), ${glyphs.length} glyphs (SVG+PNG), ` +
        `${cursors.length} cursors, ${ribbons.length} ribbons, ${badges.length} badge files, ` +
        `${trophies.length} trophy files, ${jaime.length + placeholders.length} team portrait files, ` +
        `and ${sheet.file} (${sheet.bytes} B).`,
    );
  } finally {
    fs.rmSync(TMP_DIR, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
