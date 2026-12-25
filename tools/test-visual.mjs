#!/usr/bin/env node
/**
 * Visual regression matrix using Playwright (--use-gl=swiftshader, frozen ?debug=fx&t=0)
 * + sharp (tools/node_modules/sharp) for pixel diffing (<= 2% tolerance).
 * Zero pixelmatch/pngjs dependency.
 *
 * Usage:
 *   node tools/test-visual.mjs [--dir _site] [--update-baseline] [--diff]
 *                              [--baseline-dir docs/99-archive/v0.4-redesign/screenshots/baseline]
 *                              [--out-dir tools/reports/visual] [--threshold 2]
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { startServer } from "./serve-site.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");

const VIEWPORTS = [
  { name: "360x740", width: 360, height: 740 },
  { name: "768x1024", width: 768, height: 1024 },
  { name: "1280x800", width: 1280, height: 800 },
  { name: "1920x1080", width: 1920, height: 1080 },
];
const THEMES = ["night", "dmg", "day"];
const TIERS = ["0", "1", "2"];
const ROUTES = [
  "/",
  "/projects/",
  "/projects/naia/",
  "/console/",
  "/about",
  "/news/",
  "/404.html",
  "/styleguide/",
];

function parseArgs(argv) {
  const opts = {
    dir: path.join(ROOT, "_site"),
    updateBaseline: false,
    diff: false,
    baselineDir: path.join(
      ROOT,
      "docs/99-archive/v0.4-redesign/screenshots/baseline",
    ),
    outDir: path.join(__dirname, "reports", "visual"),
    thresholdPct: 2,
    tiers: TIERS,
    themes: THEMES,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--dir" && argv[i + 1]) {
      const raw = argv[++i];
      opts.dir = path.isAbsolute(raw) ? raw : path.resolve(process.cwd(), raw);
    } else if (arg.startsWith("--dir=")) {
      const raw = arg.slice("--dir=".length);
      opts.dir = path.isAbsolute(raw) ? raw : path.resolve(process.cwd(), raw);
    } else if (arg === "--update-baseline") {
      opts.updateBaseline = true;
    } else if (arg === "--diff") {
      opts.diff = true;
    } else if (arg === "--baseline-dir" && argv[i + 1]) {
      const raw = argv[++i];
      opts.baselineDir = path.isAbsolute(raw)
        ? raw
        : path.resolve(process.cwd(), raw);
    } else if (arg.startsWith("--baseline-dir=")) {
      const raw = arg.slice("--baseline-dir=".length);
      opts.baselineDir = path.isAbsolute(raw)
        ? raw
        : path.resolve(process.cwd(), raw);
    } else if (arg === "--out-dir" && argv[i + 1]) {
      const raw = argv[++i];
      opts.outDir = path.isAbsolute(raw)
        ? raw
        : path.resolve(process.cwd(), raw);
    } else if (arg.startsWith("--out-dir=")) {
      const raw = arg.slice("--out-dir=".length);
      opts.outDir = path.isAbsolute(raw)
        ? raw
        : path.resolve(process.cwd(), raw);
    } else if (arg === "--threshold" && argv[i + 1]) {
      opts.thresholdPct = Number(argv[++i]);
    } else if (arg.startsWith("--threshold=")) {
      opts.thresholdPct = Number(arg.slice("--threshold=".length));
    } else if (arg === "--tiers" && argv[i + 1]) {
      opts.tiers = argv[++i]
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    } else if (arg === "--themes" && argv[i + 1]) {
      opts.themes = argv[++i]
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    }
  }
  return opts;
}

function routeExistsOnDisk(siteDir, route) {
  const clean = route.replace(/^\/+/, "");
  if (clean === "") return fs.existsSync(path.join(siteDir, "index.html"));
  if (route.endsWith("/"))
    return fs.existsSync(path.join(siteDir, clean, "index.html"));
  if (fs.existsSync(path.join(siteDir, clean))) return true;
  if (fs.existsSync(path.join(siteDir, `${clean}.html`))) return true;
  return fs.existsSync(path.join(siteDir, clean, "index.html"));
}

function slugForRoute(route) {
  if (route === "/") return "home";
  return route.replace(/^\/+|\/+$/g, "").replace(/[^a-z0-9]+/gi, "-");
}

/**
 * Pixel-level RGBA diff using sharp (no pixelmatch/pngjs required).
 * Returns { diffPixels, totalPixels, diffPct, dimensionMismatch }.
 */
export async function diffPngWithSharp(
  baselinePath,
  actualPath,
  diffOutPath = null,
) {
  const [baseImg, actImg] = await Promise.all([
    sharp(baselinePath)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true }),
    sharp(actualPath).ensureAlpha().raw().toBuffer({ resolveWithObject: true }),
  ]);

  const bw = baseImg.info.width;
  const bh = baseImg.info.height;
  const aw = actImg.info.width;
  const ah = actImg.info.height;

  if (bw !== aw || bh !== ah) {
    return {
      dimensionMismatch: true,
      expected: `${bw}x${bh}`,
      actual: `${aw}x${ah}`,
      diffPixels: bw * bh,
      totalPixels: bw * bh,
      diffPct: 100,
    };
  }

  const totalPixels = bw * bh;
  const bBuf = baseImg.data;
  const aBuf = actImg.data;
  const diffBuf = diffOutPath ? Buffer.alloc(bBuf.length) : null;
  const channelTolerance = 12; // ~4.7% per-channel anti-aliasing tolerance
  let diffPixels = 0;

  for (let i = 0; i < bBuf.length; i += 4) {
    const dr = Math.abs(bBuf[i] - aBuf[i]);
    const dg = Math.abs(bBuf[i + 1] - aBuf[i + 1]);
    const db = Math.abs(bBuf[i + 2] - aBuf[i + 2]);
    const da = Math.abs(bBuf[i + 3] - aBuf[i + 3]);

    const changed =
      dr > channelTolerance ||
      dg > channelTolerance ||
      db > channelTolerance ||
      da > channelTolerance;

    if (changed) {
      diffPixels += 1;
      if (diffBuf) {
        diffBuf[i] = 255;
        diffBuf[i + 1] = 40;
        diffBuf[i + 2] = 160;
        diffBuf[i + 3] = 255;
      }
    } else if (diffBuf) {
      const luma = Math.round((aBuf[i] + aBuf[i + 1] + aBuf[i + 2]) / 6);
      diffBuf[i] = luma;
      diffBuf[i + 1] = luma;
      diffBuf[i + 2] = luma;
      diffBuf[i + 3] = 255;
    }
  }

  const diffPct = totalPixels > 0 ? (diffPixels / totalPixels) * 100 : 0;

  if (diffBuf && diffPixels > 0 && diffOutPath) {
    fs.mkdirSync(path.dirname(diffOutPath), { recursive: true });
    await sharp(diffBuf, { raw: { width: bw, height: bh, channels: 4 } })
      .png()
      .toFile(diffOutPath);
  }

  return {
    dimensionMismatch: false,
    diffPixels,
    totalPixels,
    diffPct: Number(diffPct.toFixed(4)),
  };
}

async function loadPlaywright() {
  try {
    const mod = await import("playwright");
    return mod.chromium || mod.default?.chromium;
  } catch {
    console.error(
      "[MISSING DEP] test-visual requires: playwright (pixel diffing uses bundled sharp)",
    );
    console.error(
      "Install in tools/ (offline-safe if cached in ~/.npm/_cacache):",
    );
    console.error(
      "  npm --prefix tools install --no-save --prefer-offline playwright",
    );
    console.error("Or run when online:");
    console.error("  npm --prefix tools install --no-save playwright");
    process.exit(1);
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!fs.existsSync(opts.dir)) {
    console.error(`[FAIL] Site directory not found: ${opts.dir}`);
    process.exit(1);
  }

  const chromium = await loadPlaywright();

  const activeRoutes = ROUTES.filter((r) => {
    if (routeExistsOnDisk(opts.dir, r)) return true;
    console.log(`[SKIP] Optional route not yet built: ${r}`);
    return false;
  });

  if (activeRoutes.length === 0) {
    console.error("[FAIL] No routes found to capture.");
    process.exit(1);
  }

  const srv = await startServer({ dir: opts.dir, port: 0, gzip: true });
  const browser = await chromium.launch({
    headless: true,
    args: ["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"],
  });

  fs.mkdirSync(opts.outDir, { recursive: true });
  if (opts.updateBaseline) {
    fs.mkdirSync(opts.baselineDir, { recursive: true });
  }

  const reportEntries = [];
  const diffFailures = [];

  try {
    for (const vp of VIEWPORTS) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
      });
      await context.addInitScript(() => {
        try {
          window.sessionStorage.setItem("tr.boot.seen", "1");
        } catch {
          // Ignore storage errors.
        }
      });
      const page = await context.newPage();

      for (const route of activeRoutes) {
        const slug = slugForRoute(route);
        for (const theme of opts.themes) {
          for (const tier of opts.tiers) {
            const url = `${srv.url}${route}?fx=${tier}&theme=${theme}&debug=fx&t=0`;
            await page.goto(url, { waitUntil: "networkidle" });
            if (route === "/" && (tier === "1" || tier === "2")) {
              await page
                .waitForSelector("[data-boot-overlay]", {
                  state: "detached",
                  timeout: 3500,
                })
                .catch(() => {});
            }
            if (tier === "2") {
              const hasFxCanvas = await page
                .evaluate(() =>
                  Boolean(document.querySelector("[data-fx-canvas]")),
                )
                .catch(() => false);
              if (hasFxCanvas) {
                await page
                  .waitForFunction(
                    () =>
                      document.documentElement.hasAttribute("data-fx-ready"),
                    {
                      timeout: 2500,
                    },
                  )
                  .catch(() => {});
              }
            }
            await page.waitForTimeout(150);

            const fileName = `${slug}__${vp.name}__${theme}__fx${tier}.png`;
            const outPath = path.join(opts.outDir, fileName);
            await page.screenshot({ path: outPath, fullPage: true });

            if (opts.updateBaseline) {
              fs.copyFileSync(outPath, path.join(opts.baselineDir, fileName));
            }

            let diffResult = null;
            if (opts.diff) {
              const basePath = path.join(opts.baselineDir, fileName);
              if (!fs.existsSync(basePath)) {
                diffFailures.push(`Missing baseline: ${fileName}`);
                diffResult = { missingBaseline: true };
              } else {
                const diffOut = path.join(opts.outDir, "diffs", fileName);
                diffResult = await diffPngWithSharp(basePath, outPath, diffOut);
                if (
                  diffResult.dimensionMismatch ||
                  diffResult.diffPct > opts.thresholdPct
                ) {
                  diffFailures.push(
                    `${fileName}: diff ${diffResult.diffPct}% > ${opts.thresholdPct}%`,
                  );
                }
              }
            }

            reportEntries.push({
              fileName,
              route,
              viewport: vp.name,
              theme,
              tier,
              diff: diffResult,
            });
          }
        }
      }

      await context.close();
    }
  } finally {
    await browser.close();
    await srv.close();
  }

  const summaryPath = path.join(opts.outDir, "visual-report.json");
  fs.writeFileSync(
    summaryPath,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        dir: opts.dir,
        thresholdPct: opts.thresholdPct,
        captures: reportEntries.length,
        failures: diffFailures,
        entries: reportEntries,
      },
      null,
      2,
    ),
  );

  if (diffFailures.length > 0) {
    for (const f of diffFailures) {
      console.error(`[FAIL] ${f}`);
    }
    console.error(
      `\ntest-visual FAILED (${diffFailures.length} regression(s)). Report: ${summaryPath}`,
    );
    process.exit(1);
  }

  console.log(
    `test-visual PASS: ${reportEntries.length} screenshots captured (${opts.diff ? `all <= ${opts.thresholdPct}% diff` : "diff disabled"}). Report: ${summaryPath}`,
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
