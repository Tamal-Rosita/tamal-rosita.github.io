#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");
const PROJECTS_DIR = path.join(ROOT, "_projects");

const VALID_PLATFORMS = new Set([
  "gameboy",
  "browser",
  "arduboy",
  "pc",
  "mobile",
  "console",
  "vr",
]);
const VALID_CONSOLES = new Set([
  "gameboy",
  "arcade",
  "n64",
  "pc",
  "vr",
  "generic",
]);
const VALID_TYPES = new Set(["jam", "full", "tool"]);
const VALID_STATUSES = new Set([
  "released",
  "jam",
  "prototype",
  "early-access",
]);
const VALID_ACCENTS = new Set([
  "--tr-coral-400",
  "--tr-husk-400",
  "--tr-plate-300",
  "--tr-coin-400",
  "--tr-ok-400",
]);
const SHARED_PAIR_FIELDS = [
  "ref",
  "platform",
  "console",
  "type",
  "year",
  "status",
  "play_url",
  "source_url",
  "featured",
  "order",
  "itch_only",
  "hidden",
  "accent",
];

const errors = [];
const warnings = [];
const tbdTracker = [];

function parseFrontMatter(filePath) {
  const raw = fs.readFileSync(filePath, "utf8");
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!match) {
    return null;
  }
  return yaml.load(match[1]);
}

function isNonEmptyString(val) {
  return typeof val === "string" && val.trim().length > 0;
}

function isHttpsUrl(val) {
  return typeof val === "string" && /^https:\/\/\S+$/i.test(val);
}

function checkAssetExists(relUrl, fileLabel, fieldName) {
  if (typeof relUrl !== "string" || !relUrl.startsWith("/")) {
    errors.push(
      `${fileLabel}: "${fieldName}" must be a root-relative path starting with "/" (got ${JSON.stringify(relUrl)})`,
    );
    return;
  }
  const diskPath = path.join(ROOT, relUrl.slice(1));
  if (!fs.existsSync(diskPath) || !fs.statSync(diskPath).isFile()) {
    errors.push(
      `${fileLabel}: "${fieldName}" references missing file on disk: ${relUrl}`,
    );
  }
}

function recordIfTbd(
  val,
  fileLabel,
  fieldName,
  itchOnly,
  allowNonItchYearWarn = false,
) {
  if (val === "TBD-owner") {
    tbdTracker.push(`${fileLabel} -> ${fieldName}`);
    if (!itchOnly) {
      if (allowNonItchYearWarn) {
        warnings.push(
          `${fileLabel}: "${fieldName}" is "TBD-owner" on non-itch_only entry (pending owner D-11 confirmation)`,
        );
      } else {
        errors.push(
          `${fileLabel}: "${fieldName}" cannot be "TBD-owner" when itch_only is false`,
        );
      }
    }
    return true;
  }
  return false;
}

function validateGame(fileName, fm) {
  const fileLabel = `_projects/${fileName}`;
  const itchOnly = fm.itch_only === true;

  if (fm.layout !== "game") {
    errors.push(
      `${fileLabel}: "layout" must be "game" (got ${JSON.stringify(fm.layout)})`,
    );
  }

  if (!isNonEmptyString(fm.ref) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(fm.ref)) {
    errors.push(
      `${fileLabel}: "ref" must be a kebab-case slug string (got ${JSON.stringify(fm.ref)})`,
    );
  }

  if (fm.lang !== "en" && fm.lang !== "es") {
    errors.push(
      `${fileLabel}: "lang" must be explicitly "en" or "es" (got ${JSON.stringify(fm.lang)})`,
    );
  } else if (isNonEmptyString(fm.ref)) {
    const expectedFilename =
      fm.lang === "es" ? `es-${fm.ref}.md` : `${fm.ref}.md`;
    if (fileName !== expectedFilename) {
      errors.push(
        `${fileLabel}: filename should match "${expectedFilename}" for lang="${fm.lang}" and ref="${fm.ref}"`,
      );
    }
  }

  if (!isNonEmptyString(fm.title)) {
    errors.push(`${fileLabel}: "title" is required`);
  }

  if (!isNonEmptyString(fm.tagline)) {
    errors.push(`${fileLabel}: "tagline" is required`);
  } else {
    recordIfTbd(fm.tagline, fileLabel, "tagline", itchOnly);
  }

  if (!isNonEmptyString(fm.description)) {
    errors.push(`${fileLabel}: "description" is required`);
  } else {
    if (fm.description === "TBD-owner") {
      errors.push(`${fileLabel}: "description" must not be "TBD-owner"`);
    }
    if (fm.description.length > 140) {
      errors.push(
        `${fileLabel}: "description" exceeds 140 chars (${fm.description.length} chars)`,
      );
    }
  }

  if (!isNonEmptyString(fm.cover)) {
    errors.push(`${fileLabel}: "cover" is required`);
  } else {
    checkAssetExists(fm.cover, fileLabel, "cover");
  }

  if (fm.cover_focus !== undefined && typeof fm.cover_focus !== "string") {
    errors.push(`${fileLabel}: "cover_focus" must be a CSS string`);
  }
  if (fm.cover_pixel !== undefined && typeof fm.cover_pixel !== "boolean") {
    errors.push(`${fileLabel}: "cover_pixel" must be a boolean`);
  }

  if (fm.screenshots !== undefined) {
    if (!Array.isArray(fm.screenshots)) {
      errors.push(`${fileLabel}: "screenshots" must be an array`);
    } else {
      fm.screenshots.forEach((shot, idx) => {
        if (!shot || typeof shot !== "object") {
          errors.push(`${fileLabel}: screenshots[${idx}] must be an object`);
          return;
        }
        checkAssetExists(shot.src, fileLabel, `screenshots[${idx}].src`);
        if (!isNonEmptyString(shot.alt)) {
          errors.push(
            `${fileLabel}: screenshots[${idx}].alt must be a non-empty string`,
          );
        }
        if (shot.pixel !== undefined && typeof shot.pixel !== "boolean") {
          errors.push(
            `${fileLabel}: screenshots[${idx}].pixel must be a boolean`,
          );
        }
      });
    }
  }

  if (!Array.isArray(fm.platform) || fm.platform.length === 0) {
    errors.push(`${fileLabel}: "platform" must be a non-empty array`);
  } else {
    for (const p of fm.platform) {
      if (!VALID_PLATFORMS.has(p)) {
        errors.push(`${fileLabel}: invalid platform "${p}"`);
      }
    }
  }

  if (!isNonEmptyString(fm.engine)) {
    errors.push(`${fileLabel}: "engine" is required`);
  } else {
    recordIfTbd(fm.engine, fileLabel, "engine", itchOnly);
  }

  if (!VALID_CONSOLES.has(fm.console)) {
    errors.push(`${fileLabel}: invalid console "${fm.console}"`);
  }

  if (!VALID_TYPES.has(fm.type)) {
    errors.push(`${fileLabel}: invalid type "${fm.type}"`);
  }

  if (fm.year === undefined || fm.year === null) {
    errors.push(`${fileLabel}: "year" is required`);
  } else if (
    !recordIfTbd(
      fm.year,
      fileLabel,
      "year",
      itchOnly,
      fm.ref === "super-penguin-rescue-64",
    )
  ) {
    if (!Number.isInteger(fm.year) || fm.year < 2000 || fm.year > 2100) {
      errors.push(
        `${fileLabel}: "year" must be an integer YYYY or "TBD-owner" (got ${JSON.stringify(fm.year)})`,
      );
    }
  }

  if (fm.jam !== undefined && fm.jam !== null) {
    if (typeof fm.jam !== "object" || Array.isArray(fm.jam)) {
      errors.push(
        `${fileLabel}: "jam" must be null or an object { name, year, theme }`,
      );
    } else {
      if (!isNonEmptyString(fm.jam.name)) {
        errors.push(`${fileLabel}: "jam.name" must be a non-empty string`);
      }
      if (fm.jam.year === undefined || fm.jam.year === null) {
        errors.push(`${fileLabel}: "jam.year" is required when jam is set`);
      } else if (!recordIfTbd(fm.jam.year, fileLabel, "jam.year", itchOnly)) {
        if (!Number.isInteger(fm.jam.year)) {
          errors.push(
            `${fileLabel}: "jam.year" must be an integer or "TBD-owner"`,
          );
        }
      }
      if (fm.jam.theme !== undefined && fm.jam.theme !== null) {
        if (!isNonEmptyString(fm.jam.theme)) {
          errors.push(
            `${fileLabel}: "jam.theme" must be a non-empty string when provided`,
          );
        } else {
          recordIfTbd(fm.jam.theme, fileLabel, "jam.theme", itchOnly);
        }
      }
    }
  }

  if (!VALID_STATUSES.has(fm.status)) {
    errors.push(`${fileLabel}: invalid status "${fm.status}"`);
  }

  if (!isHttpsUrl(fm.play_url)) {
    errors.push(
      `${fileLabel}: "play_url" must be an https URL (got ${JSON.stringify(fm.play_url)})`,
    );
  }

  if (
    fm.source_url !== undefined &&
    fm.source_url !== null &&
    !isHttpsUrl(fm.source_url)
  ) {
    errors.push(`${fileLabel}: "source_url" must be null or an https URL`);
  }

  if (fm.featured !== undefined && typeof fm.featured !== "boolean") {
    errors.push(`${fileLabel}: "featured" must be a boolean`);
  }
  if (fm.order !== undefined && !Number.isInteger(fm.order)) {
    errors.push(`${fileLabel}: "order" must be an integer`);
  }

  if (!isNonEmptyString(fm.players)) {
    errors.push(`${fileLabel}: "players" is required`);
  } else {
    recordIfTbd(fm.players, fileLabel, "players", itchOnly);
  }

  if (!isNonEmptyString(fm.controls)) {
    errors.push(`${fileLabel}: "controls" is required`);
  } else {
    recordIfTbd(fm.controls, fileLabel, "controls", itchOnly);
  }

  if (!Array.isArray(fm.languages) || fm.languages.length === 0) {
    errors.push(`${fileLabel}: "languages" must be a non-empty array`);
  } else {
    fm.languages.forEach((l, idx) => {
      if (!isNonEmptyString(l)) {
        errors.push(
          `${fileLabel}: languages[${idx}] must be a non-empty string`,
        );
      } else {
        recordIfTbd(l, fileLabel, `languages[${idx}]`, itchOnly);
      }
    });
  }

  if (!isNonEmptyString(fm.playtime)) {
    errors.push(`${fileLabel}: "playtime" is required`);
  } else {
    recordIfTbd(fm.playtime, fileLabel, "playtime", itchOnly);
  }

  if (fm.accent !== undefined && !VALID_ACCENTS.has(fm.accent)) {
    errors.push(`${fileLabel}: invalid accent "${fm.accent}"`);
  }

  if (fm.credits !== undefined) {
    if (!Array.isArray(fm.credits)) {
      errors.push(`${fileLabel}: "credits" must be an array`);
    } else {
      fm.credits.forEach((c, idx) => {
        if (
          !c ||
          typeof c !== "object" ||
          !isNonEmptyString(c.role) ||
          !isNonEmptyString(c.name)
        ) {
          errors.push(
            `${fileLabel}: credits[${idx}] must have non-empty "role" and "name"`,
          );
        }
        if (c?.url !== undefined && c.url !== null && !isHttpsUrl(c.url)) {
          errors.push(`${fileLabel}: credits[${idx}].url must be an https URL`);
        }
      });
    }
  }

  if (
    fm.license !== undefined &&
    fm.license !== null &&
    typeof fm.license !== "string"
  ) {
    errors.push(`${fileLabel}: "license" must be null or a string`);
  }

  if (fm.itch_only !== undefined && typeof fm.itch_only !== "boolean") {
    errors.push(`${fileLabel}: "itch_only" must be a boolean`);
  }
  if (fm.hidden !== undefined && typeof fm.hidden !== "boolean") {
    errors.push(`${fileLabel}: "hidden" must be a boolean`);
  }
  if (fm.sitemap === false && !itchOnly && fm.hidden !== true) {
    errors.push(
      `${fileLabel}: "sitemap: false" is only permitted when itch_only: true or hidden: true`,
    );
  }

  if (fm.og_image !== undefined && fm.og_image !== null) {
    checkAssetExists(fm.og_image, fileLabel, "og_image");
  }

  if (isNonEmptyString(fm.ref) && (fm.lang === "en" || fm.lang === "es")) {
    const expectedPermalink =
      fm.lang === "es" ? `/es/projects/${fm.ref}/` : `/projects/${fm.ref}/`;
    if (fm.permalink !== expectedPermalink) {
      errors.push(
        `${fileLabel}: "permalink" must be "${expectedPermalink}" (got ${JSON.stringify(fm.permalink)})`,
      );
    }
  } else if (!isNonEmptyString(fm.permalink)) {
    errors.push(`${fileLabel}: "permalink" is required`);
  }
}

function stableJson(val) {
  return JSON.stringify(val ?? null);
}

function main() {
  if (!fs.existsSync(PROJECTS_DIR)) {
    console.error(`[FAIL] Missing _projects directory at ${PROJECTS_DIR}`);
    process.exit(1);
  }

  const files = fs
    .readdirSync(PROJECTS_DIR)
    .filter((f) => f.endsWith(".md"))
    .sort();

  if (files.length === 0) {
    console.error("[FAIL] No markdown files found in _projects/");
    process.exit(1);
  }

  const byRef = new Map();

  for (const file of files) {
    const fullPath = path.join(PROJECTS_DIR, file);
    let fm;
    try {
      fm = parseFrontMatter(fullPath);
    } catch (err) {
      errors.push(`_projects/${file}: YAML parse error: ${err.message}`);
      continue;
    }
    if (!fm || typeof fm !== "object") {
      errors.push(`_projects/${file}: missing or invalid YAML front matter`);
      continue;
    }

    validateGame(file, fm);

    if (isNonEmptyString(fm.ref) && (fm.lang === "en" || fm.lang === "es")) {
      if (!byRef.has(fm.ref)) {
        byRef.set(fm.ref, new Map());
      }
      const langMap = byRef.get(fm.ref);
      if (langMap.has(fm.lang)) {
        errors.push(
          `Duplicate (ref="${fm.ref}", lang="${fm.lang}") in _projects/${langMap.get(fm.lang).file} and _projects/${file}`,
        );
      } else {
        langMap.set(fm.lang, { file, fm });
      }
    }
  }

  for (const [ref, langMap] of byRef.entries()) {
    if (!langMap.has("en")) {
      errors.push(`ref="${ref}" is missing EN file (_projects/${ref}.md)`);
      continue;
    }
    if (!langMap.has("es")) {
      errors.push(`ref="${ref}" is missing ES file (_projects/es-${ref}.md)`);
      continue;
    }

    const enFm = langMap.get("en").fm;
    const esFm = langMap.get("es").fm;
    for (const field of SHARED_PAIR_FIELDS) {
      if (stableJson(enFm[field]) !== stableJson(esFm[field])) {
        errors.push(
          `Pair mismatch for ref="${ref}" on "${field}": en=${stableJson(enFm[field])} vs es=${stableJson(esFm[field])}`,
        );
      }
    }
  }

  if (tbdTracker.length > 0) {
    console.log(
      `Info: ${tbdTracker.length} "TBD-owner" field(s) remaining on catalog stubs/pending metadata.`,
    );
  }

  if (warnings.length > 0) {
    for (const w of warnings) {
      console.warn(`[WARN] ${w}`);
    }
  }

  if (errors.length > 0) {
    for (const e of errors) {
      console.error(`[FAIL] ${e}`);
    }
    console.error(`\nvalidate-games failed with ${errors.length} error(s).`);
    process.exit(1);
  }

  console.log(
    `validate-games PASS: ${files.length} files, ${byRef.size} EN/ES ref pairs validated.`,
  );
  process.exit(0);
}

main();
