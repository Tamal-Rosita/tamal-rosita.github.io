#!/usr/bin/env node
/**
 * Crawls built HTML files under <dir> (default _site) and verifies:
 *   - Internal <a href>, <link href>, <script src>, <img src/srcset>, <source src/srcset>, <video src/poster>
 *   - Internal #fragment anchor targets (both same-page and cross-page)
 *   - Missing /assets/ files
 *   - <link rel="canonical"> and <link rel="alternate" hreflang="..."> targets
 *     (stripping https://tamalrosita.com and http://tamalrosita.com)
 *   - External URL syntax (and live HTTP HEAD/GET check when --external is passed)
 *
 * Zero external dependencies (Node stdlib only).
 *
 * Usage:
 *   node tools/check-links.mjs [--dir _site] [--external] [--strict-external]
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");

const SITE_ORIGINS = ["https://tamalrosita.com", "http://tamalrosita.com"];
const IGNORED_SCHEMES = /^(mailto:|tel:|sms:|data:|javascript:|blob:|about:)/i;

function parseArgs(argv) {
  const opts = {
    dir: path.join(ROOT, "_site"),
    external: false,
    strictExternal: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--dir" && argv[i + 1]) {
      const raw = argv[++i];
      opts.dir = path.isAbsolute(raw) ? raw : path.resolve(process.cwd(), raw);
    } else if (arg.startsWith("--dir=")) {
      const raw = arg.slice("--dir=".length);
      opts.dir = path.isAbsolute(raw) ? raw : path.resolve(process.cwd(), raw);
    } else if (arg === "--external") {
      opts.external = true;
    } else if (arg === "--strict-external") {
      opts.strictExternal = true;
    }
  }
  return opts;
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

function decodeEntities(str) {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function stripComments(html) {
  return html.replace(/<!--[\s\S]*?-->/g, "");
}

function parseAttributes(attrText) {
  const attrs = {};
  const re =
    /([a-zA-Z_:][a-zA-Z0-9_.:-]*)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let match;
  while ((match = re.exec(attrText)) !== null) {
    const key = match[1].toLowerCase();
    const val = match[2] ?? match[3] ?? match[4] ?? "";
    attrs[key] = decodeEntities(val);
  }
  return attrs;
}

function extractElements(html) {
  const cleaned = stripComments(html);
  const elements = [];
  const ids = new Set();
  const tagRe = /<([a-zA-Z][a-zA-Z0-9-]*)\b([^>]*)>/g;
  let match;
  while ((match = tagRe.exec(cleaned)) !== null) {
    const tag = match[1].toLowerCase();
    const attrs = parseAttributes(match[2]);
    if (attrs.id) {
      ids.add(attrs.id);
    }
    if (tag === "a" && attrs.name) {
      ids.add(attrs.name);
    }
    elements.push({ tag, attrs });
  }
  return { elements, ids };
}

function stripSiteOrigin(rawUrl) {
  for (const origin of SITE_ORIGINS) {
    if (rawUrl.toLowerCase().startsWith(origin)) {
      const rest = rawUrl.slice(origin.length);
      return rest.startsWith("/") || rest === "" ? rest || "/" : `/${rest}`;
    }
  }
  return null;
}

function resolveOnDisk(siteRoot, currentHtmlFile, targetPath) {
  let cleanPath = targetPath.split("#")[0].split("?")[0];
  try {
    cleanPath = decodeURIComponent(cleanPath);
  } catch {
    return null;
  }

  if (cleanPath === "") {
    return currentHtmlFile;
  }
  if (cleanPath === "/") {
    const rootIndex = path.join(siteRoot, "index.html");
    return fs.existsSync(rootIndex) && fs.statSync(rootIndex).isFile()
      ? rootIndex
      : null;
  }

  let candidate;
  if (cleanPath.startsWith("/")) {
    candidate = path.resolve(siteRoot, cleanPath.slice(1));
  } else {
    candidate = path.resolve(path.dirname(currentHtmlFile), cleanPath);
  }

  const rootWithSep = siteRoot.endsWith(path.sep)
    ? siteRoot
    : `${siteRoot}${path.sep}`;
  if (candidate !== siteRoot && !candidate.startsWith(rootWithSep)) {
    return null;
  }

  const attempts = [];
  if (cleanPath.endsWith("/")) {
    attempts.push(path.join(candidate, "index.html"));
  } else {
    attempts.push(candidate);
    if (!path.extname(candidate)) {
      attempts.push(`${candidate}.html`);
      attempts.push(path.join(candidate, "index.html"));
    }
  }

  for (const attempt of attempts) {
    if (fs.existsSync(attempt) && fs.statSync(attempt).isFile()) {
      return attempt;
    }
  }
  return null;
}

function parseSrcset(srcsetVal) {
  return srcsetVal
    .split(",")
    .map((part) => part.trim().split(/\s+/)[0])
    .filter(Boolean);
}

async function checkExternalUrl(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    let res = await fetch(url, {
      method: "HEAD",
      redirect: "follow",
      signal: controller.signal,
    });
    if (res.status === 405 || res.status === 403 || res.status === 501) {
      res = await fetch(url, {
        method: "GET",
        redirect: "follow",
        signal: controller.signal,
      });
    }
    return { ok: res.status >= 200 && res.status < 400, status: res.status };
  } catch (err) {
    return { ok: false, error: err.message };
  } finally {
    clearTimeout(timer);
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const siteRoot = path.resolve(opts.dir);

  if (!fs.existsSync(siteRoot) || !fs.statSync(siteRoot).isDirectory()) {
    console.error(`[FAIL] Built site directory not found: ${siteRoot}`);
    process.exit(1);
  }

  const allFiles = walkFiles(siteRoot);
  const htmlFiles = allFiles.filter((f) => f.endsWith(".html"));

  if (htmlFiles.length === 0) {
    console.error(`[FAIL] No .html files found in ${siteRoot}`);
    process.exit(1);
  }

  const pageData = new Map(); // absPath -> { rel, elements, ids }
  for (const file of htmlFiles) {
    const html = fs.readFileSync(file, "utf8");
    const parsed = extractElements(html);
    pageData.set(file, {
      rel: path.relative(siteRoot, file).replace(/\\/g, "/"),
      ...parsed,
    });
  }

  const errors = [];
  const warnings = [];
  const externalUrls = new Set();
  let internalChecked = 0;

  function verifyRef(
    sourcePage,
    sourceLabel,
    rawValue,
    { isRequiredPage = false, allowExternal = true } = {},
  ) {
    if (!rawValue || rawValue.trim() === "") return;
    const trimmed = rawValue.trim();
    if (IGNORED_SCHEMES.test(trimmed)) return;

    // Strip tamalrosita.com origin if present
    let target = trimmed;
    const stripped = stripSiteOrigin(trimmed);
    if (stripped !== null) {
      target = stripped;
    } else if (/^https?:\/\//i.test(trimmed)) {
      if (!allowExternal) {
        // e.g. canonical/hreflang pointing to localhost from a dev build
        try {
          const parsed = new URL(trimmed);
          if (
            parsed.hostname === "localhost" ||
            parsed.hostname === "127.0.0.1"
          ) {
            warnings.push(
              `${sourcePage.rel} (${sourceLabel}): non-production origin "${trimmed}"`,
            );
            return;
          }
        } catch {
          errors.push(
            `${sourcePage.rel} (${sourceLabel}): invalid URL "${trimmed}"`,
          );
          return;
        }
      }
      try {
        const parsed = new URL(trimmed);
        if (
          parsed.hostname === "localhost" ||
          parsed.hostname === "127.0.0.1"
        ) {
          warnings.push(
            `${sourcePage.rel} (${sourceLabel}): localhost URL "${trimmed}"`,
          );
        } else {
          externalUrls.add(trimmed);
        }
      } catch {
        errors.push(
          `${sourcePage.rel} (${sourceLabel}): invalid external URL "${trimmed}"`,
        );
      }
      return;
    } else if (trimmed.startsWith("//")) {
      try {
        new URL(`https:${trimmed}`);
        externalUrls.add(`https:${trimmed}`);
      } catch {
        errors.push(
          `${sourcePage.rel} (${sourceLabel}): invalid protocol-relative URL "${trimmed}"`,
        );
      }
      return;
    }

    internalChecked += 1;

    // Fragment-only link (#id)
    if (target.startsWith("#")) {
      const frag = target.slice(1);
      if (frag && !sourcePage.ids.has(frag)) {
        errors.push(
          `${sourcePage.rel} (${sourceLabel}): broken same-page fragment "#${frag}"`,
        );
      }
      return;
    }

    const hashIdx = target.indexOf("#");
    const pathPart = hashIdx >= 0 ? target.slice(0, hashIdx) : target;
    const fragPart = hashIdx >= 0 ? target.slice(hashIdx + 1) : "";

    const sourceAbs = path.join(siteRoot, sourcePage.rel);
    const resolvedFile = resolveOnDisk(siteRoot, sourceAbs, pathPart);

    if (!resolvedFile) {
      errors.push(
        `${sourcePage.rel} (${sourceLabel}): broken internal target "${trimmed}"`,
      );
      return;
    }

    if (isRequiredPage && !resolvedFile.endsWith(".html")) {
      errors.push(
        `${sourcePage.rel} (${sourceLabel}): expected HTML target, got "${trimmed}"`,
      );
      return;
    }

    if (fragPart) {
      const targetInfo = pageData.get(resolvedFile);
      if (targetInfo && !targetInfo.ids.has(fragPart)) {
        errors.push(
          `${sourcePage.rel} (${sourceLabel}): broken fragment "#${fragPart}" on "${pathPart}" (${targetInfo.rel})`,
        );
      }
    }
  }

  for (const [, page] of pageData.entries()) {
    for (const { tag, attrs } of page.elements) {
      if (tag === "a" && attrs.href !== undefined) {
        verifyRef(page, "<a href>", attrs.href);
      } else if (tag === "link" && attrs.href !== undefined) {
        const rel = (attrs.rel || "").toLowerCase();
        const relTokens = new Set(rel.split(/\s+/).filter(Boolean));
        if (relTokens.has("canonical")) {
          verifyRef(page, '<link rel="canonical">', attrs.href, {
            isRequiredPage: true,
            allowExternal: false,
          });
        } else if (relTokens.has("alternate") && attrs.hreflang) {
          if (
            !/^(en|es|x-default|[a-z]{2}(-[A-Z]{2})?)$/i.test(attrs.hreflang)
          ) {
            errors.push(`${page.rel}: invalid hreflang "${attrs.hreflang}"`);
          }
          verifyRef(
            page,
            `<link rel="alternate" hreflang="${attrs.hreflang}">`,
            attrs.href,
            {
              isRequiredPage: true,
              allowExternal: false,
            },
          );
        } else if (
          relTokens.has("preconnect") ||
          relTokens.has("dns-prefetch")
        ) {
          verifyRef(page, `<link rel="${rel}">`, attrs.href);
        } else {
          verifyRef(page, `<link rel="${rel || "link"}">`, attrs.href);
        }
      } else if (tag === "script" && attrs.src !== undefined) {
        verifyRef(page, "<script src>", attrs.src);
      } else if (tag === "img") {
        if (attrs.src !== undefined) verifyRef(page, "<img src>", attrs.src);
        if (attrs.srcset) {
          for (const candidate of parseSrcset(attrs.srcset)) {
            verifyRef(page, "<img srcset>", candidate);
          }
        }
      } else if (tag === "source") {
        if (attrs.src !== undefined) verifyRef(page, "<source src>", attrs.src);
        if (attrs["data-src"] !== undefined)
          verifyRef(page, "<source data-src>", attrs["data-src"]);
        if (attrs.srcset) {
          for (const candidate of parseSrcset(attrs.srcset)) {
            verifyRef(page, "<source srcset>", candidate);
          }
        }
      } else if (tag === "video") {
        if (attrs.src !== undefined) verifyRef(page, "<video src>", attrs.src);
        if (attrs.poster !== undefined)
          verifyRef(page, "<video poster>", attrs.poster);
      }
    }
  }

  if (opts.external && externalUrls.size > 0) {
    console.log(`Checking ${externalUrls.size} unique external URL(s)...`);
    for (const url of Array.from(externalUrls).sort()) {
      const result = await checkExternalUrl(url);
      if (!result.ok) {
        const msg = `External URL failed (${result.status || result.error}): ${url}`;
        if (opts.strictExternal) {
          errors.push(msg);
        } else {
          warnings.push(msg);
        }
      }
    }
  }

  for (const w of warnings) {
    console.warn(`[WARN] ${w}`);
  }

  if (errors.length > 0) {
    for (const e of errors) {
      console.error(`[FAIL] ${e}`);
    }
    console.error(`\ncheck-links failed with ${errors.length} error(s).`);
    process.exit(1);
  }

  console.log(
    `check-links PASS: ${htmlFiles.length} HTML files, ${internalChecked} internal refs, ${externalUrls.size} external URLs validated in ${siteRoot}.`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
