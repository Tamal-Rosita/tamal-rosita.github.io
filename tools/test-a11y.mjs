#!/usr/bin/env node
/**
 * Automated WCAG 2.2 AA accessibility runner using Playwright + @axe-core/playwright.
 * Tests core EN & ES routes across night, dmg, and day themes (?theme=...).
 *
 * Usage:
 *   node tools/test-a11y.mjs [--dir _site] [--out tools/reports/a11y.json] [--strict-routes]
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { startServer } from "./serve-site.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");

const THEMES = ["night", "dmg", "day"];
const ROUTE_MATRIX = [
  { route: "/", required: true },
  { route: "/projects/", required: true },
  { route: "/projects/naia/", required: true },
  { route: "/projects/supermassive-whitehole/", required: false },
  { route: "/console/", required: false },
  { route: "/about", required: true },
  { route: "/news/", required: false },
  { route: "/404.html", required: false },
  { route: "/styleguide/", required: false },
  { route: "/es/", required: true },
  { route: "/es/projects/", required: true },
  { route: "/es/projects/naia/", required: true },
  { route: "/es/projects/supermassive-whitehole/", required: false },
  { route: "/es/console/", required: false },
  { route: "/es/about", required: true },
  { route: "/es/news/", required: false },
];

function parseArgs(argv) {
  const opts = {
    dir: path.join(ROOT, "_site"),
    out: path.join(__dirname, "reports", "a11y.json"),
    strictRoutes: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--dir" && argv[i + 1]) {
      const raw = argv[++i];
      opts.dir = path.isAbsolute(raw) ? raw : path.resolve(process.cwd(), raw);
    } else if (arg.startsWith("--dir=")) {
      const raw = arg.slice("--dir=".length);
      opts.dir = path.isAbsolute(raw) ? raw : path.resolve(process.cwd(), raw);
    } else if (arg === "--out" && argv[i + 1]) {
      const raw = argv[++i];
      opts.out = path.isAbsolute(raw) ? raw : path.resolve(process.cwd(), raw);
    } else if (arg.startsWith("--out=")) {
      const raw = arg.slice("--out=".length);
      opts.out = path.isAbsolute(raw) ? raw : path.resolve(process.cwd(), raw);
    } else if (arg === "--strict-routes") {
      opts.strictRoutes = true;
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

async function loadDeps() {
  const missing = [];
  let playwright = null;
  let AxeBuilder = null;

  try {
    playwright = await import("playwright");
  } catch {
    missing.push("playwright");
  }

  try {
    const axeMod = await import("@axe-core/playwright");
    AxeBuilder = axeMod.default || axeMod.AxeBuilder;
  } catch {
    missing.push("@axe-core/playwright");
  }

  if (missing.length > 0) {
    console.error(`[MISSING DEP] test-a11y requires: ${missing.join(", ")}`);
    console.error(
      "Install in tools/ (offline-safe if cached in ~/.npm/_cacache):",
    );
    console.error(
      "  npm --prefix tools install --no-save --prefer-offline playwright @axe-core/playwright",
    );
    console.error("Or run when online:");
    console.error(
      "  npm --prefix tools install --no-save playwright @axe-core/playwright",
    );
    process.exit(1);
  }

  return {
    chromium: playwright.chromium || playwright.default?.chromium,
    AxeBuilder,
  };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!fs.existsSync(opts.dir)) {
    console.error(`[FAIL] Site directory not found: ${opts.dir}`);
    process.exit(1);
  }

  const { chromium, AxeBuilder } = await loadDeps();

  const activeRoutes = [];
  for (const entry of ROUTE_MATRIX) {
    const exists = routeExistsOnDisk(opts.dir, entry.route);
    if (exists) {
      activeRoutes.push(entry.route);
    } else if (entry.required || opts.strictRoutes) {
      console.error(
        `[FAIL] Required route missing in ${opts.dir}: ${entry.route}`,
      );
      process.exit(1);
    } else {
      console.log(`[SKIP] Optional route not yet built: ${entry.route}`);
    }
  }

  const srv = await startServer({ dir: opts.dir, port: 0, gzip: true });
  const browser = await chromium.launch({ headless: true });

  const results = [];
  let blockingViolations = 0;

  try {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
    });
    const page = await context.newPage();

    for (const route of activeRoutes) {
      for (const theme of THEMES) {
        const sep = route.includes("?") ? "&" : "?";
        const targetUrl = `${srv.url}${route}${sep}theme=${theme}&fx=0`;
        await page.goto(targetUrl, { waitUntil: "networkidle" });

        const axeResults = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
          .analyze();

        const violations = axeResults.violations.map((v) => ({
          id: v.id,
          impact: v.impact,
          description: v.description,
          helpUrl: v.helpUrl,
          nodes: v.nodes.length,
        }));

        const seriousOrCritical = violations.filter(
          (v) => v.impact === "serious" || v.impact === "critical",
        );
        blockingViolations += seriousOrCritical.length;

        results.push({
          route,
          theme,
          url: targetUrl,
          violationCount: violations.length,
          seriousOrCriticalCount: seriousOrCritical.length,
          violations,
        });

        const tag = seriousOrCritical.length > 0 ? "FAIL" : "PASS";
        console.log(
          `[${tag}] ${route} (theme=${theme}): ${violations.length} violation(s), ${seriousOrCritical.length} serious/critical`,
        );
      }
    }
    await context.close();
  } finally {
    await browser.close();
    await srv.close();
  }

  fs.mkdirSync(path.dirname(opts.out), { recursive: true });
  fs.writeFileSync(
    opts.out,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        dir: opts.dir,
        checkedCombinations: results.length,
        blockingViolations,
        results,
      },
      null,
      2,
    ),
  );

  const mdPath = opts.out.replace(/\.json$/i, ".md");
  const mdLines = [
    "# Accessibility (axe-core WCAG 2.2 AA) Report",
    "",
    `- Generated: ${new Date().toISOString()}`,
    `- Site dir: \`${opts.dir}\``,
    `- Combinations checked: ${results.length}`,
    `- Serious/critical violations: ${blockingViolations}`,
    "",
    "| Route | Theme | Total Violations | Serious/Critical |",
    "|---|---|---:|---:|",
    ...results.map(
      (r) =>
        `| \`${r.route}\` | \`${r.theme}\` | ${r.violationCount} | ${r.seriousOrCriticalCount} |`,
    ),
  ];
  fs.writeFileSync(mdPath, `${mdLines.join("\n")}\n`);

  if (blockingViolations > 0) {
    console.error(
      `\ntest-a11y FAILED with ${blockingViolations} serious/critical violation(s). Report: ${opts.out}`,
    );
    process.exit(1);
  }

  console.log(
    `\ntest-a11y PASS: ${results.length} route/theme checks passed. Report: ${opts.out}`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
