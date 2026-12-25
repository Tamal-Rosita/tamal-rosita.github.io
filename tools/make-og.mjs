#!/usr/bin/env node
/**
 * Hero-matched Studio & Per-Game Open Graph Card Generator (v0.4.0).
 *
 * Uses the Nano Banana ultra-dark near-black retro night backdrop
 * (`_source/og/bg-dark-hero.png`), the 100% unmodified original pixel title
 * logo (`assets/img/brand/logo-wordmark-stacked-light-{1x,3x}.png`) and
 * original painted tamal mascot (`assets/img/brand/mascot-tamal-*.png`), plus
 * the exact Hero section fonts (`Jersey 15`, `Atkinson Hyperlegible`), SVG
 * pixel icons, and rounded button styling (`#4e5bd4` Discord, `#E78889` itch.io).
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

function readSvgInline(relPath, fillColor = "currentColor") {
  const abs = path.join(ROOT, relPath);
  if (!fs.existsSync(abs)) return "";
  return fs
    .readFileSync(abs, "utf8")
    .replace(/fill="[^"]*"/g, `fill="${fillColor}"`);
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
  const a400Latin = b64File(
    "assets/fonts/atkinson-hyperlegible-400-latin.woff2",
  );
  const a400Ext = b64File(
    "assets/fonts/atkinson-hyperlegible-400-latin-ext.woff2",
  );
  const a700Latin = b64File(
    "assets/fonts/atkinson-hyperlegible-700-latin.woff2",
  );
  const a700Ext = b64File(
    "assets/fonts/atkinson-hyperlegible-700-latin-ext.woff2",
  );
  const range =
    "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF";

  return `
    @font-face { font-family: 'Jersey 15'; font-style: normal; font-weight: 400; src: url('data:font/woff2;base64,${jExt}') format('woff2'); unicode-range: ${range}; }
    @font-face { font-family: 'Jersey 15'; font-style: normal; font-weight: 400; src: url('data:font/woff2;base64,${jLatin}') format('woff2'); }
    @font-face { font-family: 'Atkinson Hyperlegible'; font-style: normal; font-weight: 400; src: url('data:font/woff2;base64,${a400Ext}') format('woff2'); unicode-range: ${range}; }
    @font-face { font-family: 'Atkinson Hyperlegible'; font-style: normal; font-weight: 400; src: url('data:font/woff2;base64,${a400Latin}') format('woff2'); }
    @font-face { font-family: 'Atkinson Hyperlegible'; font-style: normal; font-weight: 700; src: url('data:font/woff2;base64,${a700Ext}') format('woff2'); unicode-range: ${range}; }
    @font-face { font-family: 'Atkinson Hyperlegible'; font-style: normal; font-weight: 700; src: url('data:font/woff2;base64,${a700Latin}') format('woff2'); }
  `;
}

function baseShell({ fontCss, bgUri, innerHtml }) {
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<style>
  ${fontCss}
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 1200px;
    height: 630px;
    overflow: hidden;
    background-color: #06040a;
    color: #fefefc;
    font-family: 'Atkinson Hyperlegible', sans-serif;
    position: relative;
    -webkit-font-smoothing: antialiased;
  }
  .bg-art {
    position: absolute;
    inset: 0;
    width: 1200px;
    height: 630px;
    object-fit: cover;
    opacity: 0.88;
  }
  /* Subtle almost-black top/bottom/edge vignette matching Hero .tr-hero::before */
  .bg-vignette {
    position: absolute;
    inset: 0;
    background:
      radial-gradient(ellipse 72% 65% at 50% 48%, rgba(16, 9, 28, 0.08) 0%, rgba(5, 3, 9, 0.72) 100%),
      linear-gradient(180deg, rgba(5, 3, 9, 0.72) 0%, rgba(5, 3, 9, 0.14) 30%, rgba(5, 3, 9, 0.14) 64%, rgba(5, 3, 9, 0.84) 100%);
  }
  .stage {
    position: relative;
    z-index: 2;
    width: 100%;
    height: 100%;
  }

  /* ── Default Studio Hero Card (1:1 live Hero layout) ── */
  .hero-card {
    width: 100%;
    height: 100%;
    padding: 34px 56px 30px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: space-between;
    text-align: center;
  }
  .hero-header {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
  }
  /* Exact 100% unmodified stacked pixel wordmark at 1:1 integer pixels (294x147) */
  .hero-wordmark {
    width: 294px;
    height: 147px;
    display: block;
    image-rendering: pixelated;
  }
  .hero-tagline {
    font-family: 'Jersey 15', sans-serif;
    font-weight: 400;
    font-size: 32px;
    line-height: 1.12;
    color: #fefefc;
    letter-spacing: 0.01em;
    text-shadow: 0 2px 14px rgba(0, 0, 0, 0.92);
  }
  .hero-mascot-wrap {
    flex: 1 1 auto;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
  }
  /* Exact 100% unmodified painted tamal mascot */
  .hero-mascot {
    width: 296px;
    height: auto;
    display: block;
    filter: drop-shadow(0 16px 28px rgba(0, 0, 0, 0.78));
  }
  .hero-actions {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
  }
  .hero-cta-row {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 14px;
  }
  .hero-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 11px;
    height: 48px;
    padding: 0 24px;
    border-radius: 6px;
    font-family: 'Atkinson Hyperlegible', sans-serif;
    font-size: 18px;
    font-weight: 700;
    line-height: 1;
    letter-spacing: 0.01em;
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.5);
  }
  .hero-btn svg {
    width: 20px;
    height: 20px;
    display: block;
    flex-shrink: 0;
  }
  .hero-btn--discord {
    background: #4e5bd4;
    color: #fefefc;
    border: 1px solid rgba(255, 255, 255, 0.2);
  }
  .hero-btn--itch {
    background: #e78889;
    color: #150e28;
    border: 1px solid rgba(255, 255, 255, 0.32);
  }
  .hero-socials {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
  }
  .hero-social {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    height: 34px;
    padding: 0 14px;
    border-radius: 6px;
    font-family: 'Atkinson Hyperlegible', sans-serif;
    font-size: 14px;
    font-weight: 700;
    color: #e6e9f5;
    background: rgba(24, 15, 38, 0.78);
    border: 1px solid rgba(110, 84, 148, 0.38);
  }
  .hero-social svg {
    width: 15px;
    height: 15px;
    display: block;
    flex-shrink: 0;
  }

  /* ── Per-Game Hero-Harmonized Card ── */
  .game-card {
    width: 100%;
    height: 100%;
    padding: 46px 58px;
    display: flex;
    align-items: center;
    gap: 50px;
    position: relative;
  }
  .game-brand {
    position: absolute;
    top: 30px;
    right: 58px;
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .game-brand__mascot {
    width: 48px;
    height: auto;
    display: block;
    filter: drop-shadow(0 4px 10px rgba(0, 0, 0, 0.7));
  }
  /* Exact 100% unmodified original stacked wordmark at 1x integer (98x49) */
  .game-brand__logo {
    width: 98px;
    height: 49px;
    display: block;
    image-rendering: pixelated;
  }
  .game-cover-wrap {
    width: 430px;
    height: 387px;
    flex: 0 0 430px;
    border-radius: 12px;
    background: #0c0714;
    border: 1px solid rgba(255, 255, 255, 0.16);
    box-shadow:
      0 22px 52px rgba(0, 0, 0, 0.78),
      0 0 0 1px rgba(0, 0, 0, 0.6);
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .game-cover-wrap img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  .game-cover-wrap img.pixel {
    image-rendering: pixelated;
  }
  .game-copy {
    flex: 1 1 auto;
    min-width: 0;
    padding-top: 34px;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 16px;
  }
  .game-pills {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .game-pill {
    display: inline-flex;
    align-items: center;
    height: 30px;
    padding: 0 12px;
    border-radius: 6px;
    background: rgba(28, 17, 44, 0.82);
    border: 1px solid rgba(132, 102, 176, 0.36);
    font-family: 'Atkinson Hyperlegible', sans-serif;
    font-size: 13px;
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: #cfd4ec;
  }
  .game-title {
    font-family: 'Jersey 15', sans-serif;
    font-weight: 400;
    font-size: 70px;
    line-height: 0.96;
    color: #fefefc;
    text-shadow: 0 4px 18px rgba(0, 0, 0, 0.9);
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .game-desc {
    font-family: 'Atkinson Hyperlegible', sans-serif;
    font-size: 23px;
    line-height: 1.38;
    color: #d4d8ea;
    display: -webkit-box;
    -webkit-line-clamp: 3;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .game-cta-row {
    margin-top: 6px;
    display: flex;
    align-items: center;
    gap: 16px;
  }
  .game-cta {
    display: inline-flex;
    align-items: center;
    gap: 12px;
    height: 52px;
    padding: 0 26px;
    border-radius: 8px;
    background: #e78889;
    color: #150e28;
    border: 1px solid rgba(255, 255, 255, 0.34);
    box-shadow: 0 6px 22px rgba(231, 136, 137, 0.25), 0 4px 14px rgba(0, 0, 0, 0.55);
    font-family: 'Atkinson Hyperlegible', sans-serif;
    font-size: 20px;
    font-weight: 700;
  }
  .game-cta svg {
    width: 22px;
    height: 22px;
    display: block;
    flex-shrink: 0;
  }
  .game-url {
    font-family: 'Atkinson Hyperlegible', sans-serif;
    font-size: 16px;
    font-weight: 400;
    color: #9ba2c2;
  }
</style>
</head>
<body>
  <img class="bg-art" src="${bgUri}" alt="" />
  <div class="bg-vignette"></div>
  <div class="stage">${innerHtml}</div>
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

  // Standard 24-bit RGB PNG first for best social crawler fidelity; fall back to
  // high-quality palette PNG only when an illustrated cover pushes raw RGB > 250 KB.
  await sharp(rawPng).png({ compressionLevel: 9 }).toFile(pngPath);
  if (fs.statSync(pngPath).size > MAX_BYTES) {
    await sharp(rawPng)
      .png({ palette: true, quality: 95, effort: 10, compressionLevel: 9 })
      .toFile(pngPath);
  }

  const pngSize = fs.statSync(pngPath).size;
  if (pngSize > MAX_BYTES) {
    throw new Error(`OG card ${baseName}.png exceeds 250 KB (${pngSize} B)`);
  }
  return { pngSize };
}

const PLATFORM_LABELS = {
  en: {
    gameboy: "Game Boy",
    browser: "Browser",
    arduboy: "Arduboy",
    pc: "PC",
    console: "Tamal Station",
    mobile: "Mobile",
    vr: "VR / VRM",
  },
  es: {
    gameboy: "Game Boy",
    browser: "Navegador",
    arduboy: "Arduboy",
    pc: "PC",
    console: "Tamal Station",
    mobile: "Móvil",
    vr: "VR / VRM",
  },
};

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const fontCss = buildFontCss();
  const bgB64 = b64File("_source/og/bg-dark-hero.png");
  if (!bgB64) {
    throw new Error("Missing _source/og/bg-dark-hero.png backdrop.");
  }
  const bgUri = `data:image/png;base64,${bgB64}`;

  // 100% unmodified brand assets
  const wordmark3xUri = `data:image/png;base64,${b64File("assets/img/brand/logo-wordmark-stacked-light-3x.png")}`;
  const wordmark1xUri = `data:image/png;base64,${b64File("assets/img/brand/logo-wordmark-stacked-light-1x.png")}`;
  const mascotHeroUri = `data:image/png;base64,${b64File("assets/img/brand/mascot-tamal-1024.png")}`;
  const mascotBadgeUri = `data:image/png;base64,${b64File("assets/img/brand/mascot-tamal-256.png")}`;

  // Exact Hero SVG pixel icons
  const discordSvg = readSvgInline(
    "assets/img/ui/icons/discord.svg",
    "#FEFEFC",
  );
  const itchDarkSvg = readSvgInline(
    "assets/img/ui/icons/itchio.svg",
    "#150E28",
  );
  const blueskySvg = readSvgInline(
    "assets/img/ui/icons/bluesky.svg",
    "#E6E9F5",
  );
  const instagramSvg = readSvgInline(
    "assets/img/ui/icons/instagram.svg",
    "#E6E9F5",
  );
  const tiktokSvg = readSvgInline("assets/img/ui/icons/tiktok.svg", "#E6E9F5");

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

    // 1. Default studio Hero cards (EN & ES)
    const defaultCards = [
      {
        baseName: "default",
        tagline: "Experimental Games for Weird Souls.",
        discordCta: "Join Discord",
        itchCta: "Play on itch.io",
      },
      {
        baseName: "default-es",
        tagline: "Juegos Experimentales para Almas Raras.",
        discordCta: "Únete a Discord",
        itchCta: "Jugar en itch.io",
      },
    ];

    for (const card of defaultCards) {
      const html = baseShell({
        fontCss,
        bgUri,
        innerHtml: `
          <div class="hero-card">
            <header class="hero-header">
              <img class="hero-wordmark" src="${wordmark3xUri}" alt="" />
              <p class="hero-tagline">${esc(card.tagline)}</p>
            </header>
            <div class="hero-mascot-wrap">
              <img class="hero-mascot" src="${mascotHeroUri}" alt="" />
            </div>
            <div class="hero-actions">
              <div class="hero-cta-row">
                <div class="hero-btn hero-btn--discord">${discordSvg}<span>${esc(card.discordCta)}</span></div>
                <div class="hero-btn hero-btn--itch">${itchDarkSvg}<span>${esc(card.itchCta)}</span></div>
              </div>
              <div class="hero-socials">
                <div class="hero-social">${blueskySvg}<span>Bluesky</span></div>
                <div class="hero-social">${instagramSvg}<span>Instagram</span></div>
                <div class="hero-social">${tiktokSvg}<span>TikTok</span></div>
              </div>
            </div>
          </div>
        `,
      });
      await page.setContent(html, { waitUntil: "load" });
      await page.evaluate(() => document.fonts.ready);
      const hasJersey = await page.evaluate(() =>
        document.fonts.check('32px "Jersey 15"'),
      );
      if (!hasJersey) {
        throw new Error(
          "Jersey 15 font failed to load in Chromium — aborting OG card generation.",
        );
      }
      await saveCard(page, card.baseName);
      count += 1;
    }

    // 2. Per-game EN/ES Hero-harmonized cards
    const files = fs
      .readdirSync(PROJECTS_DIR)
      .filter((f) => f.endsWith(".md"))
      .sort();

    for (const file of files) {
      const parsed = parseProject(path.join(PROJECTS_DIR, file));
      if (!parsed || parsed.data.hidden === true) continue;
      const d = parsed.data;
      const ref = String(d.ref || path.basename(file, ".md")).trim();
      const lang = String(d.lang || "en").slice(0, 2) === "es" ? "es" : "en";
      const baseName = `${ref}-${lang}`;
      const coverRel = String(
        d.cover || "/assets/img/covers/placeholder-cover.webp",
      ).replace(/^\//, "");
      const coverAbs = path.join(ROOT, coverRel);
      const coverExt = path
        .extname(coverAbs)
        .slice(1)
        .toLowerCase()
        .replace("jpg", "jpeg");
      const coverData = fs.existsSync(coverAbs)
        ? `data:image/${coverExt};base64,${fs.readFileSync(coverAbs).toString("base64")}`
        : mascotHeroUri;
      const focus = esc(d.cover_focus || "50% 50%");
      const pixelClass = d.cover_pixel === true ? "pixel" : "";

      const platMap = PLATFORM_LABELS[lang];
      const platforms = Array.isArray(d.platform)
        ? d.platform
            .slice(0, 2)
            .map((p) => platMap[p] || String(p).toUpperCase())
        : [];
      const year = d.year && d.year !== "TBD-owner" ? String(d.year) : "";
      const jamName =
        d.jam && d.jam.name && d.jam.name !== "TBD-owner"
          ? String(d.jam.name)
          : "";
      const pills = [...platforms, year, jamName].filter(Boolean).slice(0, 4);

      const isTool = d.type === "tool";
      const ctaText =
        lang === "es"
          ? isTool
            ? "Abrir en itch.io"
            : "Jugar en itch.io"
          : isTool
            ? "Open on itch.io"
            : "Play on itch.io";
      const shortUrl = String(d.play_url || "https://tamalrosita.itch.io")
        .replace(/^https?:\/\//i, "")
        .replace(/\/$/, "");

      const html = baseShell({
        fontCss,
        bgUri,
        innerHtml: `
          <div class="game-card">
            <div class="game-brand">
              <img class="game-brand__mascot" src="${mascotBadgeUri}" alt="" />
              <img class="game-brand__logo" src="${wordmark1xUri}" alt="" />
            </div>
            <div class="game-cover-wrap">
              <img class="${pixelClass}" src="${coverData}" style="object-position:${focus};" alt="" />
            </div>
            <div class="game-copy">
              <div class="game-pills">${pills.map((p) => `<span class="game-pill">${esc(p)}</span>`).join("")}</div>
              <h1 class="game-title">${esc(d.title || ref)}</h1>
              <p class="game-desc">${esc(d.description || "")}</p>
              <div class="game-cta-row">
                <div class="game-cta">${itchDarkSvg}<span>${esc(ctaText)}</span></div>
                <span class="game-url">${esc(shortUrl)}</span>
              </div>
            </div>
          </div>
        `,
      });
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
    `make-og PASS: generated ${count} PNG card(s) in assets/img/og/ (${fmUpdated} front-matter updates).`,
  );
}

main().catch((err) => {
  console.error("[FAIL] make-og:", err);
  process.exit(1);
});
