#!/usr/bin/env node
/**
 * Per-game & studio Open Graph card generator (TR-D6).
 *
 * Renders exact 1200x630 Night Arcade cards using Playwright Chromium against
 * the repo's self-hosted WOFF2 fonts (`Jersey 15`, `Atkinson Hyperlegible`,
 * `Press Start 2P`) so glyphs including `áéíóúñ¡¿` render identically with zero
 * system-font fallback, then compresses outputs via `sharp` (PNG-8 palette +
 * WebP) strictly under the 250 KB `check-assets.mjs` ceiling.
 *
 * Usage:
 *   node tools/make-og.mjs [--write-frontmatter]
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";
import sharp from "sharp";
import { chromium } from "playwright";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");
const PROJECTS_DIR = path.join(ROOT, "_projects");
const OUT_DIR = path.join(ROOT, "assets", "img", "og");
const MAX_BYTES = 250 * 1024;
const WRITE_FM = process.argv.includes("--write-frontmatter");

function b64File(relPath) {
  const abs = path.join(ROOT, relPath);
  if (!fs.existsSync(abs)) return "";
  return fs.readFileSync(abs).toString("base64");
}

function esc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildFontCss() {
  const jLatin = b64File("assets/fonts/jersey-15-latin.woff2");
  const jExt = b64File("assets/fonts/jersey-15-latin-ext.woff2");
  const aLatin = b64File("assets/fonts/atkinson-hyperlegible-400-latin.woff2");
  const aExt = b64File(
    "assets/fonts/atkinson-hyperlegible-400-latin-ext.woff2",
  );
  const pLatin = b64File("assets/fonts/press-start-2p-latin.woff2");
  return `
    @font-face { font-family: 'Jersey 15'; font-style: normal; font-weight: 400; src: url('data:font/woff2;base64,${jExt}') format('woff2'); unicode-range: U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF; }
    @font-face { font-family: 'Jersey 15'; font-style: normal; font-weight: 400; src: url('data:font/woff2;base64,${jLatin}') format('woff2'); }
    @font-face { font-family: 'Atkinson Hyperlegible'; font-style: normal; font-weight: 400; src: url('data:font/woff2;base64,${aExt}') format('woff2'); unicode-range: U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF; }
    @font-face { font-family: 'Atkinson Hyperlegible'; font-style: normal; font-weight: 400; src: url('data:font/woff2;base64,${aLatin}') format('woff2'); }
    @font-face { font-family: 'Press Start 2P'; font-style: normal; font-weight: 400; src: url('data:font/woff2;base64,${pLatin}') format('woff2'); }
  `;
}

function baseShell(fontCss, innerHtml) {
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<style>
  ${fontCss}
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 1200px; height: 630px; overflow: hidden;
    background: linear-gradient(180deg, #150E28 0%, #1C0D2F 58%, #2A1245 100%);
    color: #FEFEFC;
    font-family: 'Atkinson Hyperlegible', sans-serif;
    position: relative;
  }
  .grid {
    position: absolute; left: -120px; right: -120px; bottom: -20px; height: 240px;
    background-image:
      linear-gradient(to right, rgba(123,63,191,0.34) 2px, transparent 2px),
      linear-gradient(to bottom, rgba(123,63,191,0.34) 2px, transparent 2px);
    background-size: 64px 42px;
    transform: perspective(360px) rotateX(62deg);
    transform-origin: center top;
  }
  .horizon {
    position: absolute; left: 0; right: 0; bottom: 200px; height: 4px;
    background: linear-gradient(90deg, transparent, rgba(231,136,137,0.75), rgba(123,63,191,0.9), transparent);
  }
  .frame {
    position: absolute; inset: 24px;
    border: 4px solid #402563;
    box-shadow: inset 0 0 0 4px #27183A;
    padding: 40px 48px;
    display: flex; align-items: center; gap: 48px;
  }
  .brand-pill {
    position: absolute; top: 20px; right: 28px;
    display: flex; align-items: center; gap: 10px;
    font-family: 'Press Start 2P', monospace; font-size: 13px; color: #E2E6F3;
    background: #27183A; border: 2px solid #402563; padding: 8px 14px;
  }
  .brand-pill img { width: 32px; height: 18px; object-fit: contain; }
  .cover-box {
    width: 420px; height: 378px; flex: 0 0 420px;
    background: #27183A; border: 6px solid #7B3FBF;
    box-shadow: 8px 8px 0 #150E28;
    overflow: hidden; display: flex; align-items: center; justify-content: center;
  }
  .cover-box img { width: 100%; height: 100%; object-fit: cover; }
  .cover-box img.pixel { image-rendering: pixelated; }
  .copy { flex: 1; display: flex; flex-direction: column; gap: 20px; min-width: 0; }
  .title {
    font-family: 'Jersey 15', sans-serif; font-weight: 400;
    font-size: 76px; line-height: 0.96; color: #FEFEFC;
    text-shadow: 4px 4px 0 #150E28;
    display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
  }
  .desc {
    font-size: 26px; line-height: 1.35; color: #E2E6F3;
    display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden;
  }
  .pills { display: flex; flex-wrap: wrap; gap: 12px; }
  .pill {
    font-family: 'Press Start 2P', monospace; font-size: 13px;
    padding: 8px 12px; background: #27183A; border: 2px solid #402563; color: #AEB4E8;
  }
  .cta {
    align-self: flex-start;
    font-family: 'Press Start 2P', monospace; font-size: 15px;
    padding: 14px 22px; background: #E78889; color: #150E28;
    border: 3px solid #FEFEFC; box-shadow: 4px 4px 0 #150E28;
    margin-top: 4px;
  }
  .default-wrap {
    width: 100%; display: flex; flex-direction: column; align-items: center;
    justify-content: center; text-align: center; gap: 22px;
  }
  .default-mascot { width: 320px; height: auto; filter: drop-shadow(0 10px 0 rgba(21,14,40,0.9)); }
  .default-title {
    font-family: 'Press Start 2P', monospace; font-size: 46px; color: #FEFEFC;
    text-shadow: 5px 5px 0 #7B3FBF; letter-spacing: 0.04em;
  }
  .default-sub {
    font-family: 'Jersey 15', sans-serif; font-size: 44px; color: #E78889;
    text-shadow: 3px 3px 0 #150E28;
  }
</style>
</head>
<body>
  <div class="horizon"></div>
  <div class="grid"></div>
  <div class="frame">${innerHtml}</div>
</body>
</html>`;
}

function parseProject(filePath) {
  const raw = fs.readFileSync(filePath, "utf8");
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return null;
  const data = yaml.load(m[1]) || {};
  return { filePath, raw, fm: m[1], data };
}

function upsertOgImageFrontMatter(filePath, ogPath) {
  const raw = fs.readFileSync(filePath, "utf8");
  const m = raw.match(/^(---\r?\n)([\s\S]*?)(\r?\n---)/);
  if (!m) return false;
  let fm = m[2];
  if (/^og_image:/m.test(fm)) {
    const nextFm = fm.replace(/^og_image:.*$/m, `og_image: ${ogPath}`);
    if (nextFm === fm) return false;
    fm = nextFm;
  } else {
    fm = `${fm}\nog_image: ${ogPath}`;
  }
  fs.writeFileSync(
    filePath,
    `${m[1]}${fm}${m[3]}${raw.slice(m[0].length)}`,
    "utf8",
  );
  return true;
}

async function saveCard(page, baseName) {
  const rawPng = await page.screenshot({ type: "png" });
  const pngPath = path.join(OUT_DIR, `${baseName}.png`);
  const webpPath = path.join(OUT_DIR, `${baseName}.webp`);

  // Prefer standard 24-bit RGB PNG for maximum compatibility across Discord/Slack/Bluesky/iMessage;
  // fall back to palette quantization only if needed to stay under the 250 KB ceiling.
  await sharp(rawPng).png({ compressionLevel: 9 }).toFile(pngPath);
  if (fs.statSync(pngPath).size > MAX_BYTES) {
    await sharp(rawPng)
      .png({ palette: true, quality: 90, compressionLevel: 9 })
      .toFile(pngPath);
  }
  await sharp(rawPng).webp({ quality: 84 }).toFile(webpPath);

  const pngSize = fs.statSync(pngPath).size;
  const webpSize = fs.statSync(webpPath).size;
  if (pngSize > MAX_BYTES || webpSize > MAX_BYTES) {
    throw new Error(
      `OG card ${baseName} exceeds 250 KB (png=${pngSize}, webp=${webpSize})`,
    );
  }
  return { pngSize, webpSize };
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const fontCss = buildFontCss();
  const mascotUri = `data:image/png;base64,${b64File("assets/img/brand/mascot-tamal-512.png")}`;
  const mascotBadgeUri = `data:image/png;base64,${b64File("assets/img/brand/mascot-tamal-256.png")}`;

  const browser = await chromium.launch({
    headless: true,
    args: ["--no-sandbox"],
  });
  let count = 0;
  let fmUpdated = 0;

  try {
    const page = await browser.newPage({
      viewport: { width: 1200, height: 630 },
      deviceScaleFactor: 1,
    });

    // 1. Default studio cards (EN & ES)
    const defaultCards = [
      { baseName: "default", sub: "Experimental Games for Weird Souls." },
      { baseName: "default-es", sub: "Juegos Experimentales para Almas Raras." },
    ];
    for (const card of defaultCards) {
      const defaultHtml = baseShell(
        fontCss,
        `<div class="default-wrap">
          <img class="default-mascot" src="${mascotUri}" alt="" />
          <h1 class="default-title">TAMAL ROSITA</h1>
          <p class="default-sub">${esc(card.sub)}</p>
        </div>`,
      );
      await page.setContent(defaultHtml, { waitUntil: "load" });
      await page.evaluate(() => document.fonts.ready);
      const hasJersey = await page.evaluate(() =>
        document.fonts.check('48px "Jersey 15"'),
      );
      if (!hasJersey) {
        throw new Error(
          "Jersey 15 font failed to load in Chromium — aborting OG card generation.",
        );
      }
      await saveCard(page, card.baseName);
      count += 1;
    }

    // 2. Per-game EN/ES cards
    const files = fs
      .readdirSync(PROJECTS_DIR)
      .filter((f) => f.endsWith(".md"))
      .sort();
    for (const file of files) {
      const parsed = parseProject(path.join(PROJECTS_DIR, file));
      if (!parsed || parsed.data.hidden === true) continue;
      const d = parsed.data;
      const ref = String(d.ref || path.basename(file, ".md")).trim();
      const lang = String(d.lang || "en").slice(0, 2);
      const baseName = `${ref}-${lang}`;
      const coverRel = String(
        d.cover || "/assets/img/covers/placeholder-cover.webp",
      ).replace(/^\//, "");
      const coverAbs = path.join(ROOT, coverRel);
      const coverData = fs.existsSync(coverAbs)
        ? `data:image/${path.extname(coverAbs).slice(1).toLowerCase().replace("jpg", "jpeg")};base64,${fs.readFileSync(coverAbs).toString("base64")}`
        : mascotUri;
      const focus = esc(d.cover_focus || "50% 50%");
      const pixelClass = d.cover_pixel === true ? "pixel" : "";
      const platforms = Array.isArray(d.platform) ? d.platform.slice(0, 2) : [];
      const year = d.year && d.year !== "TBD-owner" ? String(d.year) : "";
      const pills = [
        ...platforms.map((p) => String(p).toUpperCase()),
        year,
      ].filter(Boolean);
      const ctaText =
        lang === "es" ? "▶ Jugar en itch.io" : "▶ Play on itch.io";

      const html = baseShell(
        fontCss,
        `<div class="brand-pill"><img src="${mascotBadgeUri}" alt="" /><span>TAMAL ROSITA</span></div>
         <div class="cover-box"><img class="${pixelClass}" src="${coverData}" style="object-position:${focus};" alt="" /></div>
         <div class="copy">
           <h1 class="title">${esc(d.title || ref)}</h1>
           <p class="desc">${esc(d.description || "")}</p>
           <div class="pills">${pills.map((p) => `<span class="pill">${esc(p)}</span>`).join("")}</div>
           <div class="cta">${esc(ctaText)}</div>
         </div>`,
      );
      await page.setContent(html, { waitUntil: "load" });
      await page.evaluate(() => document.fonts.ready);
      await saveCard(page, baseName);
      count += 1;

      if (WRITE_FM) {
        if (
          upsertOgImageFrontMatter(
            parsed.filePath,
            `/assets/img/og/${baseName}.png`,
          )
        ) {
          fmUpdated += 1;
        }
      }
    }
  } finally {
    await browser.close();
  }

  console.log(
    `make-og PASS: generated ${count} card pair(s) in assets/img/og/ (${fmUpdated} front-matter updates).`,
  );
}

main().catch((err) => {
  console.error("[FAIL] make-og:", err);
  process.exit(1);
});
