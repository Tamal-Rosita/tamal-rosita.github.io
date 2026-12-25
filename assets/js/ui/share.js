import { showToast } from "./toast.js";

function copyFb(v) {
  const t = document.createElement("textarea");
  t.value = v;
  t.readOnly = true;
  t.className = "tr-sr-only";
  document.body.append(t);
  t.select();
  const ok = document.execCommand?.("copy") ?? false;
  t.remove();
  return ok;
}

async function copy(u) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(u);
      return true;
    }
  } catch {}
  return copyFb(u);
}

async function share(b) {
  const d = b.dataset,
    u = d.shareUrl || location.href;
  if (navigator.share) {
    try {
      await navigator.share({ title: d.shareTitle || document.title, url: u });
      return;
    } catch (e) {
      if (e?.name === "AbortError") return;
    }
  }
  if (await copy(u)) showToast(d.shareCopied || "Link copied!");
}

export function initShare() {
  document?.querySelectorAll("[data-share-btn]").forEach((b) => {
    if (!b.dataset.shareInit) {
      b.dataset.shareInit = 1;
      b.addEventListener("click", () => share(b));
    }
  });
}
