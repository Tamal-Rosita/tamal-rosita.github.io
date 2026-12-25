#!/usr/bin/env node
/**
 * Lightweight gzip-capable static file server for built Jekyll output (_site).
 * Zero external dependencies (Node stdlib only).
 *
 * Usage:
 *   node tools/serve-site.mjs [--dir _site] [--port 4173] [--host 127.0.0.1] [--no-gzip]
 */

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".htm": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".zip": "application/zip",
};

const COMPRESSIBLE_EXTS = new Set([
  ".html",
  ".htm",
  ".css",
  ".js",
  ".mjs",
  ".json",
  ".webmanifest",
  ".xml",
  ".txt",
  ".svg",
]);

export function parseArgs(argv) {
  const opts = {
    dir: path.join(ROOT, "_site"),
    port: 4173,
    host: "127.0.0.1",
    gzip: true,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--dir" && argv[i + 1]) {
      const raw = argv[++i];
      opts.dir = path.isAbsolute(raw) ? raw : path.resolve(process.cwd(), raw);
    } else if (arg.startsWith("--dir=")) {
      const raw = arg.slice("--dir=".length);
      opts.dir = path.isAbsolute(raw) ? raw : path.resolve(process.cwd(), raw);
    } else if (arg === "--port" && argv[i + 1]) {
      opts.port = Number(argv[++i]);
    } else if (arg.startsWith("--port=")) {
      opts.port = Number(arg.slice("--port=".length));
    } else if (arg === "--host" && argv[i + 1]) {
      opts.host = argv[++i];
    } else if (arg.startsWith("--host=")) {
      opts.host = arg.slice("--host=".length);
    } else if (arg === "--no-gzip") {
      opts.gzip = false;
    } else if (arg === "--help" || arg === "-h") {
      opts.help = true;
    }
  }
  return opts;
}

function resolveFilePath(siteRoot, reqPathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(reqPathname);
  } catch {
    return null;
  }

  const cleanRel = decoded.replace(/^\/+/, "");
  const candidate = path.resolve(siteRoot, cleanRel);
  const rootWithSep = siteRoot.endsWith(path.sep)
    ? siteRoot
    : `${siteRoot}${path.sep}`;
  if (candidate !== siteRoot && !candidate.startsWith(rootWithSep)) {
    return null; // Path traversal guard
  }

  const candidates = [];
  if (decoded.endsWith("/")) {
    candidates.push(path.join(candidate, "index.html"));
  } else {
    candidates.push(candidate);
    if (!path.extname(candidate)) {
      candidates.push(`${candidate}.html`);
    }
    candidates.push(path.join(candidate, "index.html"));
  }

  for (const file of candidates) {
    if (fs.existsSync(file) && fs.statSync(file).isFile()) {
      return file;
    }
  }
  return null;
}

export async function startServer({
  dir = path.join(ROOT, "_site"),
  port = 4173,
  host = "127.0.0.1",
  gzip = true,
} = {}) {
  const siteRoot = path.resolve(dir);
  if (!fs.existsSync(siteRoot) || !fs.statSync(siteRoot).isDirectory()) {
    throw new Error(`Site directory not found: ${siteRoot}`);
  }

  const server = http.createServer((req, res) => {
    const method = (req.method || "GET").toUpperCase();
    if (method !== "GET" && method !== "HEAD") {
      res.writeHead(405, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Method Not Allowed");
      return;
    }

    const reqUrl = new URL(req.url || "/", `http://${host}`);
    const resolved = resolveFilePath(siteRoot, reqUrl.pathname);

    if (!resolved) {
      const notFoundPage = path.join(siteRoot, "404.html");
      if (fs.existsSync(notFoundPage) && fs.statSync(notFoundPage).isFile()) {
        const body = fs.readFileSync(notFoundPage);
        res.writeHead(404, {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-cache",
        });
        res.end(method === "HEAD" ? undefined : body);
        return;
      }
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("404 Not Found");
      return;
    }

    const ext = path.extname(resolved).toLowerCase();
    const contentType = MIME_TYPES[ext] || "application/octet-stream";
    const stat = fs.statSync(resolved);

    // HTTP Range support for video/binary scrubbing
    const rangeHeader = req.headers.range;
    if (rangeHeader && /^bytes=\d*-\d*$/i.test(rangeHeader)) {
      const [startStr, endStr] = rangeHeader.replace(/^bytes=/i, "").split("-");
      const start = startStr ? Number(startStr) : 0;
      const end = endStr
        ? Math.min(Number(endStr), stat.size - 1)
        : stat.size - 1;
      if (start >= stat.size || start > end) {
        res.writeHead(416, { "Content-Range": `bytes */${stat.size}` });
        res.end();
        return;
      }
      res.writeHead(206, {
        "Content-Type": contentType,
        "Content-Range": `bytes ${start}-${end}/${stat.size}`,
        "Accept-Ranges": "bytes",
        "Content-Length": String(end - start + 1),
      });
      if (method === "HEAD") {
        res.end();
        return;
      }
      fs.createReadStream(resolved, { start, end }).pipe(res);
      return;
    }

    const acceptEncoding = String(req.headers["accept-encoding"] || "");
    const shouldGzip =
      gzip && COMPRESSIBLE_EXTS.has(ext) && /\bgzip\b/i.test(acceptEncoding);

    const headers = {
      "Content-Type": contentType,
      "Accept-Ranges": "bytes",
      "Cache-Control": "no-cache",
    };

    if (shouldGzip) {
      headers["Content-Encoding"] = "gzip";
      headers["Vary"] = "Accept-Encoding";
      const compressed = zlib.gzipSync(fs.readFileSync(resolved));
      headers["Content-Length"] = String(compressed.length);
      res.writeHead(200, headers);
      res.end(method === "HEAD" ? undefined : compressed);
      return;
    }

    headers["Content-Length"] = String(stat.size);
    res.writeHead(200, headers);
    if (method === "HEAD") {
      res.end();
      return;
    }
    fs.createReadStream(resolved).pipe(res);
  });

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, resolve);
  });

  const addr = server.address();
  const actualPort = typeof addr === "object" && addr ? addr.port : port;
  const url = `http://${host}:${actualPort}`;

  return {
    server,
    url,
    port: actualPort,
    dir: siteRoot,
    close: () =>
      new Promise((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(
      "Usage: node tools/serve-site.mjs [--dir _site] [--port 4173] [--host 127.0.0.1] [--no-gzip]",
    );
    process.exit(0);
  }

  startServer(opts)
    .then((srv) => {
      console.log(
        `Serving ${srv.dir} at ${srv.url} (gzip: ${opts.gzip ? "on" : "off"})`,
      );
      const shutdown = () => {
        srv.close().then(() => process.exit(0));
      };
      process.on("SIGINT", shutdown);
      process.on("SIGTERM", shutdown);
    })
    .catch((err) => {
      console.error(`[FAIL] serve-site: ${err.message}`);
      process.exit(1);
    });
}
