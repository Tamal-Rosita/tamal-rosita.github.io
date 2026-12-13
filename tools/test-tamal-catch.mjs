import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { register } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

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
const htmlIncludePath = path.join(repoRoot, '_includes', 'components', 'tamal-catch.html');
const cssPath = path.join(repoRoot, 'assets', 'css', 'components', 'tamal-catch.css');
const gameJsPath = path.join(repoRoot, 'assets', 'js', 'games', 'tamal-catch.js');
const settingsPath = path.join(repoRoot, 'assets', 'js', 'core', 'settings.js');
const profilePath = path.join(repoRoot, 'assets', 'js', 'core', 'profile.js');
const trophiesPath = path.join(repoRoot, 'assets', 'js', 'core', 'trophies.js');
const sfxPath = path.join(repoRoot, 'assets', 'js', 'core', 'sfx.js');

// ---------------------------------------------------------------------------
// Minimal DOM, Canvas 2D, Storage, rAF, Audio mocks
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

function createCanvas2dContextMock() {
  const calls = [];
  return {
    calls,
    imageSmoothingEnabled: true,
    fillStyle: '#000',
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    clearRect(...args) {
      calls.push(['clearRect', ...args]);
    },
    fillRect(...args) {
      calls.push(['fillRect', ...args, this.fillStyle]);
    },
    drawImage(...args) {
      calls.push(['drawImage', ...args.slice(1)]);
    },
    fillText(...args) {
      calls.push(['fillText', ...args]);
    }
  };
}

function createElement(tag, ownerDocument) {
  const attrs = new Map();
  const children = [];
  const emitter = new EventTarget();
  const upper = String(tag).toUpperCase();
  const ctx2d = upper === 'CANVAS' ? createCanvas2dContextMock() : null;

  const el = {
    nodeType: 1,
    tagName: upper,
    ownerDocument,
    parentNode: null,
    children,
    _className: '',
    _textContent: '',
    hidden: false,
    disabled: false,
    tabIndex: -1,
    open: false,
    get isConnected() {
      let cur = el;
      while (cur) {
        if (cur === ownerDocument.documentElement) return true;
        cur = cur.parentNode;
      }
      return false;
    },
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
      if (!val) attrs.delete('id');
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
      if (key === 'disabled') el.disabled = true;
      if (key === 'open') el.open = true;
    },
    getAttribute(k) {
      const key = String(k);
      if (key === 'hidden') return el.hidden ? '' : null;
      if (key === 'disabled') return el.disabled ? '' : null;
      if (key === 'open') return el.open ? '' : null;
      return attrs.has(key) ? attrs.get(key) : null;
    },
    hasAttribute(k) {
      const key = String(k);
      if (key === 'hidden') return el.hidden;
      if (key === 'disabled') return el.disabled;
      if (key === 'open') return el.open;
      return attrs.has(key);
    },
    removeAttribute(k) {
      const key = String(k);
      attrs.delete(key);
      if (key === 'hidden') el.hidden = false;
      if (key === 'disabled') el.disabled = false;
      if (key === 'open') el.open = false;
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
    focus() {
      ownerDocument.activeElement = el;
    },
    getClientRects() {
      return el.hidden ? [] : [{ width: 48, height: 48 }];
    },
    getBoundingClientRect() {
      return { left: 0, top: 0, right: 320, bottom: 288, width: 320, height: 288 };
    },
    addEventListener: emitter.addEventListener.bind(emitter),
    removeEventListener: emitter.removeEventListener.bind(emitter),
    dispatchEvent(event) {
      return emitter.dispatchEvent(event);
    },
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

  if (upper === 'CANVAS') {
    el.width = 160;
    el.height = 144;
    el.getContext = (type) => (type === '2d' ? ctx2d : null);
    el._ctx2d = ctx2d;
  }

  if (upper === 'DIALOG') {
    el.showModal = () => {
      el.open = true;
      el.setAttribute('open', '');
    };
    el.close = () => {
      if (!el.open && !el.hasAttribute('open')) return;
      el.open = false;
      el.removeAttribute('open');
      el.dispatchEvent(new Event('close'));
    };
  }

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
  let rest = part.trim();
  if (!rest) return false;

  const tagMatch = rest.match(/^([a-zA-Z0-9_-]+)/);
  if (tagMatch && !rest.startsWith('.') && !rest.startsWith('#') && !rest.startsWith('[')) {
    if (el.tagName !== tagMatch[1].toUpperCase()) return false;
    rest = rest.slice(tagMatch[0].length);
  }

  while (rest.length > 0) {
    if (rest.startsWith(':not(')) {
      const endIdx = rest.indexOf(')');
      if (endIdx === -1) return false;
      const inner = rest.slice(5, endIdx);
      if (inner === ':disabled' && el.disabled) return false;
      if (inner === '[tabindex="-1"]' && el.getAttribute('tabindex') === '-1') return false;
      rest = rest.slice(endIdx + 1);
    } else if (rest.startsWith('#')) {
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
    activeElement: null,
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
  doc.activeElement = body;
  return doc;
}

const THEME_TOKENS = {
  night: {
    '--tr-bg-deep': '#150E28',
    '--tr-surface': '#27183A',
    '--tr-ink-50': '#FEFEFC',
    '--tr-text': '#FEFEFC',
    '--tr-border': '#402563',
    '--tr-accent': '#E78889',
    '--tr-accent-2': '#D19574',
    '--tr-coin-400': '#E2E6F3',
    '--tr-coin': '#E2E6F3',
    '--tr-ok-400': '#8BAC0F',
    '--tr-ok': '#8BAC0F'
  },
  dmg: {
    '--tr-bg-deep': '#0F380F',
    '--tr-surface': '#0F380F',
    '--tr-ink-50': '#FEFEFC',
    '--tr-text': '#9BBC0F',
    '--tr-border': '#8BAC0F',
    '--tr-accent': '#9BBC0F',
    '--tr-accent-2': '#8BAC0F',
    '--tr-coin-400': '#E2E6F3',
    '--tr-coin': '#9BBC0F',
    '--tr-ok-400': '#8BAC0F',
    '--tr-ok': '#8BAC0F'
  },
  day: {
    '--tr-bg-deep': '#E5D9C8',
    '--tr-surface': '#EADFD0',
    '--tr-ink-50': '#FEFEFC',
    '--tr-text': '#2A1A33',
    '--tr-border': '#8C7760',
    '--tr-accent': '#9A3F58',
    '--tr-accent-2': '#7A4626',
    '--tr-coin-400': '#E2E6F3',
    '--tr-coin': '#4A526B',
    '--tr-ok-400': '#8BAC0F',
    '--tr-ok': '#3B5E08'
  }
};

function createAudioMock() {
  const cues = [];
  class MockAudioContext {
    constructor() {
      this.currentTime = 0;
      this.state = 'running';
      this.destination = {};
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
        frequency: {
          setValueAtTime(v) { cues.push(v); },
          linearRampToValueAtTime() {},
          exponentialRampToValueAtTime() {}
        },
        connect(d) { return d; },
        disconnect() {},
        start() {},
        stop() {}
      };
      return osc;
    }
  }
  return { MockAudioContext, cues };
}

async function setupEnv({
  lang = 'en',
  theme = 'night',
  motion = 'full',
  prefersReducedMotion = false,
  sound = false,
  localInitial = {}
} = {}) {
  const prev = {
    window: globalThis.window,
    document: globalThis.document,
    navigator: globalThis.navigator,
    CustomEvent: globalThis.CustomEvent,
    requestAnimationFrame: globalThis.requestAnimationFrame,
    cancelAnimationFrame: globalThis.cancelAnimationFrame,
    performance: globalThis.performance
  };

  const doc = createDomMock({ lang, theme, motion, fx: '1' });
  const localStorage = createStorageMock(localInitial);
  const sessionStorage = createStorageMock();
  if (sound && !localInitial['tr.settings.v1']) {
    localStorage.setItem('tr.settings.v1', JSON.stringify({ sound: true, volume: 0.7, theme, motion }));
  }

  const winEmitter = new EventTarget();
  const rafQueue = new Map();
  const pendingTimers = new Set();
  let nextRafId = 1;
  let nowMs = 1000;
  const audio = createAudioMock();

  const win = {
    location: { search: '' },
    localStorage,
    sessionStorage,
    CustomEvent: MockCustomEvent,
    AudioContext: audio.MockAudioContext,
    addEventListener: winEmitter.addEventListener.bind(winEmitter),
    removeEventListener: winEmitter.removeEventListener.bind(winEmitter),
    dispatchEvent: winEmitter.dispatchEvent.bind(winEmitter),
    matchMedia(q) {
      const matches = q.includes('prefers-reduced-motion') ? prefersReducedMotion : false;
      return { matches, addEventListener() {}, removeEventListener() {} };
    },
    getComputedStyle(el) {
      const activeTheme = el?.dataset?.theme || 'night';
      const tokens = THEME_TOKENS[activeTheme] || THEME_TOKENS.night;
      return {
        getPropertyValue(name) {
          return tokens[name] || '';
        }
      };
    },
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
    }
  };

  const raf = (cb) => {
    const id = nextRafId++;
    rafQueue.set(id, cb);
    return id;
  };
  const cancelRaf = (id) => {
    rafQueue.delete(id);
  };

  globalThis.window = win;
  globalThis.document = doc;
  globalThis.navigator = { deviceMemory: 8, hardwareConcurrency: 8 };
  globalThis.CustomEvent = MockCustomEvent;
  globalThis.requestAnimationFrame = raf;
  globalThis.cancelAnimationFrame = cancelRaf;
  globalThis.performance = { now: () => nowMs };

  const bust = `?epoch=${++epochCounter}`;
  const settings = await import(`${pathToFileURL(settingsPath).href}${bust}`);
  const sfx = await import(`${pathToFileURL(sfxPath).href}${bust}`);
  const profile = await import(`${pathToFileURL(profilePath).href}${bust}`);
  const trophies = await import(`${pathToFileURL(trophiesPath).href}${bust}`);
  const game = await import(`${pathToFileURL(gameJsPath).href}${bust}`);

  return {
    doc,
    win,
    localStorage,
    sessionStorage,
    audio,
    rafQueue,
    advanceRaf(dtMs) {
      nowMs += dtMs;
      const entries = Array.from(rafQueue.entries());
      rafQueue.clear();
      for (const [, cb] of entries) {
        cb(nowMs);
      }
    },
    settings,
    sfx,
    profile,
    trophies,
    game,
    restore() {
      for (const id of pendingTimers) {
        globalThis.clearTimeout(id);
      }
      pendingTimers.clear();
      globalThis.window = prev.window;
      globalThis.document = prev.document;
      globalThis.navigator = prev.navigator;
      globalThis.CustomEvent = prev.CustomEvent;
      globalThis.requestAnimationFrame = prev.requestAnimationFrame;
      globalThis.cancelAnimationFrame = prev.cancelAnimationFrame;
      globalThis.performance = prev.performance;
    }
  };
}

// ---------------------------------------------------------------------------
// 1. Markup & CSS contract checks
// ---------------------------------------------------------------------------

test('tamal-catch.html and tamal-catch.css satisfy TR-G2 markup and layout contracts', () => {
  const html = fs.readFileSync(htmlIncludePath, 'utf8');
  const css = fs.readFileSync(cssPath, 'utf8');

  assert.match(html, /<dialog[^>]*class="[^"]*tr-dialog[^"]*tr-minigame-dialog[^"]*"[^>]*data-minigame-dialog[^>]*aria-labelledby="tr-minigame-title"/);
  assert.match(html, /data-minigame-mode="arcade"/);
  assert.match(html, /data-minigame-mode="chill"/);
  assert.match(html, /data-minigame-close/);
  assert.match(html, /data-minigame-score/);
  assert.match(html, /data-minigame-best/);
  assert.match(html, /data-minigame-time/);
  assert.match(html, /data-minigame-pause/);
  assert.match(html, /data-minigame-status[^>]*aria-live="polite"/);
  assert.match(html, /<canvas[^>]*class="[^"]*tr-pixel[^"]*"[^>]*width="160"[^>]*height="144"[^>]*data-minigame-canvas/);
  assert.match(html, /data-minigame-left/);
  assert.match(html, /data-minigame-flip/);
  assert.match(html, /data-minigame-right/);
  assert.match(html, /data-minigame-skip/);

  assert.match(css, /@layer components\s*\{/);
  assert.doesNotMatch(css, /^#[a-zA-Z]/m, 'No ID selectors in CSS');
  assert.match(css, /\.tr-minigame__close\s*\{[^}]*min-width:\s*44px;[^}]*min-height:\s*44px;/s);
  assert.match(css, /\.tr-minigame__tapbar\s*\{[^}]*min-height:\s*48px;/s);
  assert.match(css, /\.tr-minigame__canvas\s*\{[^}]*aspect-ratio:\s*10\s*\/\s*9;/s);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(css, /html\[data-motion="reduced"\]/);
  assert.match(css, /forced-colors:\s*active/);
});

// ---------------------------------------------------------------------------
// 2. Theme-reactive 160x144 canvas & tr:settings refresh
// ---------------------------------------------------------------------------

test('160x144 canvas disables imageSmoothingEnabled, reads theme tokens, and refreshes on tr:settings', async () => {
  const env = await setupEnv({ theme: 'night' });
  try {
    const host = env.doc.createElement('div');
    env.doc.body.appendChild(host);
    const ctrl = env.game.mountTamalCatch(host);

    assert.equal(ctrl.canvas.width, 160);
    assert.equal(ctrl.canvas.height, 144);
    assert.equal(ctrl.canvas._ctx2d.imageSmoothingEnabled, false);

    let pal = ctrl.getState().palette;
    assert.equal(pal.bgDeep, '#150E28');
    assert.equal(pal.surface, '#27183A');
    assert.equal(pal.ink50, '#FEFEFC');
    assert.equal(pal.accent, '#E78889');
    assert.equal(pal.accent2, '#D19574');
    assert.equal(pal.coin400, '#E2E6F3');
    assert.equal(pal.ok400, '#8BAC0F');

    // Switch theme via settings store -> dispatches tr:settings
    env.settings.set({ theme: 'dmg' });
    pal = ctrl.getState().palette;
    assert.equal(pal.theme, 'dmg');
    assert.equal(pal.bgDeep, '#0F380F');
    assert.equal(pal.accent, '#9BBC0F');

    ctrl.destroy();
  } finally {
    env.restore();
  }
});

// ---------------------------------------------------------------------------
// 3. Arcade 30s difficulty curve, scoring, high score & tr:minigame-score
// ---------------------------------------------------------------------------

test('Arcade 30s phases ramp at 10s & 20s, clamp chile penalty >= 0, save hiscore, and unlock high-scorer', async () => {
  const env = await setupEnv({ theme: 'night' });
  try {
    env.trophies.initTrophies();

    const p1 = env.game.getPhaseConfig(0, 'arcade');
    assert.equal(p1.phase, 1);
    assert.equal(p1.spawnInterval, 0.95);
    assert.equal(p1.minSpeed, 42);
    assert.equal(p1.maxSpeed, 52);
    assert.equal(p1.maxItems, 2);
    assert.equal(p1.goldenChance, 0);
    assert.equal(p1.chileChance, 0);

    const p2 = env.game.getPhaseConfig(10, 'arcade');
    assert.equal(p2.phase, 2);
    assert.equal(p2.spawnInterval, 0.7);
    assert.equal(p2.minSpeed, 55);
    assert.equal(p2.maxSpeed, 72);
    assert.equal(p2.maxItems, 3);
    assert.ok(p2.goldenChance > 0);
    assert.ok(p2.chileChance > 0);

    const p3 = env.game.getPhaseConfig(20, 'arcade');
    assert.equal(p3.phase, 3);
    assert.equal(p3.spawnInterval, 0.48);
    assert.equal(p3.minSpeed, 75);
    assert.equal(p3.maxSpeed, 96);
    assert.equal(p3.maxItems, 4);

    const host = env.doc.createElement('div');
    env.doc.body.appendChild(host);
    const ctrl = env.game.mountTamalCatch(host, { random: () => 0.5 });

    const scoreEvents = [];
    env.doc.addEventListener('tr:minigame-score', (e) => scoreEvents.push(e.detail));

    ctrl.start();
    assert.equal(ctrl.getState().phase, 'playing');

    // Chile hit at score 0 clamps >= 0 and does not end the clock
    ctrl.spawnTestItem({ kind: 'chile', x: ctrl.getState().plateLeft + 10, y: 120, speed: 60 });
    ctrl.step(0.2);
    assert.equal(ctrl.getState().score, 0);
    assert.equal(ctrl.getState().phase, 'playing');

    // Catch 4 golden tamales (+12 pts total)
    for (let i = 0; i < 4; i += 1) {
      ctrl.spawnTestItem({ kind: 'goldenTamal', x: ctrl.getState().plateLeft + 10, y: 120, speed: 60 });
      ctrl.step(0.15);
    }
    assert.ok(ctrl.getState().score >= 12);

    // Finish remaining Arcade 30s clock
    ctrl.step(30);
    const finalState = ctrl.getState();
    assert.equal(finalState.phase, 'gameover');
    assert.equal(finalState.timeLeft, 0);
    assert.ok(finalState.best >= 12);

    assert.equal(scoreEvents.length, 1);
    assert.equal(scoreEvents[0].game, 'tamalCatch');
    assert.equal(scoreEvents[0].mode, 'arcade');
    assert.ok(scoreEvents[0].score >= 12);
    assert.equal(scoreEvents[0].best, finalState.best);

    assert.equal(env.profile.getProfile().hiscores.tamalCatch, finalState.best);
    assert.equal(env.trophies.isUnlocked('high-scorer'), true);

    ctrl.destroy();
  } finally {
    env.restore();
  }
});

// ---------------------------------------------------------------------------
// 4. Fixed-timestep 60 Hz accumulator clamps frameDt <= 0.05s
// ---------------------------------------------------------------------------

test('fixed-timestep loop clamps frameDt <= 0.05s on large frame spikes', async () => {
  const env = await setupEnv();
  try {
    const host = env.doc.createElement('div');
    env.doc.body.appendChild(host);
    const ctrl = env.game.mountTamalCatch(host);

    ctrl.start();
    assert.equal(ctrl.getState().elapsed, 0);

    // Simulate a 500ms frame stall -> clamped to 0.05s = 3 fixed 1/60s ticks
    env.advanceRaf(500);
    const elapsed = ctrl.getState().elapsed;
    assert.ok(Math.abs(elapsed - 3 * (1 / 60)) < 1e-6, `Expected 0.05s elapsed, got ${elapsed}`);

    ctrl.destroy();
  } finally {
    env.restore();
  }
});

// ---------------------------------------------------------------------------
// 5. Chill Mode: untimed (∞) and zero chile hazards
// ---------------------------------------------------------------------------

test('Chill Mode runs untimed (∞) with zero chile hazards and steady 40 px/s speed', async () => {
  const env = await setupEnv();
  try {
    const chillCfg = env.game.getPhaseConfig(25, 'chill');
    assert.equal(chillCfg.chileChance, 0);
    assert.equal(chillCfg.minSpeed, 40);
    assert.equal(chillCfg.maxSpeed, 40);
    assert.equal(chillCfg.spawnInterval, 1.1);
    assert.equal(chillCfg.maxItems, 2);

    const host = env.doc.createElement('div');
    env.doc.body.appendChild(host);
    // random() = 0.01 would always spawn chile if chileChance > 0
    const ctrl = env.game.mountTamalCatch(host, { random: () => 0.01 });

    ctrl.setMode('chill');
    const timeEl = host.querySelector('[data-minigame-time]');
    assert.equal(timeEl.textContent, '∞');

    ctrl.start();
    ctrl.step(40); // longer than 30s!

    const state = ctrl.getState();
    assert.equal(state.phase, 'playing', 'Chill Mode never times out');
    assert.equal(state.timeLeft, Infinity);
    assert.equal(timeEl.textContent, '∞');
    assert.ok(state.items.every((item) => item.kind !== 'chile'), 'Zero chile hazards in Chill Mode');

    ctrl.destroy();
  } finally {
    env.restore();
  }
});

// ---------------------------------------------------------------------------
// 6. One-button Space control & [8, 152] wall bounce
// ---------------------------------------------------------------------------

test('one-button Space control starts, flips direction, and bounces cleanly at [8, 152]', async () => {
  const env = await setupEnv();
  try {
    const host = env.doc.createElement('div');
    env.doc.body.appendChild(host);
    const ctrl = env.game.mountTamalCatch(host);

    const canvas = ctrl.canvas;
    const spaceEvent = new Event('keydown', { bubbles: true, cancelable: true });
    spaceEvent.key = ' ';
    Object.defineProperty(spaceEvent, 'target', { value: canvas });

    // First Space starts in one-button auto-glide mode (moving +1 from x=62)
    ctrl.root.dispatchEvent(spaceEvent);
    let state = ctrl.getState();
    assert.equal(state.phase, 'playing');
    assert.equal(state.autoGlide, true);
    assert.equal(state.oneButtonDir, 1);

    // Step 0.6s (66px right -> hits right wall 152 at 0.49s and bounces to -1)
    ctrl.step(0.6);
    state = ctrl.getState();
    assert.ok(state.plateLeft >= 8 && state.plateRight <= 152, 'Plate remains strictly inside [8, 152]');
    assert.equal(state.oneButtonDir, -1, 'Bounced off right wall 152');

    // Second Space flips direction back to +1
    const flipEvent = new Event('keydown', { bubbles: true, cancelable: true });
    flipEvent.key = ' ';
    Object.defineProperty(flipEvent, 'target', { value: canvas });
    ctrl.root.dispatchEvent(flipEvent);
    assert.equal(ctrl.getState().oneButtonDir, 1);

    // Flip to -1 and step 1.1s left -> hits left wall 8 and bounces back to +1
    ctrl.root.dispatchEvent(flipEvent);
    assert.equal(ctrl.getState().oneButtonDir, -1);
    ctrl.step(1.1);
    state = ctrl.getState();
    assert.ok(state.plateLeft >= 8 && state.plateRight <= 152);
    assert.equal(state.oneButtonDir, 1, 'Bounced off left wall 8');

    ctrl.destroy();
  } finally {
    env.restore();
  }
});

// ---------------------------------------------------------------------------
// 7. Visibility & blur auto-pause without losing state
// ---------------------------------------------------------------------------

test('document.hidden visibilitychange and window blur pause active game and preserve state', async () => {
  const env = await setupEnv();
  try {
    const host = env.doc.createElement('div');
    env.doc.body.appendChild(host);
    const ctrl = env.game.mountTamalCatch(host);

    ctrl.start();
    ctrl.spawnTestItem({ kind: 'tamal', x: ctrl.getState().plateLeft + 10, y: 120, speed: 60 });
    ctrl.step(0.2);
    const scoreBeforePause = ctrl.getState().score;
    const timeBeforePause = ctrl.getState().timeLeft;
    assert.ok(scoreBeforePause >= 1);

    // Tab hidden -> immediate pause & rAF cancelled
    env.doc.hidden = true;
    env.doc.dispatchEvent(new Event('visibilitychange'));
    assert.equal(ctrl.getState().phase, 'paused');
    assert.equal(env.rafQueue.size, 0);
    assert.equal(host.querySelector('[data-minigame-status]').textContent, 'PAUSED');

    // Advancing while paused does not alter clock or score
    ctrl.step(5);
    assert.equal(ctrl.getState().timeLeft, timeBeforePause);
    assert.equal(ctrl.getState().score, scoreBeforePause);

    // Unhide does NOT auto-resume; must resume manually
    env.doc.hidden = false;
    env.doc.dispatchEvent(new Event('visibilitychange'));
    assert.equal(ctrl.getState().phase, 'paused');

    ctrl.resume();
    assert.equal(ctrl.getState().phase, 'playing');

    // Window blur pauses immediately too
    env.win.dispatchEvent(new Event('blur'));
    assert.equal(ctrl.getState().phase, 'paused');

    ctrl.destroy();
  } finally {
    env.restore();
  }
});

// ---------------------------------------------------------------------------
// 8. Reduced-motion 5-row discrete LCD Game & Watch mode (450 ms ticks)
// ---------------------------------------------------------------------------

test('reduced motion steps items down 5 discrete LCD rows every 450 ms and defaults to Chill Mode', async () => {
  const env = await setupEnv({ motion: 'reduced', prefersReducedMotion: true });
  try {
    const host = env.doc.createElement('div');
    env.doc.body.appendChild(host);
    const ctrl = env.game.mountTamalCatch(host, { random: () => 0.45 });

    assert.equal(ctrl.getState().reducedMotion, true);
    assert.equal(ctrl.getState().mode, 'chill');

    ctrl.start();
    let item = ctrl.getState().items[0];
    assert.equal(item.row, 0);
    assert.equal(item.y, env.game.GAME_CONSTANTS.LCD_ROWS_Y[0]);

    // Before 450ms -> zero continuous scroll movement
    ctrl.step(0.3);
    item = ctrl.getState().items[0];
    assert.equal(item.row, 0);
    assert.equal(item.y, env.game.GAME_CONSTANTS.LCD_ROWS_Y[0]);

    // Cross 450ms -> jumps cleanly to row 1
    ctrl.step(0.16);
    item = ctrl.getState().items[0];
    assert.equal(item.row, 1);
    assert.equal(item.y, env.game.GAME_CONSTANTS.LCD_ROWS_Y[1]);

    // Step through remaining rows (2, 3, 4 -> caught on row 5!)
    ctrl.step(0.45 * 4);
    assert.ok(ctrl.getState().score >= 1, 'Item caught after stepping through 5 discrete LCD rows');

    ctrl.destroy();
  } finally {
    env.restore();
  }
});

// ---------------------------------------------------------------------------
// 9. Dialog launch, focus return on Skip/Esc, and launcher delegation
// ---------------------------------------------------------------------------

test('initTamalCatchLauncher opens dialog on click and restores caller focus on Skip / Esc', async () => {
  const env = await setupEnv();
  try {
    const trigger = env.doc.createElement('button');
    trigger.setAttribute('data-game-launch', 'tamal-catch');
    env.doc.body.appendChild(trigger);
    trigger.focus();

    const cleanup = env.game.initTamalCatchLauncher();

    const clickEv = new Event('click', { cancelable: true });
    Object.defineProperty(clickEv, 'target', { value: trigger });
    env.doc.dispatchEvent(clickEv);

    const dialog = env.doc.querySelector('[data-minigame-dialog]');
    assert.ok(dialog, 'Dialog created and mounted');
    assert.equal(dialog.open, true);
    assert.notEqual(env.doc.activeElement, trigger, 'Focus moved inside dialog');

    // Click Skip -> closes dialog and restores focus to trigger
    const skipBtn = dialog.querySelector('[data-minigame-skip]');
    skipBtn.dispatchEvent(new Event('click'));
    assert.equal(dialog.open, false);
    assert.equal(env.doc.activeElement, trigger, 'Focus returned to launcher button on Skip');

    // Re-open and close via native dialog Esc / close path
    env.game.openTamalCatchDialog(trigger);
    assert.equal(dialog.open, true);
    dialog.close();
    assert.equal(dialog.open, false);
    assert.equal(env.doc.activeElement, trigger, 'Focus returned to launcher button on dialog close');

    // Also verify Escape key fallback when dialog.close is absent
    env.game.openTamalCatchDialog(trigger);
    assert.equal(dialog.open, true);
    const savedClose = dialog.close;
    dialog.close = undefined;
    const escEv = new Event('keydown', { cancelable: true });
    escEv.key = 'Escape';
    dialog.dispatchEvent(escEv);
    dialog.close = savedClose;
    assert.equal(dialog.open, false);
    assert.equal(env.doc.activeElement, trigger, 'Focus returned to launcher button on Esc fallback');

    cleanup();
  } finally {
    env.restore();
  }
});
