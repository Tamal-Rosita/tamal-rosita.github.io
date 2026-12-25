#!/usr/bin/env node
/**
 * Parses docs/99-archive/v0.4-redesign/06-backlog.md §2 Master issue table and verifies
 * P0/P1/P2 totals, total issue count, status breakdown, and summary line parity.
 * Zero external dependencies (Node stdlib only).
 *
 * Usage:
 *   node tools/backlog-stats.mjs [--file docs/99-archive/v0.4-redesign/06-backlog.md]
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");

const VALID_PRIORITIES = new Set(["P0", "P1", "P2"]);
const VALID_STATUSES = new Set(["done", "wip", "review", "blocked", "todo"]);

function parseArgs(argv) {
  let filePath = path.join(ROOT, "docs/99-archive/v0.4-redesign/06-backlog.md");
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--file" && argv[i + 1]) {
      const raw = argv[++i];
      filePath = path.isAbsolute(raw) ? raw : path.resolve(process.cwd(), raw);
    } else if (arg.startsWith("--file=")) {
      const raw = arg.slice("--file=".length);
      filePath = path.isAbsolute(raw) ? raw : path.resolve(process.cwd(), raw);
    }
  }
  return { filePath };
}

function main() {
  const { filePath } = parseArgs(process.argv.slice(2));
  if (!fs.existsSync(filePath)) {
    console.error(`[FAIL] Missing backlog file: ${filePath}`);
    process.exit(1);
  }

  const content = fs.readFileSync(filePath, "utf8");
  const lines = content.split(/\r?\n/);

  // Extract §2 Master issue table section
  let inSection2 = false;
  const rows = [];
  const errors = [];
  const warnings = [];
  let summaryMatch = null;

  for (let idx = 0; idx < lines.length; idx += 1) {
    const line = lines[idx];
    if (/^##\s+2\.\s+Master issue table\b/i.test(line)) {
      inSection2 = true;
      continue;
    }
    if (inSection2 && /^##\s+3\./.test(line)) {
      inSection2 = false;
      continue;
    }
    if (!inSection2) continue;

    const countsRe =
      /^Counts:\s*P0\s*=\s*(\d+)\s*·\s*P1\s*=\s*(\d+)\s*·\s*P2\s*=\s*(\d+)\s*\(total\s+(\d+)/i;
    const cm = line.match(countsRe);
    if (cm) {
      summaryMatch = {
        P0: Number(cm[1]),
        P1: Number(cm[2]),
        P2: Number(cm[3]),
        total: Number(cm[4]),
        line: idx + 1,
      };
      continue;
    }

    if (!line.trim().startsWith("|")) continue;
    const cells = line
      .split("|")
      .slice(1, -1)
      .map((c) => c.trim());

    if (cells.length < 8) continue;
    const [id, title, priority, size, wave, dependsOn, lane, status] = cells;
    if (!/^TR-[A-Z0-9]+$/i.test(id)) continue;

    if (!VALID_PRIORITIES.has(priority)) {
      errors.push(`Line ${idx + 1} (${id}): invalid priority "${priority}"`);
    }
    if (!VALID_STATUSES.has(status)) {
      errors.push(`Line ${idx + 1} (${id}): invalid status "${status}"`);
    }

    rows.push({ id, title, priority, size, wave, dependsOn, lane, status });
  }

  if (rows.length === 0) {
    console.error("[FAIL] No issue rows parsed from §2 Master issue table.");
    process.exit(1);
  }

  const byPriority = { P0: 0, P1: 0, P2: 0 };
  const byStatus = { done: 0, wip: 0, review: 0, blocked: 0, todo: 0 };
  const seenIds = new Set();

  for (const row of rows) {
    if (seenIds.has(row.id)) {
      errors.push(`Duplicate issue ID in table: ${row.id}`);
    }
    seenIds.add(row.id);

    if (row.priority in byPriority) byPriority[row.priority] += 1;
    if (row.status in byStatus) byStatus[row.status] += 1;
  }

  const total = rows.length;

  // Verify expected counts & summary parity
  if (!summaryMatch) {
    warnings.push(
      'Could not locate "Counts: P0 = ... · P1 = ... · P2 = ... (total ...)" summary line in §2.',
    );
  } else {
    if (
      summaryMatch.P0 !== byPriority.P0 ||
      summaryMatch.P1 !== byPriority.P1 ||
      summaryMatch.P2 !== byPriority.P2 ||
      summaryMatch.total !== total
    ) {
      errors.push(
        `Summary line (L${summaryMatch.line}) diverges from parsed table: summary=(P0=${summaryMatch.P0}, P1=${summaryMatch.P1}, P2=${summaryMatch.P2}, total=${summaryMatch.total}) vs table=(P0=${byPriority.P0}, P1=${byPriority.P1}, P2=${byPriority.P2}, total=${total})`,
      );
    }
  }

  if (
    byPriority.P0 !== 44 ||
    byPriority.P1 !== 18 ||
    byPriority.P2 !== 6 ||
    total !== 68
  ) {
    warnings.push(
      `Counts differ from Wave 1/2 baseline (44/18/6/68): P0=${byPriority.P0}, P1=${byPriority.P1}, P2=${byPriority.P2}, total=${total}`,
    );
  }

  console.log(
    `Backlog priorities: P0=${byPriority.P0}, P1=${byPriority.P1}, P2=${byPriority.P2}, total=${total}`,
  );
  console.log(
    `Backlog statuses:   done=${byStatus.done}, wip=${byStatus.wip}, review=${byStatus.review}, blocked=${byStatus.blocked}, todo=${byStatus.todo}`,
  );

  for (const w of warnings) {
    console.warn(`[WARN] ${w}`);
  }

  if (errors.length > 0) {
    for (const e of errors) {
      console.error(`[FAIL] ${e}`);
    }
    process.exit(1);
  }

  console.log(
    `backlog-stats PASS: ${total} issues verified (${byStatus.done} done, ${byStatus.todo} todo).`,
  );
}

main();
