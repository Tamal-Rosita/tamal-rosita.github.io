import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { register } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import yaml from 'js-yaml';

const epochLoaderSrc = `
export async function resolve(specifier, context, nextResolve) {
  if (context.parentURL && (specifier.startsWith('./') || specifier.startsWith('../'))) {
    const parentUrl = new URL(context.parentURL);
    const epoch = parentUrl.searchParams.get('epoch');
    if (epoch) {
      const target = new URL(specifier, parentUrl);
      target.searchParams.set('epoch', epoch);
      return nextResolve(target.href, context);
    }
  }
  return nextResolve(specifier, context);
}
`;
register(`data:text/javascript,${encodeURIComponent(epochLoaderSrc)}`);

let epochCounter = 0;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const profilePath = path.join(repoRoot, 'assets', 'js', 'core', 'profile.js');
const trophiesPath = path.join(repoRoot, 'assets', 'js', 'core', 'trophies.js');
const settingsPath = path.join(repoRoot, 'assets', 'js', 'core', 'settings.js');
const sfxPath = path.join(repoRoot, 'assets', 'js', 'core', 'sfx.js');
const trophiesYmlPath = path.join(repoRoot, '_data', 'trophies.yml');

// ---------------------------------------------------------------------------
// Lightweight DOM + Storage mocks (mirrors tools/test-core.mjs & test-sfx.mjs)
// ---------------------------------------------------------------------------

function createStorageMock(initial = {}) {
  const map = new Map(Object.entries(initial).map(([k, v]) => [k, String(v)]));
  return {
    get length() {
      return map.size;
    },
    key(index) {
      return Array.from(map.keys())[index] ?? null;
    },
    getItem(k) {
      return map.has(k) ? map.get(k) : null;
    },
    setItem(k, v) {
      map.set(String(k), String(v));
    },
    removeItem(k) {
      map.delete(k);
    },
    _dump() {
      return Object.fromEntries(map.entries());
    }
  };
}

class MockCustomEvent extends Event {
  constructor(type, init = {}) {
    super(type, init);
    this.detail = init.detail;
  }
}

function makeClassList(el) {
  const getSet = () => new Set(String(el._className || '').split(/\s+/).filter(Boolean));
  const sync = (set) => {
    el._className = Array.from(set).join(' ');
  };
  return {
    add(...tokens) {
      const set = getSet();
      for (const t of tokens) if (t) set.add(t);
      sync(set);
    },
    remove(...tokens) {
      const set = getSet();
      for (const t of tokens) set.delete(t);
      sync(set);
    },
    toggle(token, force) {
      const set = getSet();
      const has = set.has(token);
      const next = force !== undefined ? Boolean(force) : !has;
      if (next) set.add(token);
      else set.delete(token);
      sync(set);
      return next;
    },
    contains(token) {
      return getSet().has(token);
    }
  };
}

function camelToDataAttr(key) {
  return `data-${key.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}`;
}

function dataAttrToCamel(attr) {
  return attr.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
}

function createElement(tag, ownerDocument) {
  const attrs = new Map();
  const children = [];
  const emitter = new EventTarget();
  const el = {
    nodeType: 1,
    tagName: String(tag).toUpperCase(),
    ownerDocument,
    parentNode: null,
    children,
    _className: '',
    _textContent: '',
    hidden: false,
    get className() {
      return el._className;
    },
    set className(val) {
      el._className = String(val ?? '');
    },
    get textContent() {
      if (children.length === 0) return el._textContent;
      return children.map((c) => c.textContent).join('');
    },
    set textContent(val) {
      children.length = 0;
      el._textContent = String(val ?? '');
    },
    get id() {
      return attrs.get('id') || '';
    },
    set id(val) {
      if (val === null || val === undefined || val === '') attrs.delete('id');
      else attrs.set('id', String(val));
    },
    get firstChild() {
      return children[0] || null;
    },
    setAttribute(k, v) {
      const key = String(k);
      const val = String(v);
      attrs.set(key, val);
      if (key === 'hidden') el.hidden = true;
    },
    getAttribute(k) {
      const key = String(k);
      if (key === 'hidden') return el.hidden ? '' : null;
      return attrs.has(key) ? attrs.get(key) : null;
    },
    hasAttribute(k) {
      const key = String(k);
      if (key === 'hidden') return el.hidden;
      return attrs.has(key);
    },
    removeAttribute(k) {
      const key = String(k);
      attrs.delete(key);
      if (key === 'hidden') el.hidden = false;
    },
    appendChild(child) {
      if (child.parentNode && child.parentNode !== el) {
        child.parentNode.removeChild(child);
      }
      child.parentNode = el;
      children.push(child);
      return child;
    },
    insertBefore(child, ref) {
      if (!ref) return el.appendChild(child);
      if (child.parentNode && child.parentNode !== el) {
        child.parentNode.removeChild(child);
      }
      const idx = children.indexOf(ref);
      child.parentNode = el;
      if (idx === -1) children.push(child);
      else children.splice(idx, 0, child);
      return child;
    },
    removeChild(child) {
      const idx = children.indexOf(child);
      if (idx >= 0) {
        children.splice(idx, 1);
        child.parentNode = null;
      }
      return child;
    },
    remove() {
      el.parentNode?.removeChild(el);
    },
    addEventListener: emitter.addEventListener.bind(emitter),
    removeEventListener: emitter.removeEventListener.bind(emitter),
    dispatchEvent: emitter.dispatchEvent.bind(emitter),
    matches(selector) {
      return matchesSelector(el, selector);
    },
    closest(selector) {
      let cur = el;
      while (cur && cur.nodeType === 1) {
        if (matchesSelector(cur, selector)) return cur;
        cur = cur.parentNode;
      }
      return null;
    },
    querySelector(selector) {
      return queryAll(el, selector)[0] || null;
    },
    querySelectorAll(selector) {
      return queryAll(el, selector);
    },
    contains(other) {
      let cur = other;
      while (cur) {
        if (cur === el) return true;
        cur = cur.parentNode;
      }
      return false;
    }
  };

  el.classList = makeClassList(el);
  el.dataset = new Proxy(
    {},
    {
      get(_, prop) {
        if (typeof prop !== 'string') return undefined;
        return attrs.get(camelToDataAttr(prop));
      },
      set(_, prop, value) {
        if (typeof prop !== 'string') return false;
        attrs.set(camelToDataAttr(prop), String(value));
        return true;
      },
      deleteProperty(_, prop) {
        if (typeof prop !== 'string') return false;
        attrs.delete(camelToDataAttr(prop));
        return true;
      },
      has(_, prop) {
        if (typeof prop !== 'string') return false;
        return attrs.has(camelToDataAttr(prop));
      },
      ownKeys() {
        return Array.from(attrs.keys())
          .filter((k) => k.startsWith('data-'))
          .map(dataAttrToCamel);
      },
      getOwnPropertyDescriptor(_, prop) {
        const key = camelToDataAttr(String(prop));
        if (!attrs.has(key)) return undefined;
        return { configurable: true, enumerable: true, value: attrs.get(key) };
      }
    }
  );

  return el;
}

function matchesSingle(el, part) {
  const s = part.trim();
  if (!s) return false;

  // Handle tag + attrs/classes (e.g. a[data-game-slug], [data-game-card][data-slug])
  let rest = s;
  const tagMatch = rest.match(/^([a-zA-Z0-9_-]+)/);
  if (tagMatch && !rest.startsWith('.') && !rest.startsWith('#') && !rest.startsWith('[')) {
    if (el.tagName !== tagMatch[1].toUpperCase()) return false;
    rest = rest.slice(tagMatch[0].length);
  }

  while (rest.length > 0) {
    if (rest.startsWith('#')) {
      const m = rest.match(/^#([a-zA-Z0-9_-]+)/);
      if (!m || el.id !== m[1]) return false;
      rest = rest.slice(m[0].length);
    } else if (rest.startsWith('.')) {
      const m = rest.match(/^\.([a-zA-Z0-9_-]+)/);
      if (!m || !el.classList.contains(m[1])) return false;
      rest = rest.slice(m[0].length);
    } else if (rest.startsWith('[')) {
      const m = rest.match(/^\[([a-zA-Z0-9_-]+)(?:="([^"]*)")?\]/);
      if (!m) return false;
      const attrName = m[1];
      const expected = m[2];
      if (!el.hasAttribute(attrName)) return false;
      if (expected !== undefined && el.getAttribute(attrName) !== expected) return false;
      rest = rest.slice(m[0].length);
    } else {
      return false;
    }
  }
  return true;
}

function matchesSelector(el, selector) {
  return String(selector)
    .split(',')
    .some((part) => matchesSingle(el, part));
}

function queryAll(root, selector) {
  const results = [];
  const walk = (node) => {
    for (const child of node.children || []) {
      if (matchesSelector(child, selector)) {
        results.push(child);
      }
      walk(child);
    }
  };
  walk(root);
  return results;
}

function createDomMock({ lang = 'en', theme = 'night', motion = 'full', fx = '1' } = {}) {
  const emitter = new EventTarget();
  const doc = {
    lang,
    hidden: false,
    addEventListener: emitter.addEventListener.bind(emitter),
    removeEventListener: emitter.removeEventListener.bind(emitter),
    dispatchEvent: emitter.dispatchEvent.bind(emitter),
    createElement(tag) {
      return createElement(tag, doc);
    },
    getElementById(id) {
      return doc.documentElement.querySelector(`#${id}`);
    },
    querySelector(sel) {
      return doc.documentElement.querySelector(sel);
    },
    querySelectorAll(sel) {
      return doc.documentElement.querySelectorAll(sel);
    }
  };

  const root = createElement('html', doc);
  root.setAttribute('lang', lang);
  Object.defineProperty(root, 'lang', {
    get() {
      return root.getAttribute('lang') || 'en';
    },
    set(v) {
      root.setAttribute('lang', v);
    }
  });
  root.dataset.theme = theme;
  root.dataset.motion = motion;
  root.dataset.fx = fx;

  const head = createElement('head', doc);
  const body = createElement('body', doc);
  root.appendChild(head);
  root.appendChild(body);

  doc.documentElement = root;
  doc.head = head;
  doc.body = body;
  return doc;
}

function buildTrophiesDataScript(doc, lang = 'en') {
  const raw = yaml.load(fs.readFileSync(trophiesYmlPath, 'utf8'));
  const payload = {
    lockedIcon: '/assets/img/ui/trophies/trophy-locked.png',
    strings:
      lang === 'es'
        ? {
            heading: 'Vitrina de trofeos',
            locked: 'Bloqueado',
            unlocked: 'Desbloqueado',
            secret: '???',
            count: 'Trofeos ({count} / {total})',
            toast: '¡Trofeo desbloqueado: {name}!'
          }
        : {
            heading: 'Trophy Shelf',
            locked: 'Locked',
            unlocked: 'Unlocked',
            secret: '???',
            count: 'Trophies ({count} / {total})',
            toast: 'Trophy unlocked: {name}!'
          },
    trophies: raw.map((item) => ({
      id: item.id,
      icon: item.icon,
      secret: Boolean(item.secret),
      order: item.order,
      title: item.title[lang] || item.title.en,
      desc: item.desc[lang] || item.desc.en
    }))
  };

  const script = doc.createElement('script');
  script.id = 'tr-trophies-data';
  script.setAttribute('type', 'application/json');
  script.textContent = JSON.stringify(payload);
  return script;
}

function createMockAudio() {
  const played = [];
  class MockAudioContext {
    constructor() {
      this.currentTime = 0;
      this.state = 'running';
      this.destination = {};
      played.push(this);
    }
    resume() {
      return Promise.resolve();
    }
    createGain() {
      return {
        gain: { value: 1, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} },
        connect(d) { return d; },
        disconnect() {}
      };
    }
    createDynamicsCompressor() {
      return {
        threshold: { value: 0 },
        ratio: { value: 1 },
        attack: { value: 0 },
        release: { value: 0 },
        connect(d) { return d; }
      };
    }
    createOscillator() {
      const osc = {
        type: 'square',
        frequency: { calls: [], setValueAtTime(v, t) { osc.frequency.calls.push([v, t]); }, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} },
        connect(d) { return d; },
        disconnect() {},
        start() {},
        stop() {}
      };
      this.oscs = this.oscs || [];
      this.oscs.push(osc);
      return osc;
    }
  }
  return { MockAudioContext, played };
}

async function setupEnv({
  localInitial = {},
  sessionInitial = {},
  blockStorage = false,
  withShelf = true,
  withBootHost = false,
  lang = 'en',
  theme = 'night',
  motion = 'full',
  fx = '1',
  sound = false,
  withAudio = false
} = {}) {
  const prev = {
    window: globalThis.window,
    document: globalThis.document,
    navigator: globalThis.navigator,
    CustomEvent: globalThis.CustomEvent
  };

  const doc = createDomMock({ lang, theme, motion, fx });
  const localStorage = createStorageMock(localInitial);
  const sessionStorage = createStorageMock(sessionInitial);
  if (sound && !blockStorage && !localInitial['tr.settings.v1']) {
    localStorage.setItem('tr.settings.v1', JSON.stringify({ sound: true, volume: 0.8, theme }));
  }

  const observers = [];
  class MockIntersectionObserver {
    constructor(cb) {
      this.cb = cb;
      this.observed = new Set();
      observers.push(this);
    }
    observe(el) {
      this.observed.add(el);
    }
    unobserve(el) {
      this.observed.delete(el);
    }
    disconnect() {
      this.observed.clear();
    }
    trigger(target, isIntersecting = true) {
      this.cb([{ target, isIntersecting, intersectionRatio: isIntersecting ? 1 : 0 }]);
    }
  }

  const pendingTimers = new Set();
  const audio = createMockAudio();
  const win = {
    location: { search: '' },
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    setTimeout(fn, ms, ...args) {
      const id = globalThis.setTimeout(() => {
        pendingTimers.delete(id);
        fn(...args);
      }, ms);
      pendingTimers.add(id);
      return id;
    },
    clearTimeout(id) {
      pendingTimers.delete(id);
      globalThis.clearTimeout(id);
    },
    CustomEvent: MockCustomEvent,
    IntersectionObserver: MockIntersectionObserver
  };

  if (withAudio) {
    win.AudioContext = audio.MockAudioContext;
  }

  if (blockStorage) {
    const deny = () => {
      throw new Error('SecurityError: Storage access denied');
    };
    Object.defineProperty(win, 'localStorage', { get: deny, configurable: true });
    Object.defineProperty(win, 'sessionStorage', { get: deny, configurable: true });
  } else {
    win.localStorage = localStorage;
    win.sessionStorage = sessionStorage;
  }

  if (withBootHost) {
    const host = doc.createElement('section');
    host.setAttribute('data-boot-host', '');
    doc.body.appendChild(host);
  }

  if (withShelf) {
    const shelf = doc.createElement('section');
    shelf.setAttribute('data-trophy-shelf', '');
    shelf.appendChild(buildTrophiesDataScript(doc, lang));
    doc.body.appendChild(shelf);
  }

  globalThis.window = win;
  globalThis.document = doc;
  globalThis.navigator = { deviceMemory: 8, hardwareConcurrency: 8 };
  globalThis.CustomEvent = MockCustomEvent;

  const bust = `?epoch=${++epochCounter}`;
  const settings = await import(`${pathToFileURL(settingsPath).href}${bust}`);
  const sfx = await import(`${pathToFileURL(sfxPath).href}${bust}`);
  const profile = await import(`${pathToFileURL(profilePath).href}${bust}`);
  const trophies = await import(`${pathToFileURL(trophiesPath).href}${bust}`);

  return {
    doc,
    win,
    localStorage,
    sessionStorage,
    observers,
    audio,
    settings,
    sfx,
    profile,
    trophies,
    restore() {
      for (const id of pendingTimers) {
        globalThis.clearTimeout(id);
      }
      pendingTimers.clear();
      globalThis.window = prev.window;
      globalThis.document = prev.document;
      globalThis.navigator = prev.navigator;
      globalThis.CustomEvent = prev.CustomEvent;
    }
  };
}

// ---------------------------------------------------------------------------
// 1. _data/trophies.yml schema & icon assets verification
// ---------------------------------------------------------------------------

test('_data/trophies.yml defines all 8 trophies (A-20) with valid icons and EN/ES copy', () => {
  const list = yaml.load(fs.readFileSync(trophiesYmlPath, 'utf8'));
  assert.ok(Array.isArray(list), '_data/trophies.yml must be a YAML array');
  assert.equal(list.length, 8);

  const expectedIds = [
    'first-boot',
    'theme-hopper',
    'cart-collector',
    'night-owl',
    'konami',
    'high-scorer',
    'explorer',
    'completionist'
  ];
  assert.deepEqual(
    list.map((t) => t.id),
    expectedIds
  );

  for (let i = 0; i < list.length; i += 1) {
    const item = list[i];
    assert.equal(item.order, i + 1);
    assert.equal(item.secret, item.id === 'konami');
    assert.equal(item.icon, `/assets/img/ui/trophies/trophy-${item.id}.png`);
    assert.ok(
      fs.existsSync(path.join(repoRoot, item.icon.replace(/^\//, ''))),
      `Missing trophy icon file: ${item.icon}`
    );
    assert.equal(typeof item.title?.en, 'string');
    assert.ok(item.title.en.trim().length > 0);
    assert.equal(typeof item.title?.es, 'string');
    assert.ok(item.title.es.trim().length > 0);
    assert.equal(typeof item.desc?.en, 'string');
    assert.ok(item.desc.en.trim().length > 0);
    assert.equal(typeof item.desc?.es, 'string');
    assert.ok(item.desc.es.trim().length > 0);
  }

  assert.ok(
    fs.existsSync(path.join(repoRoot, 'assets', 'img', 'ui', 'trophies', 'trophy-locked.png')),
    'Missing trophy-locked.png'
  );
});

// ---------------------------------------------------------------------------
// 2. profile.js: session snapshot, clamping, mutators, and reset
// ---------------------------------------------------------------------------

test('profile.js captures previousVisit at session boundary, clamps future lastVisit, and increments visits once per session', async () => {
  // First-ever visit
  const firstEnv = await setupEnv();
  try {
    const p1 = firstEnv.profile.getProfile();
    assert.equal(p1.visits, 1);
    assert.equal(firstEnv.profile.getPreviousVisit(), null);
    assert.deepEqual(p1.hiscores, { tamalCatch: 0 });
    assert.deepEqual(p1.trophies, {});
    assert.equal(firstEnv.sessionStorage.getItem('tr.session.active'), '1');
  } finally {
    firstEnv.restore();
  }

  // Returning visit with future lastVisit (clock skew clamping <= Date.now())
  const futureIso = '2099-01-01T00:00:00.000Z';
  const beforeNow = Date.now();
  const returnEnv = await setupEnv({
    localInitial: {
      'tr.profile.v1': JSON.stringify({
        firstVisit: '2026-01-01T00:00:00.000Z',
        lastVisit: futureIso,
        visits: 3,
        trophies: { 'first-boot': '2026-01-01T00:00:00.000Z' },
        hiscores: { tamalCatch: 7 },
        seen: { naia: true },
        themes: { night: true },
        sections: { home: true }
      })
    }
  });

  try {
    const prev = returnEnv.profile.getPreviousVisit();
    assert.ok(prev, 'previousVisit captured');
    assert.ok(Date.parse(prev) <= Date.now(), 'previousVisit clamped <= Date.now()');
    assert.ok(Date.parse(prev) >= beforeNow - 1000);

    const p2 = returnEnv.profile.getProfile();
    assert.equal(p2.visits, 4);
    assert.ok(Date.parse(p2.lastVisit) <= Date.now());
    assert.equal(p2.hiscores.tamalCatch, 7);
    assert.equal(p2.seen.naia, true);

    // Mutators preserve highest score and idempotent trophy timestamps
    returnEnv.profile.recordHiscore('tamalCatch', 4);
    assert.equal(returnEnv.profile.getProfile().hiscores.tamalCatch, 7);
    returnEnv.profile.recordHiscore('tamalCatch', 15);
    assert.equal(returnEnv.profile.getProfile().hiscores.tamalCatch, 15);

    assert.equal(returnEnv.profile.unlockTrophy('first-boot'), false);
    assert.equal(
      returnEnv.profile.getProfile().trophies['first-boot'],
      '2026-01-01T00:00:00.000Z'
    );

    returnEnv.profile.recordTheme('auto'); // ignored until resolved
    assert.equal(returnEnv.profile.getProfile().themes.auto, undefined);
  } finally {
    returnEnv.restore();
  }

  // Intra-session navigation (session.active === '1') must NOT increment visits
  const sameSessionEnv = await setupEnv({
    localInitial: {
      'tr.profile.v1': JSON.stringify({
        firstVisit: '2026-01-01T00:00:00.000Z',
        lastVisit: '2026-12-10T12:00:00.000Z',
        visits: 4,
        trophies: {},
        hiscores: { tamalCatch: 0 },
        seen: {},
        themes: {},
        sections: {}
      })
    },
    sessionInitial: {
      'tr.session.active': '1',
      'tr.session.prevVisit': '2026-12-09T08:00:00.000Z'
    }
  });
  try {
    assert.equal(sameSessionEnv.profile.getProfile().visits, 4);
    assert.equal(sameSessionEnv.profile.getPreviousVisit(), '2026-12-09T08:00:00.000Z');
  } finally {
    sameSessionEnv.restore();
  }
});

// ---------------------------------------------------------------------------
// 3. All 8 trophy unlocks + completionist cascade + shelf DOM updates
// ---------------------------------------------------------------------------

test('trophies.js unlocks all 8 trophies via their triggers, cascades completionist, fires tr:trophy + coin + toast, and updates shelf DOM', async () => {
  const env = await setupEnv({
    withBootHost: true,
    sound: true,
    withAudio: true,
    theme: 'night',
    motion: 'full',
    fx: '1'
  });

  try {
    const trophyEvents = [];
    env.doc.addEventListener('tr:trophy', (e) => trophyEvents.push(e.detail.id));

    // Unlock WebAudio gesture gate so play('coin') creates AudioContext
    env.doc.dispatchEvent(new Event('pointerdown'));

    // Initialize at 02:30 local time -> triggers night-owl immediately, waits for tr:bootdone for first-boot
    env.trophies.initTrophies({ now: new Date(2026, 11, 12, 2, 30, 0) });

    assert.equal(env.trophies.isUnlocked('night-owl'), true);
    assert.equal(env.trophies.isUnlocked('first-boot'), false);

    // Verify secret trophy konami is masked on shelf before unlock
    const konamiCard = env.doc.querySelector('[data-trophy-card="konami"]');
    assert.equal(konamiCard.querySelector('[data-trophy-title]').textContent, '???');
    assert.equal(konamiCard.querySelector('[data-trophy-desc]').textContent, '???');
    assert.equal(
      konamiCard.querySelector('[data-trophy-icon]').getAttribute('src'),
      '/assets/img/ui/trophies/trophy-locked.png'
    );

    // 1. first-boot via tr:bootdone
    env.doc.dispatchEvent(new MockCustomEvent('tr:bootdone', { detail: { skipped: false } }));
    assert.equal(env.trophies.isUnlocked('first-boot'), true);

    // Duplicate tr:bootdone does NOT fire tr:trophy twice
    const countBeforeDup = trophyEvents.length;
    env.doc.dispatchEvent(new MockCustomEvent('tr:bootdone', { detail: { skipped: true } }));
    assert.equal(trophyEvents.length, countBeforeDup);

    // 2. theme-hopper: night already recorded -> dmg -> day
    env.settings.set({ theme: 'dmg' });
    assert.equal(env.trophies.isUnlocked('theme-hopper'), false);
    env.settings.set({ theme: 'day' });
    assert.equal(env.trophies.isUnlocked('theme-hopper'), true);

    // 3. cart-collector: >= 5 distinct game slugs via tr:select + click
    for (const slug of ['naia', 'boturini', 'spr64', 'lighter']) {
      env.doc.dispatchEvent(new MockCustomEvent('tr:select', { detail: { slug } }));
    }
    assert.equal(env.trophies.isUnlocked('cart-collector'), false);
    const slugBtn = env.doc.createElement('a');
    slugBtn.setAttribute('data-game-slug', 'chicken-flu');
    env.doc.body.appendChild(slugBtn);
    slugBtn.dispatchEvent(new Event('click', { bubbles: true }));
    // Dispatch on document since minimal DOM mock does not bubble across custom nodes
    const clickEv = new Event('click');
    Object.defineProperty(clickEv, 'target', { value: slugBtn });
    env.doc.dispatchEvent(clickEv);
    assert.equal(env.trophies.isUnlocked('cart-collector'), true);

    // 4. konami via tr:konami
    env.doc.dispatchEvent(new MockCustomEvent('tr:konami'));
    assert.equal(env.trophies.isUnlocked('konami'), true);
    assert.equal(konamiCard.querySelector('[data-trophy-title]').textContent, 'Konami Code');
    assert.equal(
      konamiCard.querySelector('[data-trophy-icon]').getAttribute('src'),
      '/assets/img/ui/trophies/trophy-konami.png'
    );
    assert.equal(konamiCard.querySelector('[data-trophy-date]').hidden, false);

    // 5. high-scorer: chill mode or score < 10 does not unlock; arcade >= 10 unlocks
    env.doc.dispatchEvent(
      new MockCustomEvent('tr:minigame-score', { detail: { game: 'tamalCatch', score: 9, mode: 'arcade' } })
    );
    env.doc.dispatchEvent(
      new MockCustomEvent('tr:minigame-score', { detail: { game: 'tamalCatch', score: 25, mode: 'chill' } })
    );
    assert.equal(env.trophies.isUnlocked('high-scorer'), false);

    env.doc.dispatchEvent(
      new MockCustomEvent('tr:minigame-score', { detail: { game: 'tamalCatch', score: 12, mode: 'arcade' } })
    );
    assert.equal(env.trophies.isUnlocked('high-scorer'), true);
    assert.equal(env.profile.getProfile().hiscores.tamalCatch, 12);

    // 6. explorer: 7th base trophy unlocks completionist automatically!
    for (const sec of ['home', 'library', 'console']) {
      env.profile.recordSectionSeen(sec);
    }
    assert.equal(env.trophies.isUnlocked('explorer'), false);
    assert.equal(env.trophies.isUnlocked('completionist'), false);

    // Simulate visiting about section via re-init on /about page
    const aboutMain = env.doc.createElement('main');
    aboutMain.setAttribute('data-section', 'about');
    env.doc.body.appendChild(aboutMain);
    env.trophies.initTrophies({ now: new Date(2026, 11, 12, 14, 0, 0) });

    assert.equal(env.trophies.isUnlocked('explorer'), true);
    assert.equal(env.trophies.isUnlocked('completionist'), true);

    assert.deepEqual(trophyEvents, [
      'night-owl',
      'first-boot',
      'theme-hopper',
      'cart-collector',
      'konami',
      'high-scorer',
      'explorer',
      'completionist'
    ]);

    // AudioContext played coin SFX and 8 role="status" toasts were emitted
    assert.equal(env.audio.played.length, 1);
    assert.equal(env.audio.played[0].oscs.length, 8);

    const toasts = env.doc.querySelectorAll('[role="status"]');
    assert.equal(toasts.length, 8);
    assert.ok(toasts.every((t) => t.classList.contains('tr-toast--trophy')));

    // Shelf displays 8 / 8 and getAll() returns all 8 unlocked
    assert.equal(env.doc.querySelector('[data-trophy-count]').textContent, 'Trophies (8 / 8)');
    const all = env.trophies.getAll();
    assert.equal(all.length, 8);
    assert.ok(all.every((item) => item.unlocked && typeof item.unlockedAt === 'string'));
  } finally {
    env.restore();
  }
});

// ---------------------------------------------------------------------------
// 4. Non-home / reduced-motion immediate first-boot & [data-trophy] & library guard
// ---------------------------------------------------------------------------

test('trophies.js unlocks first-boot immediately on non-home or reduced motion, ignores library card grid on load, and supports [data-trophy] hooks', async () => {
  const env = await setupEnv({ withBootHost: false, motion: 'full' });
  try {
    // Library page with 6 [data-game-card] items carrying [data-game-slug] links must NOT auto-unlock cart-collector
    const lib = env.doc.createElement('div');
    lib.setAttribute('data-library', '');
    lib.setAttribute('data-section', 'library');
    for (let i = 0; i < 6; i += 1) {
      const card = env.doc.createElement('article');
      card.setAttribute('data-game-card', '');
      card.setAttribute('data-slug', `game-${i}`);
      const link = env.doc.createElement('a');
      link.setAttribute('data-game-slug', `game-${i}`);
      card.appendChild(link);
      lib.appendChild(card);
    }
    env.doc.body.appendChild(lib);

    const hookEl = env.doc.createElement('div');
    hookEl.setAttribute('data-trophy', 'konami');
    env.doc.body.appendChild(hookEl);

    env.trophies.initTrophies({ now: new Date(2026, 11, 12, 12, 0, 0) });

    assert.equal(env.trophies.isUnlocked('first-boot'), true);
    assert.equal(env.trophies.isUnlocked('night-owl'), false);
    assert.equal(env.trophies.isUnlocked('cart-collector'), false);
    assert.equal(env.trophies.isUnlocked('konami'), false);

    // IntersectionObserver reveals [data-trophy="konami"]
    assert.equal(env.observers.length, 1);
    env.observers[0].trigger(hookEl, true);
    assert.equal(env.trophies.isUnlocked('konami'), true);
  } finally {
    env.restore();
  }

  // Reduced motion with boot-host still unlocks first-boot immediately
  const reducedEnv = await setupEnv({ withBootHost: true, motion: 'reduced' });
  try {
    reducedEnv.trophies.initTrophies({ now: new Date(2026, 11, 12, 15, 0, 0) });
    assert.equal(reducedEnv.trophies.isUnlocked('first-boot'), true);
  } finally {
    reducedEnv.restore();
  }
});

// ---------------------------------------------------------------------------
// 5. Blocked storage fallback (FB-8)
// ---------------------------------------------------------------------------

test('profile.js and trophies.js operate cleanly with blocked localStorage & sessionStorage (FB-8)', async () => {
  const env = await setupEnv({
    blockStorage: true,
    withBootHost: false,
    theme: 'night'
  });

  try {
    assert.doesNotThrow(() => {
      env.trophies.initTrophies({ now: new Date(2026, 11, 12, 1, 0, 0) });
    });

    assert.equal(env.profile.getPreviousVisit(), null);
    assert.equal(env.trophies.isUnlocked('first-boot'), true);
    assert.equal(env.trophies.isUnlocked('night-owl'), true);

    // Settings changes under blocked storage must NOT falsely reset the in-memory profile
    env.settings.set({ theme: 'dmg' });
    env.settings.set({ theme: 'day' });
    assert.equal(env.trophies.isUnlocked('theme-hopper'), true);
    assert.equal(env.trophies.isUnlocked('first-boot'), true);

    // Complete remaining trophies in memory
    env.doc.dispatchEvent(new MockCustomEvent('tr:konami'));
    env.doc.dispatchEvent(new MockCustomEvent('tr:minigame-score', { detail: { score: 15, mode: 'arcade' } }));
    for (const s of ['home', 'library', 'console', 'about']) env.profile.recordSectionSeen(s);
    env.trophies.unlock('explorer');
    for (let i = 0; i < 5; i += 1) env.profile.recordGameSeen(`g-${i}`);
    env.trophies.unlock('cart-collector');

    assert.equal(env.trophies.isUnlocked('completionist'), true);
    assert.equal(env.doc.querySelector('[data-trophy-count]').textContent, 'Trophies (8 / 8)');

    // settings.reset({ all: true }) still wipes in-memory profile & shelf under blocked storage
    let blockedResetEvents = 0;
    env.doc.addEventListener('tr:profile-reset', () => {
      blockedResetEvents += 1;
    });
    env.settings.reset({ all: true });
    assert.equal(blockedResetEvents, 1);
    assert.equal(env.trophies.isUnlocked('completionist'), false);
    assert.equal(env.trophies.isUnlocked('first-boot'), false);
    assert.equal(env.doc.querySelector('[data-trophy-count]').textContent, 'Trophies (0 / 8)');
  } finally {
    env.restore();
  }
});

// ---------------------------------------------------------------------------
// 6. resetProfile() and settings.reset({ all: true })
// ---------------------------------------------------------------------------

test('resetProfile() and settings.reset({ all: true }) wipe tr.profile.v1, emit tr:profile-reset, and reset shelf to 0 / 8', async () => {
  const env = await setupEnv({ withBootHost: false });
  try {
    env.trophies.initTrophies({ now: new Date(2026, 11, 12, 10, 0, 0) });
    env.trophies.unlock('konami');
    assert.equal(env.trophies.isUnlocked('first-boot'), true);
    assert.equal(env.trophies.isUnlocked('konami'), true);
    assert.equal(env.doc.querySelector('[data-trophy-count]').textContent, 'Trophies (2 / 8)');

    let resetEvents = 0;
    env.doc.addEventListener('tr:profile-reset', () => {
      resetEvents += 1;
    });

    // settings.reset({ all: false }) preserves profile
    env.settings.reset({ all: false });
    assert.equal(resetEvents, 0);
    assert.equal(env.trophies.isUnlocked('konami'), true);

    // settings.reset({ all: true }) wipes tr.profile.v1 and triggers tr:profile-reset
    env.settings.reset({ all: true });
    assert.equal(resetEvents, 1);
    assert.equal(env.localStorage.getItem('tr.profile.v1'), null);
    assert.equal(env.trophies.isUnlocked('konami'), false);
    assert.equal(env.trophies.isUnlocked('first-boot'), false);
    assert.equal(env.doc.querySelector('[data-trophy-count]').textContent, 'Trophies (0 / 8)');
    assert.equal(
      env.doc.querySelector('[data-trophy-card="konami"]').querySelector('[data-trophy-title]').textContent,
      '???'
    );

    // Re-unlock and test direct profile.resetProfile()
    env.trophies.unlock('konami');
    assert.equal(env.doc.querySelector('[data-trophy-count]').textContent, 'Trophies (1 / 8)');
    env.profile.resetProfile();
    assert.equal(resetEvents, 2);
    assert.equal(env.localStorage.getItem('tr.profile.v1'), null);
    assert.equal(env.doc.querySelector('[data-trophy-count]').textContent, 'Trophies (0 / 8)');
  } finally {
    env.restore();
  }
});

// ---------------------------------------------------------------------------
// 7. Reset ordering, theme-hopper guard, synchronous post-reset tracking, and 8/8 re-unlock
// ---------------------------------------------------------------------------

test('settings.reset({ all: true }) prevents spurious theme-hopper, keeps synchronous post-reset theme tracking, and allows full 8 / 8 re-unlock', async () => {
  const env = await setupEnv({
    withBootHost: false,
    theme: 'dmg',
    localInitial: { 'tr.settings.v1': JSON.stringify({ theme: 'dmg' }) }
  });
  try {
    env.trophies.initTrophies({ now: new Date(2026, 11, 12, 10, 0, 0) });
    env.settings.set({ theme: 'day' });
    env.settings.set({ theme: 'dmg' });
    assert.deepEqual(env.profile.getProfile().themes, { dmg: true, day: true });
    assert.equal(env.trophies.isUnlocked('theme-hopper'), false);

    let resetEvents = 0;
    let trophyEvents = 0;
    env.doc.addEventListener('tr:profile-reset', () => {
      resetEvents += 1;
    });
    env.doc.addEventListener('tr:trophy', () => {
      trophyEvents += 1;
    });

    // Resetting while current theme is dmg and 2 themes are recorded must NOT unlock theme-hopper via night default
    env.settings.reset({ all: true });
    assert.equal(resetEvents, 1);
    assert.equal(trophyEvents, 0);
    assert.equal(env.settings.get().theme, 'night');
    assert.equal(env.trophies.isUnlocked('theme-hopper'), false);
    assert.equal(env.localStorage.getItem('tr.profile.v1'), null);
    assert.deepEqual(env.profile.getProfile().themes, {});
    assert.equal(env.doc.querySelector('[data-trophy-count]').textContent, 'Trophies (0 / 8)');

    // Synchronous theme switch right after settings.reset({ all: true }) still records dmg
    env.settings.set({ theme: 'dmg' });
    assert.equal(env.profile.getProfile().themes.dmg, true);

    // Synchronous theme switch right after direct profile.resetProfile() still records dmg
    env.profile.resetProfile();
    assert.equal(resetEvents, 2);
    assert.deepEqual(env.profile.getProfile().themes, {});
    env.settings.set({ theme: 'dmg' });
    assert.equal(env.profile.getProfile().themes.dmg, true);

    // Reset again, re-unlock all 7 base trophies -> cascades to completionist (8 / 8), then reset back to 0 / 8
    env.settings.reset({ all: true });
    assert.equal(resetEvents, 3);
    assert.equal(env.doc.querySelector('[data-trophy-count]').textContent, 'Trophies (0 / 8)');

    for (const id of [
      'first-boot',
      'theme-hopper',
      'cart-collector',
      'night-owl',
      'konami',
      'high-scorer',
      'explorer'
    ]) {
      env.trophies.unlock(id);
    }
    assert.equal(env.trophies.isUnlocked('completionist'), true);
    assert.equal(env.doc.querySelector('[data-trophy-count]').textContent, 'Trophies (8 / 8)');

    const beforeFinalReset = resetEvents;
    env.settings.reset({ all: true });
    assert.equal(resetEvents - beforeFinalReset, 1);
    assert.equal(env.trophies.isUnlocked('completionist'), false);
    assert.equal(env.localStorage.getItem('tr.profile.v1'), null);
    assert.equal(env.doc.querySelector('[data-trophy-count]').textContent, 'Trophies (0 / 8)');
  } finally {
    env.restore();
  }
});
