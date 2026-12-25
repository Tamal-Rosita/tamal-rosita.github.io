/**
 * welcome-back.js — Returning-visitor toast & `NEW` news badges (TR-G5).
 *
 * Reads `profile.getPreviousVisit()` (`TR-G1`) and toggles `[data-news-badge]`
 * on `[data-news-item][data-news-date]` entries newer than the prior session.
 */

import * as profile from "../core/profile.js";
import { showToast } from "./toast.js";

const SESSION_WELCOMED_KEY = "tr.session.welcomed";
const MIN_GAP_PLAIN_MS = 1800000; // 30 minutes
const FUTURE_SLACK_MS = 86400000; // 1 day
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const COPY = {
  en: {
    welcome_back: "Welcome back, Player 1. {count} new things since {date}.",
    welcome_plain: "Welcome back, Player 1!",
  },
  es: {
    welcome_back: "De vuelta, Jugador 1. {count} novedades desde el {date}.",
    welcome_plain: "¡De vuelta, Jugador 1!",
  },
};

function readWelcomed() {
  if (typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(SESSION_WELCOMED_KEY) === "1";
  } catch {
    return false;
  }
}

function markWelcomed() {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(SESSION_WELCOMED_KEY, "1");
  } catch {
    // Ignore blocked sessionStorage (FB-8).
  }
}

function formatDate(prevMs, lang, fallback) {
  try {
    return new Intl.DateTimeFormat(lang || "en", {
      day: "numeric",
      month: "short",
    }).format(new Date(prevMs));
  } catch {
    return fallback;
  }
}

export function initWelcomeBack({
  doc = typeof document !== "undefined" ? document : null,
  nowMs = Date.now(),
  profileMod = profile,
  toastFn = showToast,
} = {}) {
  if (!doc) return { newCount: 0, toasted: false };

  const currentProfile = profileMod.getProfile?.();
  const prevVisit = profileMod.getPreviousVisit?.();
  if (!prevVisit || !currentProfile || currentProfile.visits <= 1) {
    return { newCount: 0, toasted: false };
  }

  const prevMs = Date.parse(prevVisit);
  if (Number.isNaN(prevMs) || prevMs > nowMs) {
    return { newCount: 0, toasted: false };
  }

  const prevDateStr = new Date(prevMs).toISOString().slice(0, 10);
  const maxValidMs = nowMs + FUTURE_SLACK_MS;
  let newCount = 0;

  for (const item of doc.querySelectorAll("[data-news-item][data-news-date]")) {
    const itemDateStr = (item.getAttribute("data-news-date") || "").trim();
    if (!ISO_DATE_RE.test(itemDateStr)) continue;
    const startMs = Date.parse(`${itemDateStr}T00:00:00Z`);
    const endMs = Date.parse(`${itemDateStr}T23:59:59Z`);
    if (Number.isNaN(startMs) || Number.isNaN(endMs) || startMs > maxValidMs)
      continue;
    if (endMs > prevMs) {
      const badge = item.querySelector("[data-news-badge]");
      if (badge) {
        badge.hidden = false;
        badge.removeAttribute("hidden");
      }
      newCount += 1;
    }
  }

  if (readWelcomed()) {
    return { newCount, toasted: false };
  }

  const lang = (doc.documentElement?.lang || "en").slice(0, 2);
  const msgs = COPY[lang] || COPY.en;
  const dateLabel = formatDate(prevMs, lang, prevDateStr);

  if (newCount > 0) {
    markWelcomed();
    const text = msgs.welcome_back
      .replace("{count}", String(newCount))
      .replace("{date}", dateLabel);
    toastFn(text, { duration: 6000 });
    return { newCount, toasted: true };
  }

  if (nowMs - prevMs >= MIN_GAP_PLAIN_MS) {
    markWelcomed();
    toastFn(msgs.welcome_plain, { duration: 6000 });
    return { newCount: 0, toasted: true };
  }

  return { newCount: 0, toasted: false };
}
