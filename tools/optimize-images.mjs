#!/usr/bin/env node
/**
 * Reproducible image optimization & budget check pipeline.
 * Reads tools/assets.manifest.json.
 * Usage:
 *   node tools/optimize-images.mjs          # generate/refresh managed outputs
 *   node tools/optimize-images.mjs --check  # verify budgets, dimensions, and assets/ hygiene
 */

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const MANIFEST_PATH = path.join(__dirname, "assets.manifest.json");

let sharp = null;
try {
  sharp = (await import("sharp")).default;
} catch {
  sharp = null;
}

const IMAGE_EXTS = new Set([".png", ".webp", ".avif", ".jpg", ".jpeg", ".gif"]);
const RAW_MASTER_EXTS = new Set([".kra", ".psd", ".aseprite"]);
const VIDEO_EXTS = new Set([".mp4", ".webm"]);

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
  return results;
}

async function generateWithSharp(entry, out) {
  const srcAbs = path.join(ROOT, entry.source);
  const dstAbs = path.join(ROOT, out.path);
  fs.mkdirSync(path.dirname(dstAbs), { recursive: true });

  const isPixel = entry.kind === "pixel";
  const resizeOpts = {
    fit: out.fit || "inside",
    withoutEnlargement: true,
    kernel: isPixel ? sharp.kernel.nearest : sharp.kernel.lanczos3,
  };
  if (out.width) resizeOpts.width = out.width;
  if (out.height) resizeOpts.height = out.height;

  let pipeline = sharp(srcAbs).rotate().resize(resizeOpts);

  if (out.format === "webp") {
    pipeline = pipeline.webp(
      out.lossless
        ? { lossless: true, effort: 6 }
        : { quality: out.quality ?? 80, effort: 6 },
    );
  } else if (out.format === "avif") {
    pipeline = pipeline.avif(
      out.lossless
        ? { lossless: true, effort: 4 }
        : { quality: out.quality ?? 50, effort: 4 },
    );
  } else if (out.format === "png8") {
    if (out.palette) {
      // Quantise against external palette via magick after sharp resize
      const tmp = `${dstAbs}.tmp.png`;
      await pipeline.png({ compressionLevel: 9 }).toFile(tmp);
      const palAbs = path.join(ROOT, out.palette);
      execFileSync("magick", [
        tmp,
        "+dither",
        "-remap",
        palAbs,
        "-strip",
        `PNG8:${dstAbs}`,
      ]);
      fs.unlinkSync(tmp);
      return;
    }
    pipeline = pipeline.png({
      palette: true,
      quality: out.quality ?? 85,
      compressionLevel: 9,
      effort: 10,
    });
  } else if (out.format === "png") {
    pipeline = pipeline.png({ compressionLevel: 9 });
  } else {
    throw new Error(`Unsupported format: ${out.format}`);
  }

  await pipeline.toFile(dstAbs);
}

function generateWithMagickFallback(entry, out) {
  const srcAbs = path.join(ROOT, entry.source);
  const dstAbs = path.join(ROOT, out.path);
  fs.mkdirSync(path.dirname(dstAbs), { recursive: true });

  const isPixel = entry.kind === "pixel";
  const args = [srcAbs, "-auto-orient", "-strip"];
  if (out.width || out.height) {
    const geom = `${out.width || ""}x${out.height || ""}>`;
    if (isPixel) args.push("-filter", "Point");
    args.push("-resize", geom);
  }

  if (out.format === "webp") {
    if (out.lossless) args.push("-define", "webp:lossless=true");
    else args.push("-quality", String(out.quality ?? 80));
    args.push(dstAbs);
    execFileSync("magick", args);
  } else if (out.format === "avif") {
    const tmp = `${dstAbs}.tmp.png`;
    execFileSync("magick", [...args, tmp]);
    execFileSync("avifenc", ["-q", String(out.quality ?? 50), tmp, dstAbs]);
    fs.unlinkSync(tmp);
  } else if (out.format === "png8") {
    if (out.palette) {
      args.push("+dither", "-remap", path.join(ROOT, out.palette));
    }
    args.push(`PNG8:${dstAbs}`);
    execFileSync("magick", args);
  } else {
    args.push(dstAbs);
    execFileSync("magick", args);
  }
}

async function getDimensions(filePath) {
  if (sharp) {
    const meta = await sharp(filePath).metadata();
    return { width: meta.width, height: meta.height };
  }
  const out = execFileSync(
    "magick",
    ["identify", "-format", "%w %h", filePath],
    { encoding: "utf8" },
  ).trim();
  const [w, h] = out.split(/\s+/).map(Number);
  return { width: w, height: h };
}

async function runGenerate(manifest) {
  let count = 0;
  for (const entry of manifest.entries) {
    if (entry.checkOnly) continue;
    const srcAbs = path.join(ROOT, entry.source);
    if (!fs.existsSync(srcAbs)) {
      throw new Error(`Missing source for ${entry.id}: ${entry.source}`);
    }
    for (const out of entry.outputs) {
      if (sharp) {
        await generateWithSharp(entry, out);
      } else {
        generateWithMagickFallback(entry, out);
      }
      const size = fs.statSync(path.join(ROOT, out.path)).size;
      console.log(`Generated ${out.path} (${size} B)`);
      count++;
    }
  }
  console.log(
    `Done generating ${count} image outputs (${sharp ? "sharp" : "magick fallback"}).`,
  );
}

async function runCheck(manifest) {
  const failures = [];
  const imageCeiling = manifest.ceilingBytes ?? 256000;
  const videoCeiling = manifest.videoCeilingBytes ?? 614400;

  let checkedOutputs = 0;
  for (const entry of manifest.entries) {
    const srcAbs = path.join(ROOT, entry.source);
    if (!fs.existsSync(srcAbs)) {
      failures.push(`Missing source ${entry.source} (entry ${entry.id})`);
    }
    for (const out of entry.outputs) {
      checkedOutputs++;
      const dstAbs = path.join(ROOT, out.path);
      if (!fs.existsSync(dstAbs)) {
        failures.push(`Missing output: ${out.path}`);
        continue;
      }
      const size = fs.statSync(dstAbs).size;
      if (out.maxBytes && size > out.maxBytes) {
        failures.push(
          `Budget exceeded: ${out.path} is ${size} B > maxBytes ${out.maxBytes} B`,
        );
      }
      if (size > imageCeiling) {
        failures.push(
          `Ceiling exceeded: ${out.path} is ${size} B > ${imageCeiling} B`,
        );
      }
      if (out.width && out.height && out.fit !== "inside") {
        const dims = await getDimensions(dstAbs);
        if (dims.width !== out.width || dims.height !== out.height) {
          failures.push(
            `Dimension mismatch: ${out.path} is ${dims.width}x${dims.height}, expected ${out.width}x${out.height}`,
          );
        }
      }
    }
  }

  // Scan entire assets/ directory for hygiene
  const assetFiles = walkFiles(path.join(ROOT, "assets"));
  for (const absPath of assetFiles) {
    const rel = path.relative(ROOT, absPath);
    const ext = path.extname(absPath).toLowerCase();
    const size = fs.statSync(absPath).size;

    if (RAW_MASTER_EXTS.has(ext)) {
      failures.push(`Raw master file forbidden in assets/: ${rel}`);
    }
    if (ext === ".gif") {
      if (size > videoCeiling) {
        failures.push(
          `Animated GIF > 600 KB ceiling in assets/: ${rel} (${size} B)`,
        );
      }
    } else if (IMAGE_EXTS.has(ext) && size > imageCeiling) {
      failures.push(`Image > 250 KB ceiling in assets/: ${rel} (${size} B)`);
    }
    if (VIDEO_EXTS.has(ext) && size > videoCeiling) {
      failures.push(`Video > 600 KB ceiling in assets/: ${rel} (${size} B)`);
    }
  }

  if (failures.length > 0) {
    console.error("Asset check FAILED:");
    for (const f of failures) console.error(" -", f);
    process.exit(1);
  }

  console.log(
    `Asset check PASSED: ${checkedOutputs} manifest outputs verified, ${assetFiles.length} files in assets/ within ceilings.`,
  );
}

async function main() {
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"));
  const checkMode = process.argv.includes("--check");
  if (checkMode) {
    await runCheck(manifest);
  } else {
    await runGenerate(manifest);
    await runCheck(manifest);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
