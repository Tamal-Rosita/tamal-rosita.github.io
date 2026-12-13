/**
 * trophies.js — 8-trophy progression engine & Trophy Shelf DOM sync (TR-G1).
 *
 * Implements `04-technical-architecture.md §4.3–4.5, §12 A-20` and `WS-G TR-G1`:
 * - Reads `#tr-trophies-data` JSON rendered by `_includes/components/trophy-shelf.html`
 *   with localized fallback metadata.
 * - Evaluates triggers for all 8 trophies (`first-boot`, `theme-hopper`,
 *   `cart-collector`, `night-owl`, `konami`, `high-scorer`, `explorer`,
 *   `completionist`) plus `[data-trophy="id"]` click / `IntersectionObserver`.
 * - Dispatches `tr:trophy { id }`, triggers `'coin'` SFX, shows status toast,
 *   cascades `completionist`, and updates `[data-trophy-shelf]` safely without `innerHTML`.
 */

import * as profile from './profile.js';
import * as settings from './settings.js';
import { play as playSfx } from './sfx.js';
import { showToast } from '../ui/toast.js';

const CORE_SECTIONS = ['home', 'library', 'console', 'about'];
const REQUIRED_THEMES = ['night', 'dmg', 'day'];
const COMPLETIONIST_ID = 'completionist';
const CART_COLLECTOR_THRESHOLD = 5;
const HIGH_SCORER_THRESHOLD = 10;

const DEFAULT_LOCKED_ICON = '/assets/img/ui/trophies/trophy-locked.png';

const DEFAULT_DEFINITIONS = [
  {
    id: 'first-boot',
    order: 1,
    secret: false,
    icon: '/assets/img/ui/trophies/trophy-first-boot.png',
    title: { en: 'First Boot', es: 'Primer Encendido' },
    desc: {
      en: 'Power on the Tamal Station for the first time.',
      es: 'Enciende la Tamal Station por primera vez.'
    }
  },
  {
    id: 'theme-hopper',
    order: 2,
    secret: false,
    icon: '/assets/img/ui/trophies/trophy-theme-hopper.png',
    title: { en: 'Theme Hopper', es: 'Cambia-Temas' },
    desc: {
      en: 'Try all 3 palettes: Night Arcade, Game Boy DMG, and Daylight.',
      es: 'Prueba las 3 paletas: Noche Arcade, Game Boy DMG y Día.'
    }
  },
  {
    id: 'cart-collector',
    order: 3,
    secret: false,
    icon: '/assets/img/ui/trophies/trophy-cart-collector.png',
    title: { en: 'Cart Collector', es: 'Coleccionista' },
    desc: {
      en: 'Inspect 5 different game cartridges.',
      es: 'Explora 5 cartuchos de juego distintos.'
    }
  },
  {
    id: 'night-owl',
    order: 4,
    secret: false,
    icon: '/assets/img/ui/trophies/trophy-night-owl.png',
    title: { en: 'Night Owl', es: 'Búho Nocturno' },
    desc: {
      en: 'Visit the arcade between 00:00 and 04:59 local time.',
      es: 'Visita el arcade entre las 00:00 y las 04:59 hora local.'
    }
  },
  {
    id: 'konami',
    order: 5,
    secret: true,
    icon: '/assets/img/ui/trophies/trophy-konami.png',
    title: { en: 'Konami Code', es: 'Código Konami' },
    desc: {
      en: 'Enter the legendary secret code.',
      es: 'Introduce el legendario código secreto.'
    }
  },
  {
    id: 'high-scorer',
    order: 6,
    secret: false,
    icon: '/assets/img/ui/trophies/trophy-high-scorer.png',
    title: { en: 'High Scorer', es: 'Récord Arcade' },
    desc: {
      en: 'Score 10 or more points in Tamal Catch Arcade mode.',
      es: 'Consigue 10 puntos o más en Tamal Catch modo Arcade.'
    }
  },
  {
    id: 'explorer',
    order: 7,
    secret: false,
    icon: '/assets/img/ui/trophies/trophy-explorer.png',
    title: { en: 'Station Explorer', es: 'Explorador' },
    desc: {
      en: 'Visit Home, Games, Console, and About.',
      es: 'Visita Inicio, Juegos, Consola y Nosotros.'
    }
  },
  {
    id: 'completionist',
    order: 8,
    secret: false,
    icon: '/assets/img/ui/trophies/trophy-completionist.png',
    title: { en: 'Completionist', es: 'Completista' },
    desc: {
      en: 'Unlock all other 7 trophies on the shelf.',
      es: 'Desbloquea los otros 7 trofeos de la vitrina.'
    }
  }
];

function getLang() {
  if (typeof document === 'undefined') return 'en';
  const raw = document.documentElement?.lang || 'en';
  return raw.slice(0, 2) === 'es' ? 'es' : 'en';
}

function defaultStrings(lang) {
  if (lang === 'es') {
    return {
      heading: 'Vitrina de trofeos',
      locked: 'Bloqueado',
      unlocked: 'Desbloqueado',
      secret: '???',
      count: 'Trofeos ({count} / {total})',
      toast: '¡Trofeo desbloqueado: {name}!'
    };
  }
  return {
    heading: 'Trophy Shelf',
    locked: 'Locked',
    unlocked: 'Unlocked',
    secret: '???',
    count: 'Trophies ({count} / {total})',
    toast: 'Trophy unlocked: {name}!'
  };
}

function buildFallbackCatalog() {
  const lang = getLang();
  return {
    lockedIcon: DEFAULT_LOCKED_ICON,
    strings: defaultStrings(lang),
    trophies: DEFAULT_DEFINITIONS.map((item) => ({
      id: item.id,
      icon: item.icon,
      secret: Boolean(item.secret),
      order: item.order,
      title: item.title[lang] || item.title.en,
      desc: item.desc[lang] || item.desc.en
    }))
  };
}

function loadCatalogFromDom() {
  const fallback = buildFallbackCatalog();
  if (typeof document === 'undefined') return fallback;

  const dataEl =
    (typeof document.getElementById === 'function' && document.getElementById('tr-trophies-data')) ||
    document.querySelector?.('#tr-trophies-data') ||
    null;
  if (!dataEl || !dataEl.textContent) return fallback;

  try {
    const parsed = JSON.parse(dataEl.textContent);
    const rawList = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.trophies)
        ? parsed.trophies
        : null;

    if (!rawList || rawList.length === 0) {
      return fallback;
    }

    const lang = getLang();
    const strings = {
      ...fallback.strings,
      ...(parsed && !Array.isArray(parsed) && typeof parsed.strings === 'object' ? parsed.strings : {})
    };
    const lockedIcon =
      parsed && !Array.isArray(parsed) && typeof parsed.lockedIcon === 'string' && parsed.lockedIcon
        ? parsed.lockedIcon
        : fallback.lockedIcon;

    const trophies = rawList
      .filter((item) => item && typeof item.id === 'string' && item.id.trim().length > 0)
      .map((item, idx) => {
        const title =
          typeof item.title === 'string'
            ? item.title
            : item.title?.[lang] || item.title?.en || item.id;
        const desc =
          typeof item.desc === 'string'
            ? item.desc
            : item.desc?.[lang] || item.desc?.en || '';
        const orderNum = Number(item.order);
        return {
          id: item.id.trim(),
          icon: typeof item.icon === 'string' && item.icon ? item.icon : `/assets/img/ui/trophies/trophy-${item.id.trim()}.png`,
          secret: Boolean(item.secret),
          order: Number.isFinite(orderNum) ? orderNum : idx + 1,
          title: String(title),
          desc: String(desc)
        };
      })
      .sort((a, b) => a.order - b.order);

    return trophies.length > 0 ? { lockedIcon, strings, trophies } : fallback;
  } catch {
    return fallback;
  }
}

let catalog = buildFallbackCatalog();
let activeCleanup = null;
let unlockDepth = 0;

function getCatalog() {
  if (!catalog || !Array.isArray(catalog.trophies) || catalog.trophies.length === 0) {
    catalog = loadCatalogFromDom();
  }
  return catalog;
}

function findTrophyDef(id) {
  if (typeof id !== 'string' || !id.trim()) return null;
  const cleanId = id.trim();
  return getCatalog().trophies.find((item) => item.id === cleanId) || null;
}

function dispatchTrophyEvent(id) {
  if (typeof document === 'undefined' || typeof document.dispatchEvent !== 'function') return;
  const EventCtor =
    typeof CustomEvent === 'function'
      ? CustomEvent
      : typeof window !== 'undefined' && typeof window.CustomEvent === 'function'
        ? window.CustomEvent
        : null;
  if (EventCtor) {
    document.dispatchEvent(new EventCtor('tr:trophy', { detail: { id } }));
  }
}

function showTrophyToast(def, strings) {
  if (typeof document === 'undefined' || !document.body) return;
  const template = strings.toast || 'Trophy unlocked: {name}!';
  const message = template.replace('{name}', def.title || def.id);
  try {
    const handle = showToast(message);
    if (handle?.el) {
      handle.el.classList?.add?.('tr-toast--trophy');
      if (handle.el.dataset) {
        handle.el.dataset.trophyToast = def.id;
      } else {
        handle.el.setAttribute?.('data-trophy-toast', def.id);
      }
    }
  } catch {
    // Ignore toast errors in partial DOM test environments.
  }
}

function formatUnlockDate(iso) {
  if (!iso) return '';
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return '';
  try {
    return new Intl.DateTimeFormat(getLang(), {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    }).format(new Date(ms));
  } catch {
    return String(iso).slice(0, 10);
  }
}

function createShelfStructure(shelf, currentCatalog) {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') return;

  const { strings } = currentCatalog;

  const root = document.createElement('div');
  root.className = 'tr-trophy-shelf';
  root.setAttribute('data-trophy-shelf-root', '');

  const header = document.createElement('div');
  header.className = 'tr-trophy-shelf__header';

  const heading = document.createElement('h3');
  heading.className = 'tr-trophy-shelf__heading';
  heading.id = 'tr-trophy-shelf-heading';

  const headingIcon = document.createElement('span');
  headingIcon.className = 'tr-icon tr-icon--trophy';
  headingIcon.setAttribute('aria-hidden', 'true');

  const headingText = document.createElement('span');
  headingText.textContent = strings.heading;

  heading.appendChild(headingIcon);
  heading.appendChild(headingText);

  const countBadge = document.createElement('span');
  countBadge.className = 'tr-badge tr-badge--coin tr-trophy-shelf__count';
  countBadge.setAttribute('data-trophy-count', '');
  countBadge.setAttribute('aria-live', 'polite');

  header.appendChild(heading);
  header.appendChild(countBadge);

  const list = document.createElement('ul');
  list.className = 'tr-trophy-shelf__grid';
  list.setAttribute('data-trophy-list', '');
  list.setAttribute('aria-labelledby', 'tr-trophy-shelf-heading');

  for (const def of currentCatalog.trophies) {
    const li = document.createElement('li');
    li.className = 'tr-trophy-card is-locked';
    li.setAttribute('data-trophy-card', def.id);
    li.setAttribute('data-secret', def.secret ? 'true' : 'false');
    li.setAttribute('data-state', 'locked');

    const media = document.createElement('div');
    media.className = 'tr-trophy-card__media';

    const img = document.createElement('img');
    img.className = 'tr-trophy-card__icon tr-pixel';
    img.setAttribute('src', currentCatalog.lockedIcon);
    img.setAttribute('width', '24');
    img.setAttribute('height', '24');
    img.setAttribute('alt', '');
    img.setAttribute('aria-hidden', 'true');
    img.setAttribute('data-trophy-icon', '');
    media.appendChild(img);

    const body = document.createElement('div');
    body.className = 'tr-trophy-card__body';

    const top = document.createElement('div');
    top.className = 'tr-trophy-card__top';

    const titleEl = document.createElement('span');
    titleEl.className = 'tr-trophy-card__title';
    titleEl.setAttribute('data-trophy-title', '');

    const statusEl = document.createElement('span');
    statusEl.className = 'tr-badge tr-trophy-card__status';
    statusEl.setAttribute('data-trophy-status', '');

    top.appendChild(titleEl);
    top.appendChild(statusEl);

    const descEl = document.createElement('p');
    descEl.className = 'tr-trophy-card__desc';
    descEl.setAttribute('data-trophy-desc', '');

    const dateEl = document.createElement('p');
    dateEl.className = 'tr-trophy-card__date';
    dateEl.setAttribute('data-trophy-date', '');
    dateEl.hidden = true;

    body.appendChild(top);
    body.appendChild(descEl);
    body.appendChild(dateEl);

    li.appendChild(media);
    li.appendChild(body);
    list.appendChild(li);
  }

  root.appendChild(header);
  root.appendChild(list);

  while (shelf.firstChild) {
    const child = shelf.firstChild;
    if (child.id === 'tr-trophies-data') break;
    shelf.removeChild(child);
  }
  shelf.insertBefore(root, shelf.firstChild);
}

function updateShelfElement(shelf, currentCatalog, currentProfile) {
  if (!shelf) return;
  shelf.hidden = false;

  if (!shelf.querySelector?.('[data-trophy-list]')) {
    createShelfStructure(shelf, currentCatalog);
  }

  const { lockedIcon, strings, trophies } = currentCatalog;
  const unlockedMap = currentProfile.trophies || {};
  let unlockedCount = 0;

  for (const def of trophies) {
    const unlockedAt = unlockedMap[def.id] || null;
    const unlocked = Boolean(unlockedAt);
    if (unlocked) unlockedCount += 1;

    const card = shelf.querySelector?.(`[data-trophy-card="${def.id}"]`);
    if (!card) continue;

    card.classList?.toggle?.('is-unlocked', unlocked);
    card.classList?.toggle?.('is-locked', !unlocked);
    if (card.dataset) {
      card.dataset.state = unlocked ? 'unlocked' : 'locked';
    } else {
      card.setAttribute?.('data-state', unlocked ? 'unlocked' : 'locked');
    }

    const iconEl = card.querySelector?.('[data-trophy-icon]');
    if (iconEl) {
      iconEl.setAttribute?.('src', unlocked ? def.icon : lockedIcon);
    }

    const titleEl = card.querySelector?.('[data-trophy-title]');
    if (titleEl) {
      titleEl.textContent = !unlocked && def.secret ? strings.secret : def.title;
    }

    const statusEl = card.querySelector?.('[data-trophy-status]');
    if (statusEl) {
      statusEl.textContent = unlocked ? strings.unlocked : strings.locked;
    }

    const descEl = card.querySelector?.('[data-trophy-desc]');
    if (descEl) {
      descEl.textContent = !unlocked && def.secret ? strings.secret : def.desc;
    }

    const dateEl = card.querySelector?.('[data-trophy-date]');
    if (dateEl) {
      if (unlocked) {
        dateEl.hidden = false;
        dateEl.textContent = formatUnlockDate(unlockedAt);
      } else {
        dateEl.hidden = true;
        dateEl.textContent = '';
      }
    }
  }

  const countEl = shelf.querySelector?.('[data-trophy-count]');
  if (countEl) {
    const template = strings.count || 'Trophies ({count} / {total})';
    countEl.textContent = template
      .replace('{count}', String(unlockedCount))
      .replace('{total}', String(trophies.length));
  }
}

function renderAllShelves() {
  if (typeof document === 'undefined' || typeof document.querySelectorAll !== 'function') return;
  const shelves = document.querySelectorAll('[data-trophy-shelf]');
  if (!shelves || shelves.length === 0) return;

  const currentCatalog = getCatalog();
  const currentProfile = profile.getProfile();
  for (const shelf of shelves) {
    updateShelfElement(shelf, currentCatalog, currentProfile);
  }
}

function checkThemeHopper(theme) {
  if (!theme) return;
  const next = profile.recordTheme(theme);
  if (REQUIRED_THEMES.every((t) => next.themes?.[t] === true)) {
    unlock('theme-hopper');
  }
}

function checkCartCollector(slug) {
  if (!slug) return;
  const next = profile.recordGameSeen(slug);
  if (Object.keys(next.seen || {}).length >= CART_COLLECTOR_THRESHOLD) {
    unlock('cart-collector');
  }
}

function checkExplorer(section) {
  if (!section) return;
  const next = profile.recordSectionSeen(section);
  if (CORE_SECTIONS.every((s) => next.sections?.[s] === true)) {
    unlock('explorer');
  }
}

function isPageLevelGameSlugElement(el) {
  if (!el) return false;
  const tag = String(el.tagName || '').toUpperCase();
  if (tag === 'A' || tag === 'BUTTON') return false;
  if (typeof el.closest === 'function') {
    if (el.closest('[data-game-card], [data-library], [data-carousel-region], [data-carousel]')) {
      return false;
    }
  }
  return true;
}

function shouldImmediateFirstBoot() {
  if (typeof document === 'undefined') return false;
  const root = document.documentElement;
  const hasBootHost = Boolean(document.querySelector?.('[data-boot-host]'));
  if (!hasBootHost) return true;

  if (root?.dataset?.motion === 'reduced') return true;
  if (String(root?.dataset?.fx ?? '') === '0') return true;

  if (typeof window !== 'undefined') {
    try {
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
        return true;
      }
    } catch {
      // Ignore partial matchMedia mocks.
    }

    let forceBoot = false;
    try {
      forceBoot = new URLSearchParams(window.location?.search || '').get('boot') === '1';
    } catch {
      forceBoot = false;
    }

    if (!forceBoot) {
      try {
        if (window.sessionStorage?.getItem('tr.boot.seen') === '1') {
          return true;
        }
      } catch {
        // Storage blocked: boot overlay will run and emit tr:bootdone unless guarded.
      }
    }
  }

  return false;
}

/**
 * Unlock a trophy by id. Idempotent on already-unlocked or unknown IDs.
 * Automatically unlocks `completionist` once all 7 other trophies are earned.
 *
 * @param {string} id
 * @returns {boolean} true if newly unlocked during this call
 */
export function unlock(id) {
  const def = findTrophyDef(id);
  if (!def) return false;

  const unlockedNow = profile.unlockTrophy(def.id);
  if (!unlockedNow) return false;

  const currentCatalog = getCatalog();
  unlockDepth += 1;
  try {
    renderAllShelves();
    dispatchTrophyEvent(def.id);
    try {
      playSfx('coin');
    } catch {
      // Ignore unavailable WebAudio in headless environments.
    }
    showTrophyToast(def, currentCatalog.strings);

    if (def.id !== COMPLETIONIST_ID) {
      const currentProfile = profile.getProfile();
      const baseTrophies = currentCatalog.trophies.filter((t) => t.id !== COMPLETIONIST_ID);
      if (
        baseTrophies.length > 0 &&
        baseTrophies.every((t) => Boolean(currentProfile.trophies?.[t.id]))
      ) {
        unlock(COMPLETIONIST_ID);
      }
    }
  } finally {
    unlockDepth -= 1;
  }

  return true;
}

/**
 * Return `true` if trophy `id` is currently unlocked in the local profile.
 *
 * @param {string} id
 * @returns {boolean}
 */
export function isUnlocked(id) {
  if (typeof id !== 'string' || !id.trim()) return false;
  const current = profile.getProfile();
  return Boolean(current.trophies?.[id.trim()]);
}

/**
 * Return all 8 trophy definitions ordered by `order`, enriched with
 * `{ unlocked, unlockedAt }`.
 */
export function getAll() {
  const currentCatalog = getCatalog();
  const currentProfile = profile.getProfile();
  const unlockedMap = currentProfile.trophies || {};

  return currentCatalog.trophies.map((def) => {
    const unlockedAt = unlockedMap[def.id] || null;
    return {
      id: def.id,
      icon: def.icon,
      secret: def.secret,
      order: def.order,
      title: def.title,
      desc: def.desc,
      unlocked: Boolean(unlockedAt),
      unlockedAt
    };
  });
}

/**
 * Initialize trophy triggers, DOM hooks, and Trophy Shelf live rendering.
 *
 * @param {{ now?: Date }} [options]
 */
export function initTrophies(options = {}) {
  if (activeCleanup) {
    activeCleanup();
    activeCleanup = null;
  }

  catalog = loadCatalogFromDom();
  renderAllShelves();

  if (typeof document === 'undefined') {
    return {
      unlock,
      isUnlocked,
      getAll,
      refresh: renderAllShelves,
      destroy() {}
    };
  }

  const cleanups = [];
  let suppressNextSettingsTheme = false;

  const onBootDone = () => {
    unlock('first-boot');
  };

  const onSettings = (event) => {
    if (suppressNextSettingsTheme) {
      suppressNextSettingsTheme = false;
      return;
    }
    const theme = event?.detail?.theme || settings.get()?.theme || document.documentElement?.dataset?.theme;
    checkThemeHopper(theme);
  };

  const onKonami = () => {
    unlock('konami');
  };

  const onMinigameScore = (event) => {
    const detail = event?.detail;
    if (!detail) return;
    const score = Number(detail.score);
    const mode = detail.mode;
    if (!Number.isFinite(score) || mode === 'chill') return;
    profile.recordHiscore(detail.game || 'tamalCatch', score);
    if (score >= HIGH_SCORER_THRESHOLD) {
      unlock('high-scorer');
    }
  };

  const onSelect = (event) => {
    const slug = event?.detail?.slug;
    if (slug) {
      checkCartCollector(slug);
    }
  };

  const onDocumentClick = (event) => {
    const target = event?.target;
    if (!target || typeof target.closest !== 'function') return;

    const trophyEl = target.closest('[data-trophy]');
    if (trophyEl) {
      const id = trophyEl.dataset?.trophy || trophyEl.getAttribute?.('data-trophy');
      if (id) unlock(id);
    }

    const slugEl = target.closest('[data-game-slug]');
    if (slugEl) {
      const slug = slugEl.dataset?.gameSlug || slugEl.getAttribute?.('data-game-slug');
      if (slug) checkCartCollector(slug);
      return;
    }

    const cardEl = target.closest('[data-game-card][data-slug]');
    if (cardEl) {
      const slug = cardEl.dataset?.slug || cardEl.getAttribute?.('data-slug');
      if (slug) checkCartCollector(slug);
    }
  };

  const onTrophyEvent = () => {
    if (unlockDepth === 0) {
      renderAllShelves();
    }
  };

  const onProfileReset = () => {
    renderAllShelves();
  };

  const onSettingsReset = (event) => {
    if (event?.detail?.all !== true) return;
    suppressNextSettingsTheme = true;
    queueMicrotask(() => {
      suppressNextSettingsTheme = false;
    });
  };

  document.addEventListener('tr:bootdone', onBootDone);
  document.addEventListener('tr:settings', onSettings);
  document.addEventListener('tr:settings-reset', onSettingsReset);
  document.addEventListener('tr:konami', onKonami);
  document.addEventListener('tr:minigame-score', onMinigameScore);
  document.addEventListener('tr:select', onSelect);
  document.addEventListener('click', onDocumentClick);
  document.addEventListener('tr:trophy', onTrophyEvent);
  document.addEventListener('tr:profile-reset', onProfileReset);

  cleanups.push(() => {
    document.removeEventListener('tr:bootdone', onBootDone);
    document.removeEventListener('tr:settings', onSettings);
    document.removeEventListener('tr:settings-reset', onSettingsReset);
    document.removeEventListener('tr:konami', onKonami);
    document.removeEventListener('tr:minigame-score', onMinigameScore);
    document.removeEventListener('tr:select', onSelect);
    document.removeEventListener('click', onDocumentClick);
    document.removeEventListener('tr:trophy', onTrophyEvent);
    document.removeEventListener('tr:profile-reset', onProfileReset);
  });

  // `[data-trophy="id"]` IntersectionObserver trigger per 04 §4.5
  const trophyTargets = Array.from(document.querySelectorAll?.('[data-trophy]') || []);
  if (
    trophyTargets.length > 0 &&
    typeof window !== 'undefined' &&
    typeof window.IntersectionObserver === 'function'
  ) {
    const observer = new window.IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting || entry.intersectionRatio > 0) {
          const el = entry.target;
          const id = el?.dataset?.trophy || el?.getAttribute?.('data-trophy');
          if (id) unlock(id);
          observer.unobserve(el);
        }
      }
    }, { threshold: 0.1 });

    for (const el of trophyTargets) {
      observer.observe(el);
    }
    cleanups.push(() => observer.disconnect());
  }

  // Evaluate initial page-load trophy conditions
  if (shouldImmediateFirstBoot()) {
    unlock('first-boot');
  }

  const initialTheme = settings.get()?.theme || document.documentElement?.dataset?.theme;
  checkThemeHopper(initialTheme);

  const now = options.now instanceof Date ? options.now : new Date();
  const hour = now.getHours();
  if (hour >= 0 && hour < 5) {
    unlock('night-owl');
  }

  for (const el of document.querySelectorAll?.('[data-section]') || []) {
    const sec = el.dataset?.section || el.getAttribute?.('data-section');
    if (sec) checkExplorer(sec);
  }

  for (const el of document.querySelectorAll?.('[data-game-slug]') || []) {
    if (isPageLevelGameSlugElement(el)) {
      const slug = el.dataset?.gameSlug || el.getAttribute?.('data-game-slug');
      if (slug) checkCartCollector(slug);
    }
  }

  renderAllShelves();

  const destroy = () => {
    while (cleanups.length > 0) {
      const fn = cleanups.pop();
      fn();
    }
    if (activeCleanup === destroy) {
      activeCleanup = null;
    }
  };

  activeCleanup = destroy;

  return {
    unlock,
    isUnlocked,
    getAll,
    refresh: renderAllShelves,
    destroy
  };
}
