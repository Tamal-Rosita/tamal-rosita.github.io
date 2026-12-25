#!/usr/bin/env node
/**
 * TR-F9 — Game Cover Normalisation (10:9 Cartridge Labels, WebP, Focus).
 *
 * Reads all unique game slugs from _projects/*.md, locates local cover masters
 * in _source/covers/, computes a 10:9 focal crop per
 * cover_focus, and exports:
 *   - assets/img/covers/<slug>.webp       (320x288, <= 30 KB)
 *   - assets/img/covers/<slug>-160.webp   (160x144, <= 12 KB)
 *   - assets/img/covers/placeholder-cover-160.webp (160x144, <= 12 KB)
 *   - docs/99-archive/v0.4-redesign/approvals/F9-covers-sheet.png
 *   - tools/covers-map.json               (M9 handoff mapping)
 *
 * Usage:
 *   node tools/make-covers.mjs
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";
import sharp from "sharp";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const PROJECTS_DIR = path.join(ROOT, "_projects");
const SOURCE_COVERS_DIR = path.join(ROOT, "_source/covers");
const OUT_COVERS_DIR = path.join(ROOT, "assets/img/covers");
const SHEET_PATH = path.join(
  ROOT,
  "docs/99-archive/v0.4-redesign/approvals/F9-covers-sheet.png",
);
const COVERS_MAP_PATH = path.join(ROOT, "tools/covers-map.json");

const MAX_320_BYTES = 30720; // 30 KB
const MAX_160_BYTES = 12288; // 12 KB

/**
 * Canonical slug -> local source + recommended cover_focus + cover_pixel overrides.
 * Never hot-links external image CDNs.
 */
const COVER_CONFIG = {
  "boom-destroy-planets": {
    source: "_source/covers/BOOM.png",
    cover_focus: "50% 50%",
    cover_pixel: false,
  },
  "chicken-flu": {
    source: "_source/covers/ChickenFlu.png",
    cover_focus: "50% 50%",
    cover_pixel: false,
  },
  "dani-mi-verdad-e0": {
    source: "_source/covers/DaniMiVerdad.png",
    cover_focus: "45% 45%",
    cover_pixel: false,
  },
  "dope-me-laugh": {
    source: "_source/covers/DopeMeLaugh.png",
    cover_focus: "50% 50%",
    cover_pixel: false,
  },
  "dye-my-roots-hex": {
    source: "_source/covers/DyeMyRootsHEX.png",
    cover_focus: "50% 50%",
    cover_pixel: false,
  },
  "el-tesoro-de-boturini": {
    source: "_source/covers/ElTesoroDeBoturini.png",
    cover_focus: "45% 50%",
    cover_pixel: true,
  },
  "flappy-bacon-a-tor": {
    source: "_source/covers/FlappyBACON-A-TOR.png",
    cover_focus: "50% 50%",
    cover_pixel: false,
  },
  "frutiger-escape": {
    source: "_source/covers/FrutigerESC.png",
    cover_focus: "50% 45%",
    cover_pixel: false,
  },
  "godot-vrm-viewer": {
    source: "_source/covers/GodotVRMViewer.png",
    cover_focus: "48% 45%",
    cover_pixel: false,
  },
  lighter: {
    source: "_source/covers/Lighter.png",
    cover_focus: "50% 50%",
    cover_pixel: false,
  },
  "lost-in-the-deep": {
    source: "_source/covers/LostInTheDeep.png",
    cover_focus: "50% 50%",
    cover_pixel: false,
  },
  manitas: {
    source: "_source/covers/Manitas.jpg",
    cover_focus: "12% 50%",
    cover_pixel: false,
  },
  naia: {
    source: ["_source/covers/NAIA.png", "_source/covers/naia.png"],
    cover_focus: "50% 50%",
    cover_pixel: true,
  },
  "super-penguin-rescue-64": {
    source: "_source/covers/SuperPenguinRescue64.png",
    cover_focus: "50% 70%",
    cover_pixel: false,
  },
  "supermassive-whitehole": {
    source: "_source/covers/SupermassiveWhitehole.png",
    cover_focus: "42% 50%",
    cover_pixel: true,
  },
};

function parseFrontMatter(filePath) {
  const raw = fs.readFileSync(filePath, "utf8");
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!match) return null;
  return yaml.load(match[1]);
}

function discoverGames() {
  const files = fs
    .readdirSync(PROJECTS_DIR)
    .filter((f) => f.endsWith(".md"))
    .sort();

  const games = new Map();
  for (const file of files) {
    const fm = parseFrontMatter(path.join(PROJECTS_DIR, file));
    if (!fm || !fm.ref || fm.lang !== "en") continue;
    games.set(fm.ref, {
      slug: fm.ref,
      title: fm.title || fm.ref,
      fmFocus: fm.cover_focus || "50% 50%",
      fmPixel: Boolean(fm.cover_pixel),
    });
  }
  return Array.from(games.values()).sort((a, b) =>
    a.slug.localeCompare(b.slug),
  );
}

function resolveSourcePath(slug) {
  const cfg = COVER_CONFIG[slug];
  if (!cfg) return null;
  const candidates = Array.isArray(cfg.source) ? cfg.source : [cfg.source];
  for (const rel of candidates) {
    const abs = path.join(ROOT, rel);
    if (fs.existsSync(abs)) return { rel, abs };
  }
  // Fallback auto-discovery in _source/covers/
  if (fs.existsSync(SOURCE_COVERS_DIR)) {
    const norm = slug.replace(/[^a-z0-9]/g, "");
    for (const f of fs.readdirSync(SOURCE_COVERS_DIR)) {
      const fNorm = path
        .parse(f)
        .name.toLowerCase()
        .replace(/[^a-z0-9]/g, "");
      if (fNorm === norm) {
        const rel = path.posix.join("_source/covers", f);
        return { rel, abs: path.join(ROOT, rel) };
      }
    }
  }
  return null;
}

function parseFocus(focusStr = "50% 50%") {
  const keywordMap = {
    left: 0,
    top: 0,
    center: 0.5,
    right: 1,
    bottom: 1,
  };
  const parts = String(focusStr).trim().toLowerCase().split(/\s+/);
  const parsePart = (p, fallback) => {
    if (!p) return fallback;
    if (p in keywordMap) return keywordMap[p];
    if (p.endsWith("%")) {
      const n = parseFloat(p);
      return Number.isFinite(n) ? Math.max(0, Math.min(1, n / 100)) : fallback;
    }
    const n = parseFloat(p);
    return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : fallback;
  };
  const fx = parsePart(parts[0], 0.5);
  const fy = parsePart(parts[1] ?? parts[0], 0.5);
  return { fx, fy };
}

function compute10x9Crop(width, height, focusStr) {
  const { fx, fy } = parseFocus(focusStr);
  const targetAspect = 10 / 9;
  const srcAspect = width / height;

  let cropW, cropH, left, top;
  if (Math.abs(srcAspect - targetAspect) < 0.002) {
    cropW = width;
    cropH = height;
    left = 0;
    top = 0;
  } else if (srcAspect > targetAspect) {
    cropH = height;
    cropW = Math.min(width, Math.round((height * 10) / 9));
    left = Math.max(
      0,
      Math.min(width - cropW, Math.round((width - cropW) * fx)),
    );
    top = 0;
  } else {
    cropW = width;
    cropH = Math.min(height, Math.round((width * 9) / 10));
    left = 0;
    top = Math.max(
      0,
      Math.min(height - cropH, Math.round((height - cropH) * fy)),
    );
  }

  return { left, top, width: cropW, height: cropH };
}

async function encodeWebpBudget(
  pipeline,
  { outPath, maxBytes, isPixel, initialQuality = 82 },
) {
  if (isPixel) {
    const losslessBuf = await pipeline
      .clone()
      .webp({ lossless: true, effort: 6 })
      .toBuffer();
    if (losslessBuf.length <= maxBytes) {
      fs.writeFileSync(outPath, losslessBuf);
      return { bytes: losslessBuf.length, mode: "lossless" };
    }
    // Fallback to nearLossless high quality if a 256-color pixel render exceeds byte cap
    for (let q = 95; q >= 75; q -= 5) {
      const buf = await pipeline
        .clone()
        .webp({ nearLossless: true, quality: q, effort: 6 })
        .toBuffer();
      if (buf.length <= maxBytes) {
        fs.writeFileSync(outPath, buf);
        return { bytes: buf.length, mode: `nearLossless-q${q}` };
      }
    }
  }

  for (let q = initialQuality; q >= 50; q -= 4) {
    const buf = await pipeline
      .clone()
      .webp({ quality: q, effort: 6 })
      .toBuffer();
    if (buf.length <= maxBytes) {
      fs.writeFileSync(outPath, buf);
      return { bytes: buf.length, mode: `q${q}` };
    }
  }

  throw new Error(`Could not encode ${outPath} within ${maxBytes} B`);
}

async function main() {
  fs.mkdirSync(OUT_COVERS_DIR, { recursive: true });
  fs.mkdirSync(path.dirname(SHEET_PATH), { recursive: true });

  const games = discoverGames();
  const coversMap = {};
  const missing = [];
  const sheetTiles = [];

  for (const game of games) {
    const cfg = COVER_CONFIG[game.slug] || {};
    const coverFocus = cfg.cover_focus || game.fmFocus || "50% 50%";
    const coverPixel =
      cfg.cover_pixel !== undefined ? cfg.cover_pixel : game.fmPixel;
    const resolved = resolveSourcePath(game.slug);

    if (!resolved) {
      missing.push(game.slug);
      console.warn(
        `[WARN] Missing cover source for "${game.slug}" -> using placeholder-cover.webp`,
      );
      coversMap[game.slug] = {
        cover: "/assets/img/covers/placeholder-cover.webp",
        cover_160: "/assets/img/covers/placeholder-cover-160.webp",
        cover_focus: coverFocus,
        cover_pixel: false,
        source: null,
        placeholder: true,
      };
      continue;
    }

    const img = sharp(resolved.abs).rotate();
    const meta = await img.metadata();
    const crop = compute10x9Crop(meta.width, meta.height, coverFocus);
    const kernel = coverPixel ? sharp.kernel.nearest : sharp.kernel.lanczos3;

    const cropped = img.extract(crop);
    const out320Path = path.join(OUT_COVERS_DIR, `${game.slug}.webp`);
    const out160Path = path.join(OUT_COVERS_DIR, `${game.slug}-160.webp`);

    const pipe320 = cropped.clone().resize(320, 288, { kernel, fit: "fill" });
    const pipe160 = cropped.clone().resize(160, 144, { kernel, fit: "fill" });

    const res320 = await encodeWebpBudget(pipe320, {
      outPath: out320Path,
      maxBytes: MAX_320_BYTES,
      isPixel: coverPixel,
      initialQuality: 82,
    });
    const res160 = await encodeWebpBudget(pipe160, {
      outPath: out160Path,
      maxBytes: MAX_160_BYTES,
      isPixel: coverPixel,
      initialQuality: 82,
    });

    coversMap[game.slug] = {
      cover: `/assets/img/covers/${game.slug}.webp`,
      cover_160: `/assets/img/covers/${game.slug}-160.webp`,
      cover_focus: coverFocus,
      cover_pixel: coverPixel,
      source: resolved.rel,
      crop: `${crop.width}x${crop.height}+${crop.left}+${crop.top}`,
      bytes_320: res320.bytes,
      bytes_160: res160.bytes,
      mode_320: res320.mode,
      mode_160: res160.mode,
    };

    sheetTiles.push({
      slug: game.slug,
      path: out320Path,
      label: `${game.slug}\nfocus: ${coverFocus} | ${coverPixel ? "pixel" : "smooth"} | ${(res320.bytes / 1024).toFixed(1)}KB`,
    });

    console.log(
      `[OK] ${game.slug}: ${resolved.rel} (${meta.width}x${meta.height}) -> crop ${crop.width}x${crop.height}+${crop.left}+${crop.top} -> 320 (${res320.bytes} B, ${res320.mode}), 160 (${res160.bytes} B, ${res160.mode})`,
    );
  }

  // Generate placeholder-cover-160.webp from placeholder-cover.webp
  const placeholder320 = path.join(OUT_COVERS_DIR, "placeholder-cover.webp");
  const placeholder160 = path.join(
    OUT_COVERS_DIR,
    "placeholder-cover-160.webp",
  );
  if (fs.existsSync(placeholder320)) {
    const pRes = await encodeWebpBudget(
      sharp(placeholder320).resize(160, 144, {
        kernel: sharp.kernel.lanczos3,
        fit: "fill",
      }),
      {
        outPath: placeholder160,
        maxBytes: MAX_160_BYTES,
        isPixel: false,
        initialQuality: 82,
      },
    );
    console.log(
      `[OK] placeholder-cover-160.webp: ${pRes.bytes} B (${pRes.mode})`,
    );
  }

  // Build labelled F9-covers-sheet.png via magick montage
  if (sheetTiles.length > 0) {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "tr-f9-sheet-"));
    try {
      const tileArgs = [];
      for (const t of sheetTiles) {
        const tmpPng = path.join(tmpDir, `${t.slug}.png`);
        await sharp(t.path).png().toFile(tmpPng);
        tileArgs.push("-label", t.label, tmpPng);
      }
      execFileSync("magick", [
        "montage",
        ...tileArgs,
        "-geometry",
        "320x288+12+16",
        "-tile",
        "5x3",
        "-background",
        "#1C0D2F",
        "-fill",
        "#FEFEFC",
        "-bordercolor",
        "#402563",
        "-border",
        "2",
        "-pointsize",
        "13",
        "-strip",
        SHEET_PATH,
      ]);
      console.log(
        `[OK] Wrote ${path.relative(ROOT, SHEET_PATH)} (${fs.statSync(SHEET_PATH).size} B)`,
      );
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  }

  // Write tools/covers-map.json for M9 integration
  fs.writeFileSync(
    COVERS_MAP_PATH,
    JSON.stringify(coversMap, null, 2) + "\n",
    "utf8",
  );
  console.log(
    `[OK] Wrote ${path.relative(ROOT, COVERS_MAP_PATH)} (${Object.keys(coversMap).length} covers)`,
  );

  if (missing.length > 0) {
    console.warn(`Missing covers (${missing.length}): ${missing.join(", ")}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
