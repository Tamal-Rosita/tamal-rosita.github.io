/**
 * library-filter.js — Progressive enhancement filtering, search, sorting,
 * and URL query/legacy-hash state sync for the Games Library (`/projects/`).
 */

import { play } from "../core/sfx.js";

const VALID_PLATFORMS = new Set([
  "all",
  "gameboy",
  "browser",
  "arduboy",
  "console",
  "mobile",
  "pc",
  "vr",
]);
const VALID_TYPES = new Set(["all", "jam", "full", "tool"]);
const VALID_LANGS = new Set(["all", "en", "es"]);
const LEGACY_HASH_PLATFORMS = {
  "#gameboy": "gameboy",
  "#godot": "pc",
  "#vrm": "vr",
};

export function normalizeText(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function getCardTitle(card) {
  const link = card.querySelector(".tr-game-card__link");
  if (!link) return card.dataset.slug || "";
  let text = "";
  for (const node of link.childNodes) {
    if (node.nodeType === 3) {
      text += node.nodeValue;
    } else if (node.nodeType === 1 && !node.classList?.contains("tr-sr-only")) {
      text += node.textContent;
    }
  }
  return text.trim() || card.dataset.slug || "";
}

function readStateFromLocation(href) {
  const state = {
    platform: "all",
    type: "all",
    lang: "all",
    playable: false,
    q: "",
    sort: "newest",
    consumedLegacyHash: false,
  };

  try {
    const url = new URL(href);
    const params = url.searchParams;

    const rawPlatform = (params.get("platform") || "").toLowerCase();
    const rawHash = (url.hash || "").toLowerCase();
    if (VALID_PLATFORMS.has(rawPlatform)) {
      state.platform = rawPlatform;
    } else if (
      Object.prototype.hasOwnProperty.call(LEGACY_HASH_PLATFORMS, rawHash)
    ) {
      state.platform = LEGACY_HASH_PLATFORMS[rawHash];
      state.consumedLegacyHash = true;
    }

    const rawType = (params.get("type") || "").toLowerCase();
    if (VALID_TYPES.has(rawType)) {
      state.type = rawType;
    }

    const rawLang = (params.get("lang") || "").toLowerCase();
    if (VALID_LANGS.has(rawLang)) {
      state.lang = rawLang;
    }

    const rawPlayable = (params.get("playable") || "").toLowerCase();
    state.playable = rawPlayable === "1" || rawPlayable === "true";

    const rawQuery = params.get("q");
    if (rawQuery !== null) {
      state.q = rawQuery;
    }

    const rawSort = (params.get("sort") || "").toLowerCase();
    state.sort = rawSort === "az" ? "az" : "newest";
  } catch {
    // Ignore malformed URL and fall back to defaults.
  }

  return state;
}

export function initLibraryFilter({
  root = typeof document !== "undefined" ? document : null,
} = {}) {
  if (typeof document === "undefined" || !root) {
    return () => {};
  }

  const libRoot = root.matches?.("[data-library]")
    ? root
    : root.querySelector("[data-library]");
  if (!libRoot) {
    return () => {};
  }

  const platformBtns = Array.from(
    libRoot.querySelectorAll("[data-filter-platform]"),
  );
  const typeBtns = Array.from(libRoot.querySelectorAll("[data-filter-type]"));
  const langBtns = Array.from(libRoot.querySelectorAll("[data-filter-lang]"));
  const playableBtn = libRoot.querySelector("[data-filter-playable]");
  const searchInput = libRoot.querySelector("[data-lib-search]");
  const sortSelect = libRoot.querySelector("[data-lib-sort]");
  const countEl = libRoot.querySelector("[data-lib-count]");
  const emptyEl = libRoot.querySelector("[data-lib-empty]");
  const resetBtn = libRoot.querySelector("[data-lib-reset]");
  const yearSections = Array.from(
    libRoot.querySelectorAll("[data-year-group]"),
  );
  const flatList = libRoot.querySelector("[data-lib-flat]");

  const items = Array.from(libRoot.querySelectorAll("[data-game-card]")).map(
    (card, idx) => {
      const li = card.closest("li") || card;
      const originList = li.parentElement;
      const title = getCardTitle(card);
      return {
        el: li,
        card,
        originList,
        originIndex: idx,
        slug: card.dataset.slug || "",
        title,
        platforms: (card.dataset.platforms || "")
          .split(",")
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean),
        type: (card.dataset.type || "").trim().toLowerCase(),
        langs: (card.dataset.langs || "")
          .split(",")
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean),
        playable: card.dataset.playable === "true",
        year: card.dataset.year || "",
        search: normalizeText(card.dataset.search || title),
      };
    },
  );

  const langCode =
    libRoot.dataset.lang || document.documentElement.lang || "en";
  const countTemplate =
    countEl?.dataset?.countTemplate || "Showing {count} of {total} cartridges";
  const totalCount = items.length;

  const initial =
    typeof window !== "undefined"
      ? readStateFromLocation(window.location.href)
      : readStateFromLocation("https://tamalrosita.com/projects/");

  const state = {
    platform: initial.platform,
    type: initial.type,
    lang: initial.lang,
    playable: initial.playable,
    q: initial.q,
    sort: initial.sort,
  };

  let clearLegacyHashOnSync = initial.consumedLegacyHash;

  function syncUrl() {
    if (typeof window === "undefined" || !window.history?.replaceState) return;
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete("platform");
      url.searchParams.delete("type");
      url.searchParams.delete("lang");
      url.searchParams.delete("playable");
      url.searchParams.delete("q");
      url.searchParams.delete("sort");

      if (state.platform !== "all")
        url.searchParams.set("platform", state.platform);
      if (state.type !== "all") url.searchParams.set("type", state.type);
      if (state.lang !== "all") url.searchParams.set("lang", state.lang);
      if (state.playable) url.searchParams.set("playable", "1");

      const trimmedQ = state.q.trim();
      if (trimmedQ !== "") url.searchParams.set("q", trimmedQ);
      if (state.sort === "az") url.searchParams.set("sort", "az");

      let nextHash = url.hash;
      if (clearLegacyHashOnSync) {
        nextHash = "";
        clearLegacyHashOnSync = false;
      }

      const nextUrl = `${url.pathname}${url.search}${nextHash}`;
      const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      if (nextUrl !== currentUrl) {
        window.history.replaceState(null, "", nextUrl);
      }
    } catch {
      // Ignore restricted history API errors.
    }
  }

  function syncControls() {
    for (const btn of platformBtns) {
      btn.setAttribute(
        "aria-pressed",
        btn.dataset.filterPlatform === state.platform ? "true" : "false",
      );
    }
    for (const btn of typeBtns) {
      btn.setAttribute(
        "aria-pressed",
        btn.dataset.filterType === state.type ? "true" : "false",
      );
    }
    for (const btn of langBtns) {
      btn.setAttribute(
        "aria-pressed",
        btn.dataset.filterLang === state.lang ? "true" : "false",
      );
    }
    if (playableBtn) {
      playableBtn.setAttribute(
        "aria-pressed",
        state.playable ? "true" : "false",
      );
    }
    if (searchInput && searchInput.value !== state.q) {
      searchInput.value = state.q;
    }
    if (sortSelect && sortSelect.value !== state.sort) {
      sortSelect.value = state.sort;
    }
  }

  function matchesFilters(item, queryNorm) {
    if (state.platform !== "all" && !item.platforms.includes(state.platform)) {
      return false;
    }
    if (state.type !== "all" && item.type !== state.type) {
      return false;
    }
    if (state.lang !== "all" && !item.langs.includes(state.lang)) {
      return false;
    }
    if (state.playable && !item.playable) {
      return false;
    }
    if (queryNorm !== "" && !item.search.includes(queryNorm)) {
      return false;
    }
    return true;
  }

  function apply() {
    syncControls();

    const queryNorm = normalizeText(state.q);
    const matched = [];
    const unmatched = [];

    for (const item of items) {
      if (matchesFilters(item, queryNorm)) {
        matched.push(item);
      } else {
        unmatched.push(item);
      }
    }

    if (state.sort === "az" && flatList) {
      for (const section of yearSections) {
        section.hidden = true;
      }

      for (const item of unmatched) {
        item.el.hidden = true;
        if (item.originList && item.el.parentElement !== item.originList) {
          item.originList.appendChild(item.el);
        }
      }

      if (matched.length > 0) {
        const sortedAz = [...matched].sort((a, b) =>
          a.title.localeCompare(b.title, langCode, { sensitivity: "base" }),
        );
        flatList.hidden = false;
        const frag = document.createDocumentFragment();
        for (const item of sortedAz) {
          item.el.hidden = false;
          frag.appendChild(item.el);
        }
        flatList.replaceChildren(frag);
      } else {
        flatList.hidden = true;
        flatList.replaceChildren();
      }
    } else {
      if (flatList) {
        flatList.hidden = true;
        flatList.replaceChildren();
      }

      const matchedSet = new Set(matched);
      // Restore nodes into their original year lists in original order
      for (const item of items) {
        item.el.hidden = !matchedSet.has(item);
        if (item.originList) {
          item.originList.appendChild(item.el);
        }
      }

      for (const section of yearSections) {
        const list = section.querySelector(".tr-lib-grid");
        const hasVisible = list
          ? Array.from(list.children).some((child) => !child.hidden)
          : false;
        section.hidden = !hasVisible;
      }
    }

    if (countEl) {
      countEl.textContent = countTemplate
        .replace("{count}", String(matched.length))
        .replace("{total}", String(totalCount));
    }

    if (emptyEl) {
      emptyEl.hidden = matched.length > 0;
    }
  }

  const cleanups = [];

  for (const btn of platformBtns) {
    const onClick = () => {
      const next = (btn.dataset.filterPlatform || "all").toLowerCase();
      if (!VALID_PLATFORMS.has(next)) return;
      state.platform = next;
      play("move");
      apply();
      syncUrl();
    };
    btn.addEventListener("click", onClick);
    cleanups.push(() => btn.removeEventListener("click", onClick));
  }

  for (const btn of typeBtns) {
    const onClick = () => {
      const next = (btn.dataset.filterType || "all").toLowerCase();
      if (!VALID_TYPES.has(next)) return;
      state.type = next;
      play("move");
      apply();
      syncUrl();
    };
    btn.addEventListener("click", onClick);
    cleanups.push(() => btn.removeEventListener("click", onClick));
  }

  for (const btn of langBtns) {
    const onClick = () => {
      const next = (btn.dataset.filterLang || "all").toLowerCase();
      if (!VALID_LANGS.has(next)) return;
      state.lang = next;
      play("move");
      apply();
      syncUrl();
    };
    btn.addEventListener("click", onClick);
    cleanups.push(() => btn.removeEventListener("click", onClick));
  }

  if (playableBtn) {
    const onClick = () => {
      state.playable = !state.playable;
      play("move");
      apply();
      syncUrl();
    };
    playableBtn.addEventListener("click", onClick);
    cleanups.push(() => playableBtn.removeEventListener("click", onClick));
  }

  if (searchInput) {
    const onSearch = () => {
      state.q = searchInput.value;
      apply();
      syncUrl();
    };
    searchInput.addEventListener("input", onSearch);
    searchInput.addEventListener("search", onSearch);
    cleanups.push(() => {
      searchInput.removeEventListener("input", onSearch);
      searchInput.removeEventListener("search", onSearch);
    });
  }

  if (sortSelect) {
    const onSortChange = () => {
      state.sort = sortSelect.value === "az" ? "az" : "newest";
      play("move");
      apply();
      syncUrl();
    };
    sortSelect.addEventListener("change", onSortChange);
    cleanups.push(() => sortSelect.removeEventListener("change", onSortChange));
  }

  if (resetBtn) {
    const onReset = () => {
      state.platform = "all";
      state.type = "all";
      state.lang = "all";
      state.playable = false;
      state.q = "";
      state.sort = "newest";
      play("select");
      apply();
      syncUrl();
      if (searchInput) {
        searchInput.focus();
      } else if (platformBtns[0]) {
        platformBtns[0].focus();
      }
    };
    resetBtn.addEventListener("click", onReset);
    cleanups.push(() => resetBtn.removeEventListener("click", onReset));
  }

  if (typeof window !== "undefined") {
    const onHashChange = () => {
      const rawHash = (window.location.hash || "").toLowerCase();
      if (
        Object.prototype.hasOwnProperty.call(LEGACY_HASH_PLATFORMS, rawHash)
      ) {
        state.platform = LEGACY_HASH_PLATFORMS[rawHash];
        clearLegacyHashOnSync = true;
        apply();
        syncUrl();
      }
    };
    window.addEventListener("hashchange", onHashChange);
    cleanups.push(() => window.removeEventListener("hashchange", onHashChange));
  }

  apply();
  if (initial.consumedLegacyHash) {
    syncUrl();
  }

  return () => {
    for (const fn of cleanups) fn();
  };
}
