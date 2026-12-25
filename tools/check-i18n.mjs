#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");

const REQUIRED_NAMESPACES = [
  "common",
  "nav",
  "home",
  "lib",
  "game",
  "about",
  "console",
  "options",
  "fx",
  "trophy",
  "toast",
  "news",
  "press",
  "error404",
];

const errors = [];
const warnings = [];

function isPlainObject(val) {
  return val !== null && typeof val === "object" && !Array.isArray(val);
}

function extractPlaceholders(str) {
  const tokens = new Set();
  const re = /\{([a-zA-Z0-9_]+)\}/g;
  let match;
  while ((match = re.exec(str)) !== null) {
    tokens.add(match[1]);
  }
  return Array.from(tokens).sort();
}

function compareNodes(enNode, esNode, keyPath) {
  const enIsObj = isPlainObject(enNode);
  const esIsObj = isPlainObject(esNode);
  const enIsArr = Array.isArray(enNode);
  const esIsArr = Array.isArray(esNode);

  if (enIsObj && esIsObj) {
    const enKeys = Object.keys(enNode);
    const esKeys = Object.keys(esNode);
    const allKeys = new Set([...enKeys, ...esKeys]);

    for (const k of allKeys) {
      const nextPath = keyPath ? `${keyPath}.${k}` : k;
      if (!(k in enNode)) {
        errors.push(`Missing in en.yml: ${nextPath}`);
        continue;
      }
      if (!(k in esNode)) {
        errors.push(`Missing in es.yml: ${nextPath}`);
        continue;
      }
      compareNodes(enNode[k], esNode[k], nextPath);
    }
    return;
  }

  if (enIsArr && esIsArr) {
    if (enNode.length === 0) {
      errors.push(`Empty array in en.yml: ${keyPath}`);
    }
    if (enNode.length !== esNode.length) {
      errors.push(
        `Array length mismatch at ${keyPath}: en=${enNode.length}, es=${esNode.length}`,
      );
      return;
    }
    for (let i = 0; i < enNode.length; i += 1) {
      compareNodes(enNode[i], esNode[i], `${keyPath}[${i}]`);
    }
    return;
  }

  if (enIsObj || esIsObj || enIsArr || esIsArr) {
    errors.push(
      `Type mismatch at ${keyPath}: en=${typeof enNode} (arr=${enIsArr}), es=${typeof esNode} (arr=${esIsArr})`,
    );
    return;
  }

  if (typeof enNode !== "string" || enNode.trim().length === 0) {
    errors.push(`Invalid or empty leaf string in en.yml: ${keyPath}`);
  }
  if (typeof esNode !== "string" || esNode.trim().length === 0) {
    errors.push(`Invalid or empty leaf string in es.yml: ${keyPath}`);
  }

  if (typeof enNode === "string" && typeof esNode === "string") {
    const enTokens = extractPlaceholders(enNode);
    const esTokens = extractPlaceholders(esNode);
    if (enTokens.join(",") !== esTokens.join(",")) {
      errors.push(
        `Placeholder token mismatch at ${keyPath}: en=[${enTokens.join(", ")}], es=[${esTokens.join(", ")}]`,
      );
    }
  }
}

function loadYamlFile(relPath) {
  const fullPath = path.join(ROOT, relPath);
  if (!fs.existsSync(fullPath)) {
    errors.push(`Missing required file: ${relPath}`);
    return null;
  }
  try {
    const raw = fs.readFileSync(fullPath, "utf8");
    const data = yaml.load(raw);
    if (!isPlainObject(data)) {
      errors.push(`Expected YAML mapping at root of ${relPath}`);
      return null;
    }
    return data;
  } catch (err) {
    errors.push(`YAML parse error in ${relPath}: ${err.message}`);
    return null;
  }
}

function parseFrontMatter(filePath) {
  const content = fs.readFileSync(filePath, "utf8");
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!match) {
    return null;
  }
  try {
    return yaml.load(match[1]) || {};
  } catch (err) {
    errors.push(
      `Front-matter parse error in ${path.relative(ROOT, filePath)}: ${err.message}`,
    );
    return null;
  }
}

function collectPageFiles() {
  const candidates = [];
  const rootEntries = fs.readdirSync(ROOT, { withFileTypes: true });
  for (const entry of rootEntries) {
    if (!entry.isFile()) continue;
    if (!/\.(html|md)$/i.test(entry.name)) continue;
    if (/^(README|LICENSE|CHANGELOG)\.md$/i.test(entry.name)) continue;
    candidates.push(path.join(ROOT, entry.name));
  }

  const esDir = path.join(ROOT, "es");
  if (fs.existsSync(esDir) && fs.statSync(esDir).isDirectory()) {
    const walkEs = (dir) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          walkEs(full);
        } else if (entry.isFile() && /\.(html|md)$/i.test(entry.name)) {
          candidates.push(full);
        }
      }
    };
    walkEs(esDir);
  }

  return candidates.sort();
}

function checkPages() {
  const pages = collectPageFiles();
  const refMap = new Map(); // ref -> Map(lang -> relPath)
  let checkedCount = 0;

  for (const filePath of pages) {
    const relPath = path.relative(ROOT, filePath).replace(/\\/g, "/");
    const fm = parseFrontMatter(filePath);
    if (!fm) continue;

    checkedCount += 1;
    const isEsPath = relPath.startsWith("es/");
    const lang = fm.lang || (isEsPath ? "es" : "en");

    if (lang !== "en" && lang !== "es") {
      errors.push(
        `Invalid lang "${lang}" in ${relPath} (expected "en" or "es")`,
      );
      continue;
    }
    if (isEsPath && lang !== "es") {
      errors.push(
        `Page under es/ must have lang: es (${relPath} has "${lang}")`,
      );
    }

    if (fm.ref === undefined || fm.ref === null || fm.ref === "") {
      // Non-translatable utility pages (e.g. 404.html, styleguide, feed) may omit ref
      if (!/^(404\.html|feed\.xml|styleguide\.)/i.test(relPath)) {
        warnings.push(`Page has no ref front matter: ${relPath}`);
      }
      continue;
    }

    if (typeof fm.ref !== "string" || fm.ref.trim().length === 0) {
      errors.push(`Invalid ref value in ${relPath}`);
      continue;
    }

    const ref = fm.ref.trim();
    if (!refMap.has(ref)) {
      refMap.set(ref, new Map());
    }
    const langs = refMap.get(ref);
    if (langs.has(lang)) {
      errors.push(
        `Duplicate page (ref="${ref}", lang="${lang}"): ${langs.get(lang)} and ${relPath}`,
      );
    } else {
      langs.set(lang, relPath);
    }
  }

  for (const [ref, langs] of refMap.entries()) {
    if (!langs.has("en")) {
      warnings.push(
        `Page ref="${ref}" has no EN counterpart (only: ${Array.from(langs.keys()).join(", ")})`,
      );
    }
    if (!langs.has("es")) {
      warnings.push(
        `Page ref="${ref}" has no ES counterpart (only: ${Array.from(langs.keys()).join(", ")})`,
      );
    }
  }

  return { checkedCount, refCount: refMap.size };
}

function main() {
  const en = loadYamlFile("_data/i18n/en.yml");
  const es = loadYamlFile("_data/i18n/es.yml");

  if (en && es) {
    for (const ns of REQUIRED_NAMESPACES) {
      if (!isPlainObject(en[ns])) {
        errors.push(
          `Missing or non-object required namespace in en.yml: ${ns}`,
        );
      }
      if (!isPlainObject(es[ns])) {
        errors.push(
          `Missing or non-object required namespace in es.yml: ${ns}`,
        );
      }
    }

    if (en.nav?.skip_to_content !== "Skip to content") {
      errors.push(
        `en.yml nav.skip_to_content must be "Skip to content" (got ${JSON.stringify(en.nav?.skip_to_content)})`,
      );
    }
    if (es.nav?.skip_to_content !== "Ir al contenido") {
      errors.push(
        `es.yml nav.skip_to_content must be "Ir al contenido" (got ${JSON.stringify(es.nav?.skip_to_content)})`,
      );
    }
    if (!en.console?.name || !es.console?.name) {
      errors.push("console.name must be defined in both en.yml and es.yml");
    }
    if (!en.toast?.untranslated || !es.toast?.untranslated) {
      errors.push(
        "toast.untranslated must be defined in both en.yml and es.yml",
      );
    }

    compareNodes(en, es, "");
  }

  const pageStats = checkPages();

  if (warnings.length > 0) {
    for (const w of warnings) {
      console.warn(`[WARN] ${w}`);
    }
  }

  if (errors.length > 0) {
    for (const e of errors) {
      console.error(`[FAIL] ${e}`);
    }
    console.error(`\ncheck-i18n failed with ${errors.length} error(s).`);
    process.exit(1);
  }

  console.log(
    `check-i18n PASS: ${REQUIRED_NAMESPACES.length} namespaces verified across en.yml & es.yml; ${pageStats.checkedCount} pages (${pageStats.refCount} ref pairs) checked.`,
  );
  process.exit(0);
}

main();
