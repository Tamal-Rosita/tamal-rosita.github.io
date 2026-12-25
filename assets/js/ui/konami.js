/**
 * konami.js — Easter eggs: Konami code, mascot boop, and `?` cheat-code list (TR-G3).
 *
 * Syncs with `trophies.js` via `tr:konami` and respects `data-motion="reduced"`.
 */

import * as profile from "../core/profile.js";
import { play as playSfx } from "../core/sfx.js";
import { showToast } from "./toast.js";

const KONAMI_SEQ = [
  "arrowup",
  "arrowup",
  "arrowdown",
  "arrowdown",
  "arrowleft",
  "arrowright",
  "arrowleft",
  "arrowright",
  "b",
  "a",
];

const KONAMI_DURATION_MS = 10000;

function isEditable(target) {
  if (!target || typeof target.closest !== "function") return false;
  return Boolean(
    target.closest(
      'input, textarea, select, [contenteditable="true"], [contenteditable=""]',
    ),
  );
}

function getLang(doc) {
  return (doc?.documentElement?.lang || "en").slice(0, 2);
}

function syncCheatUnlockStates(dialog, doc) {
  if (!dialog) return;
  const prof = profile.getProfile?.();
  const trophies = prof?.trophies || {};
  const lang = getLang(doc);
  const doneLabel = lang === "es" ? "Desbloqueado" : "Unlocked";
  const lockedLabel = lang === "es" ? "Por descubrir" : "Locked";

  for (const row of dialog.querySelectorAll("[data-cheat-trophy]")) {
    const id = row.getAttribute("data-cheat-trophy");
    const badge = row.querySelector("[data-cheat-status]");
    const unlocked = Boolean(id && trophies[id]);
    row.classList.toggle("is-unlocked", unlocked);
    if (badge) {
      badge.textContent = unlocked ? doneLabel : lockedLabel;
    }
  }
}

export function initEasterEggs({
  doc = typeof document !== "undefined" ? document : null,
} = {}) {
  if (!doc) return { destroy() {} };

  let seqIdx = 0;
  let konamiTimer = null;
  let mascotTaps = 0;
  let puffTimer = null;
  let lastCheatCaller = null;

  const cheatDialog = doc.querySelector("[data-cheat-dialog]");
  const closeBtn = cheatDialog?.querySelector?.("[data-cheat-close]");

  const openCheatDialog = (caller = null) => {
    if (!cheatDialog) return;
    if (cheatDialog.open) return;
    lastCheatCaller = caller || doc.activeElement || null;
    syncCheatUnlockStates(cheatDialog, doc);
    if (typeof cheatDialog.showModal === "function") {
      cheatDialog.showModal();
    } else {
      cheatDialog.setAttribute("open", "");
    }
  };

  const closeCheatDialog = () => {
    if (!cheatDialog) return;
    if (typeof cheatDialog.close === "function" && cheatDialog.open) {
      cheatDialog.close();
    } else {
      cheatDialog.removeAttribute("open");
    }
    if (lastCheatCaller && typeof lastCheatCaller.focus === "function") {
      try {
        lastCheatCaller.focus();
      } catch {
        // Ignore detached focus target.
      }
    }
    lastCheatCaller = null;
  };

  const activateKonami = () => {
    const lang = getLang(doc);
    const msg =
      doc
        .querySelector("[data-cheat-dialog]")
        ?.getAttribute("data-konami-toast") ||
      (lang === "es"
        ? "↑↑↓↓←→←→BA — ¡Código Konami activado!"
        : "↑↑↓↓←→←→BA — Konami Code activated!");

    doc.documentElement.dataset.konami = "active";
    doc.dispatchEvent(new CustomEvent("tr:konami"));
    playSfx("coin");
    showToast(msg, { duration: 6000 });

    if (konamiTimer !== null) clearTimeout(konamiTimer);
    konamiTimer = setTimeout(() => {
      delete doc.documentElement.dataset.konami;
      konamiTimer = null;
    }, KONAMI_DURATION_MS);
  };

  const onKeyDown = (event) => {
    const key = typeof event.key === "string" ? event.key : "";
    if (!key) return;
    if (isEditable(event.target)) return;

    // `?` cheat-code dialog (only when no modal dialog is open)
    if (key === "?" && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const openModal = doc.querySelector("dialog[open]");
      if (!openModal) {
        event.preventDefault();
        openCheatDialog(event.target);
        return;
      }
    }

    const normalized = key.toLowerCase();
    if (normalized === KONAMI_SEQ[seqIdx]) {
      seqIdx += 1;
      if (seqIdx === KONAMI_SEQ.length) {
        seqIdx = 0;
        activateKonami();
      }
    } else {
      seqIdx = normalized === KONAMI_SEQ[0] ? 1 : 0;
    }
  };

  const onClick = (event) => {
    const cheatTrigger = event.target?.closest?.("[data-cheat-open]");
    if (cheatTrigger) {
      event.preventDefault();
      openCheatDialog(cheatTrigger);
      return;
    }

    const mascot = event.target?.closest?.(
      "[data-mascot-trigger], [data-mascot]",
    );
    if (!mascot) return;

    mascotTaps += 1;
    playSfx(mascotTaps % 5 === 0 ? "coin" : "select");

    const isReduced = doc.documentElement?.dataset?.motion === "reduced";
    const host = mascot.closest?.(".tr-hero") || mascot;
    host.setAttribute("data-puff", "true");
    if (puffTimer !== null) clearTimeout(puffTimer);
    puffTimer = setTimeout(
      () => {
        host.removeAttribute("data-puff");
        puffTimer = null;
      },
      isReduced ? 1200 : 600,
    );
  };

  const onDialogClose = () => {
    if (lastCheatCaller && typeof lastCheatCaller.focus === "function") {
      try {
        lastCheatCaller.focus();
      } catch {
        // Ignore detached focus target.
      }
    }
    lastCheatCaller = null;
  };

  const onDialogClick = (event) => {
    if (event.target === cheatDialog) {
      closeCheatDialog();
    }
  };

  doc.addEventListener("keydown", onKeyDown);
  doc.addEventListener("click", onClick);
  closeBtn?.addEventListener?.("click", closeCheatDialog);
  cheatDialog?.addEventListener?.("close", onDialogClose);
  cheatDialog?.addEventListener?.("click", onDialogClick);

  return {
    destroy() {
      doc.removeEventListener("keydown", onKeyDown);
      doc.removeEventListener("click", onClick);
      closeBtn?.removeEventListener?.("click", closeCheatDialog);
      cheatDialog?.removeEventListener?.("close", onDialogClose);
      cheatDialog?.removeEventListener?.("click", onDialogClick);
      if (konamiTimer !== null) {
        clearTimeout(konamiTimer);
        konamiTimer = null;
      }
      if (puffTimer !== null) {
        clearTimeout(puffTimer);
        puffTimer = null;
      }
      delete doc.documentElement.dataset.konami;
    },
  };
}
