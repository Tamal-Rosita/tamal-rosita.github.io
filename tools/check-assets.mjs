#!/usr/bin/env node
/**
 * Asset hygiene & byte-budget checker (05-assets.md §3.7 + 04-technical-architecture.md §12 A-13).
 * Zero external dependencies (Node stdlib only).
 *
 * Enforces on assets/ (and <site-dir>/assets/ when --site-dir is passed):
 *   - Zero raw master files (.kra, .psd, .aseprite)
 *   - assets/vendor/three/* allowlisted (JS/MJS gzip <= 200 KB)
 *   - assets/video/* and animated .gif gameplay clips <= 600 KB (614,400 B)
 *   - assets/downloads/tamal-rosita-press-kit.zip (or press-kit.zip) <= 5 MB (5,242,880 B)
 *   - All other files <= 250 KB (256,000 B)
 *   - No .mp4 > 1 MB anywhere
 *   - If --site-dir is passed, also checks built root for leaked dev dirs (_source/, tools/, node_modules/, raw masters)
 *
 * Usage:
 *   node tools/check-assets.mjs [--site-dir _site]
 */

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");

const DEFAULT_CEILING = 250 * 1024; // 256,000 B (250 KB)
const VIDEO_CEILING = 600 * 1024; // 614,400 B (600 KB)
const PRESS_KIT_CEILING = 5 * 1024 * 1024; // 5,242,880 B (5 MB)
const THREE_GZ_CEILING = 200 * 1024; // 204,800 B (200 KB gzip)
const HERO_WARN_CEILING = 80 * 1024; // 81,920 B (80 KB)
const RASTER_WARN_CEILING = 60 * 1024; // 61,440 B (60 KB)

const RAW_MASTER_EXTS = new Set([".kra", ".psd", ".aseprite"]);
const RASTER_EXTS = new Set([
  ".png",
  ".webp",
  ".avif",
  ".jpg",
  ".jpeg",
  ".gif",
]);

function parseArgs(argv) {
  let siteDir = null;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--site-dir" && argv[i + 1]) {
      const raw = argv[++i];
      siteDir = path.isAbsolute(raw) ? raw : path.resolve(process.cwd(), raw);
    } else if (arg.startsWith("--site-dir=")) {
      const raw = arg.slice("--site-dir=".length);
      siteDir = path.isAbsolute(raw) ? raw : path.resolve(process.cwd(), raw);
    }
  }
  return { siteDir };
}

function walkFiles(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full));
    } else if (entry.isFile()) {
      results.push(full);
    }
  }
  return results.sort();
}

function formatKB(bytes) {
  return `${(bytes / 1024).toFixed(1)} KB (${bytes} B)`;
}

function scanAssetsRoot(baseDir, label, errors, warnings) {
  const assetsDir = path.join(baseDir, "assets");
  if (!fs.existsSync(assetsDir) || !fs.statSync(assetsDir).isDirectory()) {
    errors.push(`Missing assets directory: ${assetsDir}`);
    return 0;
  }

  const files = walkFiles(assetsDir);
  for (const absPath of files) {
    const rel = path.relative(baseDir, absPath).replace(/\\/g, "/");
    const ext = path.extname(absPath).toLowerCase();
    const size = fs.statSync(absPath).size;

    if (RAW_MASTER_EXTS.has(ext)) {
      errors.push(`[${label}] Raw master file forbidden: ${rel}`);
      continue;
    }

    if (rel.startsWith("assets/vendor/three/")) {
      if ((ext === ".js" || ext === ".mjs") && rel.includes("three")) {
        const gzSize = zlib.gzipSync(fs.readFileSync(absPath)).length;
        if (gzSize > THREE_GZ_CEILING) {
          errors.push(
            `[${label}] Vendored three.js gzip budget exceeded: ${rel} is ${formatKB(gzSize)} > 200 KB gz`,
          );
        }
      }
      continue;
    }

    if (rel.startsWith("assets/video/") || ext === ".gif") {
      if (size > VIDEO_CEILING) {
        errors.push(
          `[${label}] Video/GIF file > 600 KB ceiling: ${rel} is ${formatKB(size)}`,
        );
      }
      continue;
    }

    if (
      rel === "assets/downloads/tamal-rosita-press-kit.zip" ||
      rel === "assets/downloads/press-kit.zip"
    ) {
      if (size > PRESS_KIT_CEILING) {
        errors.push(
          `[${label}] Press kit > 5 MB ceiling: ${rel} is ${formatKB(size)}`,
        );
      }
      continue;
    }

    if (ext === ".mp4" && size > 1024 * 1024) {
      errors.push(
        `[${label}] MP4 > 1 MB outside allowlist: ${rel} is ${formatKB(size)}`,
      );
      continue;
    }

    if (size > DEFAULT_CEILING) {
      errors.push(
        `[${label}] File > 250 KB ceiling: ${rel} is ${formatKB(size)}`,
      );
      continue;
    }

    // Informational warnings for soft raster budgets (05 §3.3)
    if (rel.startsWith("assets/img/hero/") && RASTER_EXTS.has(ext)) {
      if (size > HERO_WARN_CEILING) {
        warnings.push(
          `[${label}] Hero image > 80 KB target: ${rel} is ${formatKB(size)}`,
        );
      }
    } else if (
      rel.startsWith("assets/img/") &&
      RASTER_EXTS.has(ext) &&
      size > RASTER_WARN_CEILING &&
      !rel.endsWith("mascot-tamal-1024.png")
    ) {
      warnings.push(
        `[${label}] Raster image > 60 KB target: ${rel} is ${formatKB(size)}`,
      );
    }
  }

  return files.length;
}

function scanBuiltSiteLeaks(siteDir, errors) {
  const forbiddenDirs = [
    "_source",
    "tools",
    "node_modules",
    "docs",
    ".editables",
  ];
  for (const dirName of forbiddenDirs) {
    const candidate = path.join(siteDir, dirName);
    if (fs.existsSync(candidate)) {
      errors.push(
        `[site] Excluded directory leaked into built site: ${dirName}/`,
      );
    }
  }
  const forbiddenFiles = [
    "package.json",
    "package-lock.json",
    "Gemfile",
    "Gemfile.lock",
    "Dockerfile",
  ];
  for (const fileName of forbiddenFiles) {
    const candidate = path.join(siteDir, fileName);
    if (fs.existsSync(candidate)) {
      errors.push(`[site] Excluded file leaked into built site: ${fileName}`);
    }
  }
  for (const absPath of walkFiles(siteDir)) {
    const ext = path.extname(absPath).toLowerCase();
    if (RAW_MASTER_EXTS.has(ext)) {
      errors.push(
        `[site] Raw master file leaked into built site: ${path.relative(siteDir, absPath)}`,
      );
    }
  }
}

function main() {
  const { siteDir } = parseArgs(process.argv.slice(2));
  const errors = [];
  const warnings = [];

  const repoCount = scanAssetsRoot(ROOT, "repo", errors, warnings);
  let siteCount = 0;

  if (siteDir) {
    if (!fs.existsSync(siteDir) || !fs.statSync(siteDir).isDirectory()) {
      console.error(`[FAIL] Site directory not found: ${siteDir}`);
      process.exit(1);
    }
    siteCount = scanAssetsRoot(siteDir, "site", errors, warnings);
    scanBuiltSiteLeaks(siteDir, errors);
  }

  for (const w of warnings) {
    console.warn(`[WARN] ${w}`);
  }

  if (errors.length > 0) {
    for (const e of errors) {
      console.error(`[FAIL] ${e}`);
    }
    console.error(`\ncheck-assets failed with ${errors.length} error(s).`);
    process.exit(1);
  }

  const siteSummary = siteDir
    ? ` + ${siteCount} files in ${siteDir}/assets/`
    : "";
  console.log(
    `check-assets PASS: ${repoCount} files in assets/${siteSummary} within ceilings (0 raw masters).`,
  );
}

main();
