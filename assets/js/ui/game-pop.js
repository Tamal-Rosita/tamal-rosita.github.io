/**
 * game-pop.js — toggle/hover popover chips on the Game Page buybox
 * (Platforms, Jam entries). Hover is handled in CSS; this adds tap/click,
 * outside-click and Escape-to-close for touch and keyboard users.
 */
export function initGamePops() {
  const pops = Array.from(document.querySelectorAll("[data-game-pop]"));
  if (pops.length === 0) return;

  const closeAll = (except) => {
    pops.forEach((pop) => {
      if (pop === except) return;
      pop.classList.remove("is-open");
      pop
        .querySelector("[data-game-pop-btn]")
        ?.setAttribute("aria-expanded", "false");
    });
  };

  pops.forEach((pop) => {
    const btn = pop.querySelector("[data-game-pop-btn]");
    if (!btn || pop.dataset.popInit) return;
    pop.dataset.popInit = "1";
    btn.addEventListener("click", () => {
      const open = !pop.classList.contains("is-open");
      closeAll(pop);
      pop.classList.toggle("is-open", open);
      btn.setAttribute("aria-expanded", String(open));
    });
  });

  document.addEventListener("click", (e) => {
    if (!(e.target instanceof Element) || !e.target.closest("[data-game-pop]"))
      closeAll();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    const openPop = pops.find((p) => p.classList.contains("is-open"));
    closeAll();
    openPop?.querySelector("[data-game-pop-btn]")?.focus();
  });
}
