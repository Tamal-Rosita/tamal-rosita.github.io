/**
 * palette.js — CSS custom property to linear-RGB uniform bridge.
 * Reads `--tr-*` tokens from CSS (zero hard-coded GLSL theme hexes)
 * and mutates persistent Vector3 instances in-place on `tr:settings`.
 */

import * as THREE from "../../../vendor/three/three.module.min.js";
import { readArtPixelSize } from "./lowres-target.js";

const THEME_FALLBACKS = {
  night: {
    bg: "#1C0D2F",
    bgDeep: "#150E28",
    surface: "#27183A",
    border: "#402563",
    text: "#FEFEFC",
    text2: "#B8A9E0",
    text3: "#A89BC4",
    accent: "#E78889",
    accent2: "#D19574",
    info: "#AEB4E8",
    grid: "#7B3FBF",
    skyHorizon: "#2A1245",
  },
  dmg: {
    bg: "#0F380F",
    bgDeep: "#0F380F",
    surface: "#306230",
    border: "#8BAC0F",
    text: "#9BBC0F",
    text2: "#8BAC0F",
    text3: "#8BAC0F",
    accent: "#9BBC0F",
    accent2: "#8BAC0F",
    info: "#9BBC0F",
    grid: "#306230",
    skyHorizon: "#306230",
  },
  day: {
    bg: "#F6EEE3",
    bgDeep: "#E5D9C8",
    surface: "#EADFD0",
    border: "#8C7760",
    text: "#2A1A33",
    text2: "#513A5E",
    text3: "#634B70",
    accent: "#9A3F58",
    accent2: "#7A2D43",
    info: "#495287",
    grid: "#B39DDB",
    skyHorizon: "#EADFD0",
  },
};

function srgbToLinearChannel(c) {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function parseCssColorRgb(cssStr) {
  const str = String(cssStr || "").trim();
  if (!str) return null;

  if (str.startsWith("#")) {
    const hex = str.slice(1);
    if (hex.length === 3 || hex.length === 4) {
      const r = Number.parseInt(hex[0] + hex[0], 16) / 255;
      const g = Number.parseInt(hex[1] + hex[1], 16) / 255;
      const b = Number.parseInt(hex[2] + hex[2], 16) / 255;
      if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b))
        return [r, g, b];
    } else if (hex.length === 6 || hex.length === 8) {
      const r = Number.parseInt(hex.slice(0, 2), 16) / 255;
      const g = Number.parseInt(hex.slice(2, 4), 16) / 255;
      const b = Number.parseInt(hex.slice(4, 6), 16) / 255;
      if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b))
        return [r, g, b];
    }
  }

  const rgbMatch = str.match(
    /^rgba?\(\s*([0-9.]+)[,\s]+([0-9.]+)[,\s]+([0-9.]+)/i,
  );
  if (rgbMatch) {
    return [
      Math.max(0, Math.min(1, Number(rgbMatch[1]) / 255)),
      Math.max(0, Math.min(1, Number(rgbMatch[2]) / 255)),
      Math.max(0, Math.min(1, Number(rgbMatch[3]) / 255)),
    ];
  }

  return null;
}

/**
 * Convert a CSS color string (sRGB) to a linear-RGB `THREE.Vector3` in-place.
 */
export function cssColorToLinearVec3(cssStr, out = new THREE.Vector3()) {
  const parsed = parseCssColorRgb(cssStr);
  if (parsed) {
    out.set(
      srgbToLinearChannel(parsed[0]),
      srgbToLinearChannel(parsed[1]),
      srgbToLinearChannel(parsed[2]),
    );
    return out;
  }

  const color = new THREE.Color();
  color.setStyle(String(cssStr || "#1C0D2F"), THREE.SRGBColorSpace);
  out.set(color.r, color.g, color.b);
  return out;
}

function readCssVar(style, name, fallback) {
  const val = style?.getPropertyValue?.(name)?.trim();
  return val || fallback;
}

/**
 * Read current theme tokens from `rootEl` computed CSS properties.
 */
export function readThemeTokens(
  rootEl = typeof document !== "undefined" ? document.documentElement : null,
) {
  const theme = rootEl?.dataset?.theme || "night";
  const base = THEME_FALLBACKS[theme] || THEME_FALLBACKS.night;
  const style =
    rootEl && typeof getComputedStyle === "function"
      ? getComputedStyle(rootEl)
      : null;

  const css = {
    bg: readCssVar(style, "--tr-bg", base.bg),
    bgDeep: readCssVar(style, "--tr-bg-deep", base.bgDeep),
    surface: readCssVar(style, "--tr-surface", base.surface),
    border: readCssVar(style, "--tr-border", base.border),
    text: readCssVar(style, "--tr-text", base.text),
    text2: readCssVar(style, "--tr-text-2", base.text2),
    text3: readCssVar(style, "--tr-text-3", base.text3),
    accent: readCssVar(style, "--tr-accent", base.accent),
    accent2: readCssVar(style, "--tr-accent-2", base.accent2),
    info: readCssVar(style, "--tr-info", base.info),
    grid: readCssVar(style, "--tr-grid", base.grid),
    skyHorizon: readCssVar(style, "--tr-sky-horizon", base.skyHorizon),
  };

  let ditherCss;
  let ditherLevels;
  if (theme === "dmg") {
    ditherCss = [
      "#0F380F",
      "#306230",
      "#8BAC0F",
      "#9BBC0F",
      "#9BBC0F",
      "#9BBC0F",
    ];
    ditherLevels = 4;
  } else if (theme === "day") {
    ditherCss = [
      css.bg,
      css.surface,
      css.border,
      css.accent,
      css.text2,
      css.text,
    ];
    ditherLevels = 4;
  } else {
    ditherCss = [
      css.bgDeep,
      css.bg,
      css.surface,
      css.border,
      css.grid,
      css.accent,
    ];
    ditherLevels = 5;
  }

  const forcedColors =
    typeof window !== "undefined" && typeof window.matchMedia === "function"
      ? Boolean(window.matchMedia("(forced-colors: active)").matches)
      : false;

  return {
    theme,
    forcedColors,
    trPx: readArtPixelSize(rootEl),
    css,
    ditherCss,
    ditherLevels,
  };
}

/**
 * Maintain persistent linear-RGB `THREE.Vector3` objects updated in-place on theme changes.
 */
export function createPaletteBridge(
  onUpdate,
  rootEl = typeof document !== "undefined" ? document.documentElement : null,
) {
  const linear = {
    bg: new THREE.Vector3(),
    bgDeep: new THREE.Vector3(),
    surface: new THREE.Vector3(),
    border: new THREE.Vector3(),
    text: new THREE.Vector3(),
    text2: new THREE.Vector3(),
    text3: new THREE.Vector3(),
    accent: new THREE.Vector3(),
    accent2: new THREE.Vector3(),
    info: new THREE.Vector3(),
    grid: new THREE.Vector3(),
    skyHorizon: new THREE.Vector3(),
  };
  const ditherPalette = Array.from({ length: 6 }, () => new THREE.Vector3());

  const state = {
    theme: "night",
    forcedColors: false,
    trPx: 4,
    css: {},
    linear,
    ditherPalette,
    ditherLevels: 5,
  };

  function refresh() {
    const raw = readThemeTokens(rootEl);
    state.theme = raw.theme;
    state.forcedColors = raw.forcedColors;
    state.trPx = raw.trPx;
    state.css = raw.css;
    state.ditherLevels = raw.ditherLevels;

    for (const [k, v] of Object.entries(raw.css)) {
      cssColorToLinearVec3(v, linear[k]);
    }
    for (let i = 0; i < 6; i += 1) {
      cssColorToLinearVec3(raw.ditherCss[i] || raw.css.bg, ditherPalette[i]);
    }
    return state;
  }

  refresh();

  const handleSettings = () => {
    refresh();
    onUpdate?.(state);
  };

  const fcMedia =
    typeof window !== "undefined" && typeof window.matchMedia === "function"
      ? window.matchMedia("(forced-colors: active)")
      : null;

  if (typeof document !== "undefined") {
    document.addEventListener("tr:settings", handleSettings);
  }
  if (fcMedia?.addEventListener) {
    fcMedia.addEventListener("change", handleSettings);
  }

  return {
    tokens: state,
    refresh() {
      return refresh();
    },
    dispose() {
      if (typeof document !== "undefined") {
        document.removeEventListener("tr:settings", handleSettings);
      }
      if (fcMedia?.removeEventListener) {
        fcMedia.removeEventListener("change", handleSettings);
      }
    },
  };
}
