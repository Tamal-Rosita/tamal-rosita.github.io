#!/usr/bin/env node
/**
 * Programmatic Lighthouse performance & accessibility budget runner (04 §9 + 08 §4).
 * Serves <dir> via gzip-capable tools/serve-site.mjs and runs Lighthouse over core routes.
 *
 * Usage:
 *   node tools/test-lh.mjs [--dir _site] [--runs 3] [--form-factor mobile|desktop|both] [--out-dir tools/reports]
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { startServer } from "./serve-site.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");

const ROUTES = ["/", "/projects/", "/projects/naia/", "/console/", "/about"];
const BUDGETS = {
  accessibilityMin: 95,
  performanceMin: 90,
  lcpMsMax: 2000,
  clsMax: 0.05,
  firstLoadBytesMax: 250 * 1024, // 256,000 B (Tier 0/1)
  thirdPartyRequestsMax: 0,
};

function parseArgs(argv) {
  const opts = {
    dir: path.join(ROOT, "_site"),
    runs: 3,
    formFactor: "both",
    outDir: path.join(__dirname, "reports"),
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--dir" && argv[i + 1]) {
      const raw = argv[++i];
      opts.dir = path.isAbsolute(raw) ? raw : path.resolve(process.cwd(), raw);
    } else if (arg.startsWith("--dir=")) {
      const raw = arg.slice("--dir=".length);
      opts.dir = path.isAbsolute(raw) ? raw : path.resolve(process.cwd(), raw);
    } else if (arg === "--runs" && argv[i + 1]) {
      opts.runs = Math.max(1, Number(argv[++i]) || 3);
    } else if (arg.startsWith("--runs=")) {
      opts.runs = Math.max(1, Number(arg.slice("--runs=".length)) || 3);
    } else if (arg === "--form-factor" && argv[i + 1]) {
      opts.formFactor = argv[++i];
    } else if (arg.startsWith("--form-factor=")) {
      opts.formFactor = arg.slice("--form-factor=".length);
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

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}

async function loadDeps() {
  const missing = [];
  let lighthouse = null;
  let playwright = null;
  let chromeLauncher = null;

  try {
    const lhMod = await import("lighthouse");
    lighthouse = lhMod.default || lhMod;
  } catch {
    missing.push("lighthouse");
  }

  try {
    chromeLauncher = await import("chrome-launcher");
  } catch {
    chromeLauncher = null;
  }

  try {
    playwright = await import("playwright");
  } catch {
    if (!chromeLauncher) {
      missing.push("playwright (or chrome-launcher)");
    }
  }

  if (missing.length > 0) {
    console.error(`[MISSING DEP] test-lh requires: ${missing.join(", ")}`);
    console.error(
      "Install in tools/ (offline-safe if cached in ~/.npm/_cacache):",
    );
    console.error(
      "  npm --prefix tools install --no-save --prefer-offline lighthouse playwright",
    );
    console.error("Or run when online:");
    console.error(
      "  npm --prefix tools install --no-save lighthouse playwright",
    );
    process.exit(1);
  }

  return { lighthouse, chromeLauncher, playwright };
}

function slugForRoute(route) {
  if (route === "/") return "home";
  return route.replace(/^\/+|\/+$/g, "").replace(/[^a-z0-9]+/gi, "-");
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!fs.existsSync(opts.dir)) {
    console.error(`[FAIL] Site directory not found: ${opts.dir}`);
    process.exit(1);
  }

  const { lighthouse, chromeLauncher, playwright } = await loadDeps();

  const activeRoutes = ROUTES.filter((r) => {
    if (routeExistsOnDisk(opts.dir, r)) return true;
    console.log(`[SKIP] Optional route not yet built: ${r}`);
    return false;
  });

  if (activeRoutes.length === 0) {
    console.error("[FAIL] No target routes found to audit.");
    process.exit(1);
  }

  const formFactors =
    opts.formFactor === "both" ? ["mobile", "desktop"] : [opts.formFactor];

  const srv = await startServer({ dir: opts.dir, port: 0, gzip: true });
  fs.mkdirSync(opts.outDir, { recursive: true });

  let chrome = null;
  let browser = null;
  let debugPort = null;

  try {
    const chromium = playwright?.chromium || playwright?.default?.chromium;
    const pwChromePath = chromium?.executablePath?.();
    const resolvedChromePath =
      pwChromePath && fs.existsSync(pwChromePath) ? pwChromePath : undefined;

    if (chromeLauncher) {
      try {
        chrome = await chromeLauncher.launch({
          chromeFlags: ["--headless=new", "--no-sandbox", "--disable-gpu"],
        });
        debugPort = chrome.port;
      } catch (err) {
        if (resolvedChromePath) {
          try {
            chrome = await chromeLauncher.launch({
              chromePath: resolvedChromePath,
              chromeFlags: ["--headless=new", "--no-sandbox", "--disable-gpu"],
            });
            debugPort = chrome.port;
          } catch {
            chrome = null;
          }
        } else if (!chromium) {
          throw err;
        }
      }
    }
    if (!debugPort && chromium) {
      debugPort = 9222 + Math.floor(Math.random() * 500);
      browser = await chromium.launch({
        headless: true,
        args: [`--remote-debugging-port=${debugPort}`, "--no-sandbox"],
      });
    }

    const summary = [];
    const failures = [];

    for (const ff of formFactors) {
      for (const route of activeRoutes) {
        const slug = slugForRoute(route);
        const url = `${srv.url}${route}?fx=1`;
        const runMetrics = [];
        let lastResult = null;

        for (let run = 0; run < opts.runs; run += 1) {
          const flags = {
            port: debugPort,
            output: ["json", "html"],
            logLevel: "error",
            formFactor: ff,
            screenEmulation:
              ff === "desktop"
                ? {
                    mobile: false,
                    width: 1350,
                    height: 940,
                    deviceScaleFactor: 1,
                    disabled: false,
                  }
                : {
                    mobile: true,
                    width: 412,
                    height: 823,
                    deviceScaleFactor: 1.75,
                    disabled: false,
                  },
            throttling:
              ff === "desktop"
                ? { rttMs: 40, throughputKbps: 10240, cpuSlowdownMultiplier: 1 }
                : {
                    rttMs: 150,
                    throughputKbps: 1638.4,
                    cpuSlowdownMultiplier: 4,
                  },
          };

          const runnerResult = await lighthouse(url, flags);
          lastResult = runnerResult;
          const lhr = runnerResult.lhr;
          const reqItems = lhr.audits["network-requests"]?.details?.items || [];
          const thirdParty = reqItems.filter(
            (item) =>
              item.url &&
              !item.url.startsWith(srv.url) &&
              !item.url.startsWith("data:"),
          );

          runMetrics.push({
            perf: Math.round((lhr.categories.performance?.score ?? 0) * 100),
            a11y: Math.round((lhr.categories.accessibility?.score ?? 0) * 100),
            lcpMs: Math.round(
              lhr.audits["largest-contentful-paint"]?.numericValue ?? 0,
            ),
            cls: Number(
              (
                lhr.audits["cumulative-layout-shift"]?.numericValue ?? 0
              ).toFixed(4),
            ),
            totalBytes: Math.round(
              lhr.audits["total-byte-weight"]?.numericValue ?? 0,
            ),
            thirdPartyCount: thirdParty.length,
          });
        }

        if (lastResult) {
          const [jsonReport, htmlReport] = lastResult.report;
          fs.writeFileSync(
            path.join(opts.outDir, `lh-${slug}-${ff}.json`),
            jsonReport,
          );
          fs.writeFileSync(
            path.join(opts.outDir, `lh-${slug}-${ff}.html`),
            htmlReport,
          );
        }

        const med = {
          route,
          formFactor: ff,
          runs: opts.runs,
          perf: median(runMetrics.map((m) => m.perf)),
          a11y: median(runMetrics.map((m) => m.a11y)),
          lcpMs: median(runMetrics.map((m) => m.lcpMs)),
          cls: median(runMetrics.map((m) => m.cls)),
          totalBytes: median(runMetrics.map((m) => m.totalBytes)),
          thirdPartyCount: median(runMetrics.map((m) => m.thirdPartyCount)),
        };
        summary.push(med);

        const routeFails = [];
        if (med.a11y < BUDGETS.accessibilityMin)
          routeFails.push(`a11y ${med.a11y} < ${BUDGETS.accessibilityMin}`);
        if (med.perf < BUDGETS.performanceMin)
          routeFails.push(`perf ${med.perf} < ${BUDGETS.performanceMin}`);
        if (med.lcpMs > BUDGETS.lcpMsMax)
          routeFails.push(`LCP ${med.lcpMs}ms > ${BUDGETS.lcpMsMax}ms`);
        if (med.cls > BUDGETS.clsMax)
          routeFails.push(`CLS ${med.cls} > ${BUDGETS.clsMax}`);
        if (med.totalBytes > BUDGETS.firstLoadBytesMax) {
          routeFails.push(
            `transfer ${med.totalBytes}B > ${BUDGETS.firstLoadBytesMax}B`,
          );
        }
        if (med.thirdPartyCount > BUDGETS.thirdPartyRequestsMax) {
          routeFails.push(`thirdParty ${med.thirdPartyCount} > 0`);
        }

        if (routeFails.length > 0) {
          failures.push(`${ff} ${route}: ${routeFails.join(", ")}`);
          console.error(`[FAIL] ${ff} ${route}: ${routeFails.join(", ")}`);
        } else {
          console.log(
            `[PASS] ${ff} ${route}: perf=${med.perf}, a11y=${med.a11y}, LCP=${med.lcpMs}ms, CLS=${med.cls}, bytes=${med.totalBytes}, 3p=${med.thirdPartyCount}`,
          );
        }
      }
    }

    fs.writeFileSync(
      path.join(opts.outDir, "lh-summary.json"),
      JSON.stringify(
        { generatedAt: new Date().toISOString(), budgets: BUDGETS, summary },
        null,
        2,
      ),
    );

    if (failures.length > 0) {
      console.error(
        `\ntest-lh FAILED (${failures.length} budget breach(es)). Reports in ${opts.outDir}`,
      );
      process.exit(1);
    }

    console.log(
      `\ntest-lh PASS: all ${summary.length} audits met 04 §9 budgets. Reports in ${opts.outDir}`,
    );
  } finally {
    if (chrome) await chrome.kill();
    if (browser) await browser.close();
    await srv.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
