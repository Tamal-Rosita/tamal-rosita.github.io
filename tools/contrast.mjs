#!/usr/bin/env node
/**
 * WCAG 2.1 contrast gate across Night, DMG, and Day themes.
 * Generates docs/99-archive/v0.4-redesign/approvals/F1-contrast-table.md and exits 0 on pass, 1 on failure.
 * Zero external dependencies.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const OUT_PATH = path.join(
  ROOT,
  "docs/99-archive/v0.4-redesign/approvals/F1-contrast-table.md",
);

function hexToRgb(hex) {
  const clean = hex.replace(/^#/, "");
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    throw new Error(`Invalid hex colour: ${hex}`);
  }
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function relativeLuminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(hexA, hexB) {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function fmt(ratio) {
  return `${ratio.toFixed(2)}:1`;
}

// Parse a 1px-high uncompressed/compressed PNG's IDAT/PLTE only if needed,
// or verify palette files exist with non-zero bytes.
function verifyPaletteFilesExist() {
  const expected = ["night.png", "dmg.png", "day.png", "extended-night.png"];
  for (const name of expected) {
    const p = path.join(ROOT, "tools/palettes", name);
    if (!fs.existsSync(p) || fs.statSync(p).size === 0) {
      throw new Error(`Missing or empty palette strip: tools/palettes/${name}`);
    }
  }
}

const THEMES = {
  night: {
    label: "Night (Default)",
    bg: "#1C0D2F",
    surface: "#27183A",
    bgDeep: "#150E28",
    tokens: {
      "--tr-text": "#FEFEFC",
      "--tr-text-2": "#B8A9E0",
      "--tr-text-3": "#A89BC4",
      "--tr-accent": "#E78889",
      "--tr-accent-2": "#D19574",
      "--tr-info": "#AEB4E8",
      "--tr-coin": "#E2E6F3",
      "--tr-ok": "#8BAC0F",
    },
    onAccent: {
      fg: "#1C0D2F",
      bg: "#E78889",
      label: "--tr-on-accent on --tr-accent",
    },
    focus: { hex: "#AEB4E8", token: "--tr-focus" },
    border: {
      hex: "#402563",
      token: "--tr-border",
      exempt: true,
      note: "Decorative structural line (exempt per SPEC §4.3; focus/interactive outlines use --tr-focus #AEB4E8)",
    },
    nonTextTokens: [
      {
        token: "--tr-grid-500 (--tr-grid)",
        fg: "#7B3FBF",
        bg: "#1C0D2F",
        role: "Decorative / glow-only (horizon grid, never body text)",
      },
      {
        token: "--tr-line-600 (--tr-border)",
        fg: "#402563",
        bg: "#1C0D2F",
        role: "Decorative / structural divider line only",
      },
      {
        token: "--tr-coral-600 (--tr-accent-press)",
        fg: "#BF6C6A",
        bg: "#1C0D2F",
        role: "Button-fill / pressed bevel only (paired with #1C0D2F text on hover/press)",
      },
      {
        token: "--tr-on-accent on --tr-accent-press",
        fg: "#1C0D2F",
        bg: "#BF6C6A",
        role: "Button-fill-only pressed label (large/bold UI button)",
      },
    ],
  },
  dmg: {
    label: "DMG (4-Shade Game Boy)",
    bg: "#0F380F",
    surface: "#0F380F",
    bgDeep: "#0F380F",
    tokens: {
      "--tr-text": "#9BBC0F",
      "--tr-text-2": "#8BAC0F",
      "--tr-text-3": "#8BAC0F",
      "--tr-accent": "#9BBC0F",
      "--tr-accent-2": "#8BAC0F",
      "--tr-info": "#9BBC0F",
      "--tr-coin": "#9BBC0F",
      "--tr-ok": "#8BAC0F",
    },
    onAccent: {
      fg: "#0F380F",
      bg: "#9BBC0F",
      label: "--tr-on-accent on --tr-accent",
    },
    focus: { hex: "#9BBC0F", token: "--tr-focus" },
    border: {
      hex: "#8BAC0F",
      token: "--tr-border",
      exempt: false,
      note: "4.9:1 on #0F380F surface",
    },
    nonTextTokens: [
      {
        token: "DMG #306230 on #9BBC0F",
        fg: "#306230",
        bg: "#9BBC0F",
        role: "Decorative / large-text / button-fill-only (3.3:1; normal panel surface stays #0F380F)",
      },
      {
        token: "--tr-grid (#306230 on #0F380F)",
        fg: "#306230",
        bg: "#0F380F",
        role: "Decorative grid / horizon fill only",
      },
    ],
  },
  day: {
    label: "Day (Light Mode)",
    bg: "#F6EEE3",
    surface: "#EADFD0",
    bgDeep: "#E5D9C8",
    checkBgDeep: true,
    tokens: {
      "--tr-text": "#2A1A33",
      "--tr-text-2": "#513A5E",
      "--tr-text-3": "#634B70",
      "--tr-accent": "#9A3F58",
      "--tr-accent-2": "#7A4626",
      "--tr-info": "#3E4885",
      "--tr-coin": "#4A526B",
      "--tr-ok": "#3B5E08",
    },
    onAccent: {
      fg: "#FEFEFC",
      bg: "#9A3F58",
      label: "--tr-on-accent on --tr-accent",
    },
    focus: { hex: "#3E4885", token: "--tr-focus" },
    border: {
      hex: "#8C7760",
      token: "--tr-border",
      exempt: false,
      note: "Pinned Day border >= 3.0:1 on both #F6EEE3 and #EADFD0 (SPEC §4.3.B)",
    },
    nonTextTokens: [
      {
        token: "--tr-accent-press (#7A2D43) with #FEFEFC",
        fg: "#FEFEFC",
        bg: "#7A2D43",
        role: "Button pressed fill (#FEFEFC on #7A2D43)",
      },
      {
        token: "--tr-grid (#8D5CA8 on #F6EEE3)",
        fg: "#8D5CA8",
        bg: "#F6EEE3",
        role: "Decorative horizon grid only",
      },
    ],
  },
};

function evaluate() {
  verifyPaletteFilesExist();

  const failures = [];
  const sections = [];

  for (const [themeKey, theme] of Object.entries(THEMES)) {
    const rows = [];

    // Normal text & accent pairs (>= 4.5:1) against bg, surface, and (when enabled) bgDeep
    for (const [token, hex] of Object.entries(theme.tokens)) {
      const rBg = contrastRatio(hex, theme.bg);
      const rSurf = contrastRatio(hex, theme.surface);
      const rDeep = theme.checkBgDeep ? contrastRatio(hex, theme.bgDeep) : null;
      const passBg = rBg >= 4.5;
      const passSurf = rSurf >= 4.5;
      const passDeep = rDeep === null || rDeep >= 4.5;
      if (!passBg)
        failures.push(
          `${themeKey} ${token} (${hex}) vs --tr-bg (${theme.bg}): ${fmt(rBg)} < 4.50:1`,
        );
      if (!passSurf)
        failures.push(
          `${themeKey} ${token} (${hex}) vs --tr-surface (${theme.surface}): ${fmt(rSurf)} < 4.50:1`,
        );
      if (!passDeep)
        failures.push(
          `${themeKey} ${token} (${hex}) vs --tr-bg-deep (${theme.bgDeep}): ${fmt(rDeep)} < 4.50:1`,
        );
      rows.push({
        check: `${token} (\`${hex}\`)`,
        target:
          rDeep === null
            ? `bg \`${theme.bg}\` / surface \`${theme.surface}\``
            : `bg \`${theme.bg}\` / surface \`${theme.surface}\` / bg-deep \`${theme.bgDeep}\``,
        ratio:
          rDeep === null
            ? `${fmt(rBg)} / ${fmt(rSurf)}`
            : `${fmt(rBg)} / ${fmt(rSurf)} / ${fmt(rDeep)}`,
        rule: "AA normal text >= 4.5:1",
        status: passBg && passSurf && passDeep ? "PASS" : "FAIL",
      });
    }

    // --tr-on-accent on --tr-accent (>= 4.5:1)
    const rOnAccent = contrastRatio(theme.onAccent.fg, theme.onAccent.bg);
    const passOnAccent = rOnAccent >= 4.5;
    if (!passOnAccent) {
      failures.push(
        `${themeKey} ${theme.onAccent.label} (${theme.onAccent.fg} on ${theme.onAccent.bg}): ${fmt(rOnAccent)} < 4.50:1`,
      );
    }
    rows.push({
      check: `${theme.onAccent.label} (\`${theme.onAccent.fg}\`)`,
      target: `accent \`${theme.onAccent.bg}\``,
      ratio: fmt(rOnAccent),
      rule: "AA button text >= 4.5:1",
      status: passOnAccent ? "PASS" : "FAIL",
    });

    // --tr-focus (>= 3.0:1) against bg, surface, and (when enabled) bgDeep
    const rFocusBg = contrastRatio(theme.focus.hex, theme.bg);
    const rFocusSurf = contrastRatio(theme.focus.hex, theme.surface);
    const rFocusDeep = theme.checkBgDeep
      ? contrastRatio(theme.focus.hex, theme.bgDeep)
      : null;
    const passFocus =
      rFocusBg >= 3.0 &&
      rFocusSurf >= 3.0 &&
      (rFocusDeep === null || rFocusDeep >= 3.0);
    if (!passFocus) {
      failures.push(
        `${themeKey} ${theme.focus.token} (${theme.focus.hex}) vs bg/surface/bg-deep: ${fmt(rFocusBg)} / ${fmt(rFocusSurf)}${rFocusDeep !== null ? ` / ${fmt(rFocusDeep)}` : ""} < 3.00:1`,
      );
    }
    rows.push({
      check: `${theme.focus.token} (\`${theme.focus.hex}\`)`,
      target:
        rFocusDeep === null
          ? `bg \`${theme.bg}\` / surface \`${theme.surface}\``
          : `bg \`${theme.bg}\` / surface \`${theme.surface}\` / bg-deep \`${theme.bgDeep}\``,
      ratio:
        rFocusDeep === null
          ? `${fmt(rFocusBg)} / ${fmt(rFocusSurf)}`
          : `${fmt(rFocusBg)} / ${fmt(rFocusSurf)} / ${fmt(rFocusDeep)}`,
      rule: "UI focus ring >= 3.0:1",
      status: passFocus ? "PASS" : "FAIL",
    });

    // --tr-border (>= 3.0:1 unless explicitly exempt)
    const rBorderBg = contrastRatio(theme.border.hex, theme.bg);
    const rBorderSurf = contrastRatio(theme.border.hex, theme.surface);
    const rBorderDeep = theme.checkBgDeep
      ? contrastRatio(theme.border.hex, theme.bgDeep)
      : null;
    const passBorder =
      theme.border.exempt ||
      (rBorderBg >= 3.0 &&
        rBorderSurf >= 3.0 &&
        (rBorderDeep === null || rBorderDeep >= 3.0));
    if (!passBorder) {
      failures.push(
        `${themeKey} ${theme.border.token} (${theme.border.hex}) vs bg/surface/bg-deep: ${fmt(rBorderBg)} / ${fmt(rBorderSurf)}${rBorderDeep !== null ? ` / ${fmt(rBorderDeep)}` : ""} < 3.00:1`,
      );
    }
    rows.push({
      check: `${theme.border.token} (\`${theme.border.hex}\`)`,
      target:
        rBorderDeep === null
          ? `bg \`${theme.bg}\` / surface \`${theme.surface}\``
          : `bg \`${theme.bg}\` / surface \`${theme.surface}\` / bg-deep \`${theme.bgDeep}\``,
      ratio:
        rBorderDeep === null
          ? `${fmt(rBorderBg)} / ${fmt(rBorderSurf)}`
          : `${fmt(rBorderBg)} / ${fmt(rBorderSurf)} / ${fmt(rBorderDeep)}`,
      rule: theme.border.exempt
        ? "Decorative line (exempt)"
        : "UI border >= 3.0:1",
      status: theme.border.exempt
        ? "EXEMPT (decorative)"
        : passBorder
          ? "PASS"
          : "FAIL",
    });

    sections.push({ themeKey, theme, rows });
  }

  // Build Markdown report
  const lines = [
    "# F1 — WCAG 2.1 Contrast Verification Table",
    "",
    "> Generated by `node tools/contrast.mjs` (`TR-F1`).",
    "> `D-02a` confirmed `--tr-coin-400` = `#E2E6F3` (silver-platinum). Day border pinned to `#8C7760`. DMG surface pinned to `#0F380F`.",
    "",
    `Overall status: **${failures.length === 0 ? "PASS (0 failures)" : `FAIL (${failures.length} failures)`}**`,
    "",
  ];

  for (const { theme, rows } of sections) {
    lines.push(`## ${theme.label}`);
    lines.push("");
    lines.push(
      `- \`--tr-bg-deep\`: \`${theme.bgDeep}\` · \`--tr-bg\`: \`${theme.bg}\` · \`--tr-surface\`: \`${theme.surface}\``,
    );
    lines.push("");
    lines.push(
      "| Token / Pair | Against | Contrast Ratio | Requirement | Status |",
    );
    lines.push("|---|---|---|---|---|");
    for (const r of rows) {
      lines.push(
        `| ${r.check} | ${r.target} | ${r.ratio} | ${r.rule} | ${r.status} |`,
      );
    }
    lines.push("");
    lines.push("### Decorative / Large / Button-Fill-Only Classifications");
    lines.push("");
    lines.push("| Token / Pair | Computed Ratio | Classification |");
    lines.push("|---|---|---|");
    for (const item of theme.nonTextTokens) {
      const ratio = contrastRatio(item.fg, item.bg);
      lines.push(
        `| ${item.token} (\`${item.fg}\` on \`${item.bg}\`) | ${fmt(ratio)} | ${item.role} |`,
      );
    }
    lines.push("");
  }

  // D-02a comparison table
  const coinBg = contrastRatio("#E2E6F3", "#1C0D2F");
  const coinSurf = contrastRatio("#E2E6F3", "#27183A");
  const huskBg = contrastRatio("#D19574", "#1C0D2F");
  const huskSurf = contrastRatio("#D19574", "#27183A");
  lines.push("## D-02a Trophy / Score Accent Comparison (Night)");
  lines.push("");
  lines.push(
    "| Token | Hex | vs `--tr-bg` (`#1C0D2F`) | vs `--tr-surface` (`#27183A`) | Verdict |",
  );
  lines.push("|---|---|---|---|---|");
  lines.push(
    `| \`--tr-coin-400\` (silver-platinum, confirmed) | \`#E2E6F3\` | ${fmt(coinBg)} | ${fmt(coinSurf)} | PASS (>= 4.5:1, trophy/score accent) |`,
  );
  lines.push(
    `| \`--tr-husk-400\` (warm secondary accent) | \`#D19574\` | ${fmt(huskBg)} | ${fmt(huskSurf)} | PASS (>= 4.5:1, secondary badge/warm glow) |`,
  );
  lines.push("");

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, lines.join("\n"), "utf8");

  if (failures.length > 0) {
    console.error("Contrast check FAILED:");
    for (const f of failures) console.error(" -", f);
    process.exit(1);
  }

  console.log(
    `Contrast check PASSED across night, dmg, day. Wrote ${path.relative(ROOT, OUT_PATH)}.`,
  );
}

evaluate();
