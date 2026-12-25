import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const sfxPath = path.join(repoRoot, "assets", "js", "core", "sfx.js");

function createStorageMock(initial = {}) {
  const map = new Map(Object.entries(initial).map(([k, v]) => [k, String(v)]));
  return {
    get length() {
      return map.size;
    },
    key: (i) => Array.from(map.keys())[i] ?? null,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(String(k), String(v)),
    removeItem: (k) => map.delete(k),
  };
}

function createAudioParam(initial = 0) {
  const calls = [];
  let val = initial;
  return {
    get value() {
      return val;
    },
    set value(v) {
      val = v;
      calls.push({ op: "value", v });
    },
    calls,
    setValueAtTime(v, t) {
      val = v;
      calls.push({ op: "setValueAtTime", v, t });
    },
    linearRampToValueAtTime(v, t) {
      val = v;
      calls.push({ op: "linearRampToValueAtTime", v, t });
    },
    exponentialRampToValueAtTime(v, t) {
      val = v;
      calls.push({ op: "exponentialRampToValueAtTime", v, t });
    },
  };
}

function createAudioMock({ state = "running", rejectResume = false } = {}) {
  const instances = [];

  class MockAudioContext {
    constructor() {
      this.currentTime = 10;
      this.state = state;
      this.destination = { kind: "destination" };
      this.gains = [];
      this.oscillators = [];
      this.compressors = [];
      this.resumeCalls = 0;
      instances.push(this);
    }

    resume() {
      this.resumeCalls += 1;
      if (rejectResume) return Promise.reject(new Error("NotAllowedError"));
      this.state = "running";
      return Promise.resolve();
    }

    createGain() {
      const connections = [];
      const node = {
        kind: "gain",
        gain: createAudioParam(1),
        connections,
        disconnected: 0,
        connect(dest) {
          connections.push(dest);
          return dest;
        },
        disconnect() {
          this.disconnected += 1;
        },
      };
      this.gains.push(node);
      return node;
    }

    createDynamicsCompressor() {
      const connections = [];
      const node = {
        kind: "compressor",
        threshold: createAudioParam(-24),
        ratio: createAudioParam(12),
        attack: createAudioParam(0.003),
        release: createAudioParam(0.25),
        connections,
        connect(dest) {
          connections.push(dest);
          return dest;
        },
      };
      this.compressors.push(node);
      return node;
    }

    createOscillator() {
      const connections = [];
      const node = {
        kind: "oscillator",
        type: "sine",
        frequency: createAudioParam(440),
        connections,
        startedAt: null,
        stoppedAt: null,
        onended: null,
        disconnected: 0,
        connect(dest) {
          connections.push(dest);
          return dest;
        },
        disconnect() {
          this.disconnected += 1;
        },
        start(t) {
          this.startedAt = t;
        },
        stop(t) {
          this.stoppedAt = t;
        },
      };
      this.oscillators.push(node);
      return node;
    }
  }

  return { MockAudioContext, instances };
}

function createDocMock() {
  const emitter = new EventTarget();
  const recordedListeners = [];
  return {
    documentElement: { dataset: {}, classList: { add() {}, remove() {} } },
    recordedListeners,
    addEventListener(type, fn, opts) {
      recordedListeners.push({ type, opts });
      emitter.addEventListener(type, fn, opts);
    },
    removeEventListener: emitter.removeEventListener.bind(emitter),
    dispatchEvent: emitter.dispatchEvent.bind(emitter),
  };
}

class MockCustomEvent extends Event {
  constructor(type, init = {}) {
    super(type, init);
    this.detail = init.detail;
  }
}

async function setupEnv({
  stored = {},
  audioMode = "AudioContext",
  audioState = "running",
  rejectResume = false,
} = {}) {
  const prev = {
    window: globalThis.window,
    document: globalThis.document,
    navigator: globalThis.navigator,
    CustomEvent: globalThis.CustomEvent,
  };

  const audio = createAudioMock({ state: audioState, rejectResume });
  const doc = createDocMock();
  const localStorage = createStorageMock(
    Object.keys(stored).length
      ? { "tr.settings.v1": JSON.stringify(stored) }
      : {},
  );

  const win = {
    location: { search: "" },
    localStorage,
    sessionStorage: createStorageMock(),
    matchMedia: () => ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    }),
    CustomEvent: MockCustomEvent,
  };
  if (audioMode === "AudioContext") win.AudioContext = audio.MockAudioContext;
  else if (audioMode === "webkitAudioContext")
    win.webkitAudioContext = audio.MockAudioContext;

  globalThis.window = win;
  globalThis.document = doc;
  globalThis.navigator = { deviceMemory: 8, hardwareConcurrency: 8 };
  globalThis.CustomEvent = MockCustomEvent;

  const bust = `?t=${Math.random()}`;
  const settings = await import(
    `${pathToFileURL(path.join(repoRoot, "assets/js/core/settings.js")).href}${bust}`
  );
  const sfx = await import(`${pathToFileURL(sfxPath).href}${bust}`);

  return {
    settings,
    sfx,
    audio,
    doc,
    win,
    restore() {
      globalThis.window = prev.window;
      globalThis.document = prev.document;
      globalThis.navigator = prev.navigator;
      globalThis.CustomEvent = prev.CustomEvent;
    },
  };
}

function makeTarget({ sfxName, disabled = false, ariaDisabled = null } = {}) {
  const el = {
    disabled,
    dataset: sfxName !== undefined ? { sfx: sfxName } : {},
    getAttribute(attr) {
      if (attr === "data-sfx") return sfxName ?? null;
      if (attr === "aria-disabled") return ariaDisabled;
      return null;
    },
    closest(sel) {
      return sel === "[data-sfx]" && sfxName !== undefined ? el : null;
    },
  };
  return el;
}

function dispatchOnDoc(doc, type, props = {}) {
  const ev = new Event(type, { bubbles: true, cancelable: true });
  for (const [k, v] of Object.entries(props)) {
    Object.defineProperty(ev, k, { value: v, configurable: true });
  }
  doc.dispatchEvent(ev);
}

// ---------------------------------------------------------------------------
// 1. Module budget & zero external audio files
// ---------------------------------------------------------------------------

test("sfx.js stays <= 3072 B uncompressed, < 1536 B gzipped, with zero external audio assets", () => {
  const buf = fs.readFileSync(sfxPath);
  const gz = zlib.gzipSync(buf, { level: 9 });
  assert.ok(
    buf.byteLength <= 3072,
    `Expected sfx.js <= 3072 B, got ${buf.byteLength} B`,
  );
  assert.ok(
    gz.byteLength < 1536,
    `Expected sfx.js gzip < 1536 B, got ${gz.byteLength} B`,
  );

  const src = buf.toString("utf8");
  assert.equal(
    /\.(mp3|ogg|wav|m4a)/i.test(src),
    false,
    "sfx.js must not reference external audio files",
  );

  const audioDir = path.join(repoRoot, "assets", "audio");
  if (fs.existsSync(audioDir)) {
    const files = fs
      .readdirSync(audioDir)
      .filter((f) => /\.(mp3|ogg|wav|m4a)$/i.test(f));
    assert.deepEqual(files, [], "assets/audio/ must not contain SFX files");
  }
});

// ---------------------------------------------------------------------------
// 2. Pre-gesture & sound-off gating
// ---------------------------------------------------------------------------

test("initial load (sound: false) and pre-gesture play() create 0 AudioContexts and throw 0 errors", async () => {
  const env = await setupEnv();
  try {
    assert.equal(env.audio.instances.length, 0);

    // Registers once+capture gesture listeners on pointerdown and keydown
    const gestureRegs = env.doc.recordedListeners.filter(
      (l) => l.type === "pointerdown" || l.type === "keydown",
    );
    assert.equal(gestureRegs.length, 2);
    for (const reg of gestureRegs) {
      assert.equal(reg.opts?.once, true);
      assert.equal(reg.opts?.capture, true);
    }

    // Play before gesture with sound=false
    env.sfx.play("select");
    assert.equal(env.audio.instances.length, 0);

    // Enable sound=true, still before gesture -> 0 AudioContexts
    env.settings.set({ sound: true, volume: 1 });
    env.sfx.play("select");
    assert.equal(env.audio.instances.length, 0);

    // Trigger gesture while sound=false -> still 0 AudioContexts until sound=true + play
    env.settings.set({ sound: false });
    dispatchOnDoc(env.doc, "pointerdown");
    env.sfx.play("select");
    assert.equal(env.audio.instances.length, 0);
  } finally {
    env.restore();
  }
});

test("unknown sound names, volume <= 0, and missing AudioContext safely no-op", async () => {
  const env = await setupEnv({ stored: { sound: true, volume: 0.8 } });
  try {
    dispatchOnDoc(env.doc, "keydown", { key: "Enter" });

    env.sfx.play("not-a-sound");
    env.sfx.play("");
    env.sfx.play(null);
    assert.equal(env.audio.instances.length, 0);

    env.settings.set({ volume: 0 });
    env.sfx.play("move");
    assert.equal(env.audio.instances.length, 0);
  } finally {
    env.restore();
  }

  const noAudio = await setupEnv({
    stored: { sound: true, volume: 1 },
    audioMode: "none",
  });
  try {
    dispatchOnDoc(noAudio.doc, "pointerdown");
    assert.doesNotThrow(() => noAudio.sfx.play("coin"));
  } finally {
    noAudio.restore();
  }
});

// ---------------------------------------------------------------------------
// 3. Master Gain (-12 dBFS cap), Compressor, webkitAudioContext, suspended resume
// ---------------------------------------------------------------------------

test("master gain <= 0.252 at volume=1, scales at volume=0.5, routes through safety compressor, and resumes suspended context", async () => {
  const env = await setupEnv({
    stored: { sound: true, volume: 1 },
    audioMode: "webkitAudioContext",
    audioState: "suspended",
    rejectResume: true,
  });

  try {
    dispatchOnDoc(env.doc, "pointerdown");
    env.sfx.play("move");

    assert.equal(env.audio.instances.length, 1);
    const ctx = env.audio.instances[0];
    assert.equal(ctx.resumeCalls, 1);

    const masterGain = ctx.gains[0];
    const compressor = ctx.compressors[0];
    assert.ok(masterGain, "master GainNode created");
    assert.ok(compressor, "DynamicsCompressorNode created");

    assert.ok(
      masterGain.gain.value <= 0.252,
      `Expected <= 0.252, got ${masterGain.gain.value}`,
    );
    assert.ok(Math.abs(masterGain.gain.value - 0.2512) < 1e-6);

    assert.equal(compressor.threshold.value, -12);
    assert.equal(compressor.ratio.value, 12);
    assert.equal(compressor.attack.value, 0.002);
    assert.equal(compressor.release.value, 0.05);
    assert.equal(masterGain.connections[0], compressor);
    assert.equal(compressor.connections[0], ctx.destination);

    // Proportional scaling at volume = 0.5
    env.settings.set({ volume: 0.5 });
    assert.ok(Math.abs(masterGain.gain.value - 0.1256) < 1e-6);

    // Sound off mutes master gain and blocks new voices
    const oscCountBefore = ctx.oscillators.length;
    env.settings.set({ sound: false });
    assert.equal(masterGain.gain.value, 0);
    env.sfx.play("select");
    assert.equal(ctx.oscillators.length, oscCountBefore);
  } finally {
    env.restore();
  }
});

// ---------------------------------------------------------------------------
// 4. Exact synthesis specs for all 6 cues & node cleanup on onended
// ---------------------------------------------------------------------------

function approx(actual, expected, eps = 1e-6) {
  assert.ok(
    Math.abs(actual - expected) <= eps,
    `Expected ${actual} ≈ ${expected}`,
  );
}

test("all 6 cues synthesize exact waveforms, frequencies, envelopes, durations, and clean up on onended", async () => {
  const env = await setupEnv({ stored: { sound: true, volume: 0.8 } });
  try {
    dispatchOnDoc(env.doc, "pointerdown");

    // move (45 ms)
    env.sfx.play("move");
    const ctx = env.audio.instances[0];
    const t = ctx.currentTime;
    {
      const osc = ctx.oscillators.at(-1);
      const envGain = ctx.gains.at(-1);
      assert.equal(osc.type, "square");
      assert.deepEqual(osc.frequency.calls, [
        { op: "setValueAtTime", v: 440, t },
        { op: "linearRampToValueAtTime", v: 520, t: t + 0.035 },
      ]);
      assert.deepEqual(envGain.gain.calls, [
        { op: "setValueAtTime", v: 0, t },
        { op: "linearRampToValueAtTime", v: 0.35, t: t + 0.002 },
        { op: "exponentialRampToValueAtTime", v: 0.001, t: t + 0.045 },
      ]);
      assert.equal(osc.startedAt, t);
      approx(osc.stoppedAt, t + 0.045 + 0.02);
      osc.onended();
      assert.equal(osc.disconnected, 1);
      assert.equal(envGain.disconnected, 1);
    }

    // select (120 ms)
    env.sfx.play("select");
    {
      const osc = ctx.oscillators.at(-1);
      const envGain = ctx.gains.at(-1);
      assert.equal(osc.type, "square");
      assert.deepEqual(osc.frequency.calls, [
        { op: "setValueAtTime", v: 523.25, t },
        { op: "setValueAtTime", v: 783.99, t: t + 0.045 },
      ]);
      assert.equal(envGain.gain.calls[0].v, 0);
      assert.equal(envGain.gain.calls[1].v, 0.45);
      approx(envGain.gain.calls[1].t, t + 0.002);
      assert.ok(envGain.gain.calls.some((c) => c.v === 0.4));
      assert.equal(
        envGain.gain.calls.at(-1).op,
        "exponentialRampToValueAtTime",
      );
      assert.equal(envGain.gain.calls.at(-1).v, 0.001);
      approx(envGain.gain.calls.at(-1).t, t + 0.12);
      approx(osc.stoppedAt, t + 0.12 + 0.02);
    }

    // back (95 ms)
    env.sfx.play("back");
    {
      const osc = ctx.oscillators.at(-1);
      const envGain = ctx.gains.at(-1);
      assert.equal(osc.type, "triangle");
      assert.deepEqual(osc.frequency.calls, [
        { op: "setValueAtTime", v: 440, t },
        { op: "exponentialRampToValueAtTime", v: 220, t: t + 0.09 },
      ]);
      assert.deepEqual(envGain.gain.calls, [
        { op: "setValueAtTime", v: 0, t },
        { op: "linearRampToValueAtTime", v: 0.5, t: t + 0.003 },
        { op: "linearRampToValueAtTime", v: 0.001, t: t + 0.095 },
      ]);
      approx(osc.stoppedAt, t + 0.095 + 0.02);
    }

    // coin (300 ms)
    env.sfx.play("coin");
    {
      const osc = ctx.oscillators.at(-1);
      const envGain = ctx.gains.at(-1);
      assert.equal(osc.type, "square");
      assert.deepEqual(osc.frequency.calls, [
        { op: "setValueAtTime", v: 987.77, t },
        { op: "setValueAtTime", v: 1318.51, t: t + 0.07 },
      ]);
      assert.deepEqual(envGain.gain.calls, [
        { op: "setValueAtTime", v: 0, t },
        { op: "linearRampToValueAtTime", v: 0.45, t: t + 0.002 },
        { op: "setValueAtTime", v: 0.45, t: t + 0.07 },
        { op: "exponentialRampToValueAtTime", v: 0.001, t: t + 0.3 },
      ]);
      approx(osc.stoppedAt, t + 0.3 + 0.02);
    }

    // error (170 ms)
    env.sfx.play("error");
    {
      const osc = ctx.oscillators.at(-1);
      const envGain = ctx.gains.at(-1);
      assert.equal(osc.type, "square");
      assert.deepEqual(osc.frequency.calls, [
        { op: "setValueAtTime", v: 160, t },
        { op: "linearRampToValueAtTime", v: 110, t: t + 0.16 },
      ]);
      assert.deepEqual(envGain.gain.calls, [
        { op: "setValueAtTime", v: 0, t },
        { op: "linearRampToValueAtTime", v: 0.4, t: t + 0.003 },
        { op: "setValueAtTime", v: 0.4, t: t + 0.1 },
        { op: "linearRampToValueAtTime", v: 0.001, t: t + 0.17 },
      ]);
      approx(osc.stoppedAt, t + 0.17 + 0.02);
    }

    // boot (550 ms: square arpeggio + triangle sub-voice at 0.25 relative gain)
    const oscBeforeBoot = ctx.oscillators.length;
    env.sfx.play("boot");
    assert.equal(ctx.oscillators.length, oscBeforeBoot + 2);
    {
      const mainOsc = ctx.oscillators[oscBeforeBoot];
      const subOsc = ctx.oscillators[oscBeforeBoot + 1];
      const envGain = ctx.gains.at(-2);
      const subGain = ctx.gains.at(-1);

      assert.equal(mainOsc.type, "square");
      assert.deepEqual(mainOsc.frequency.calls, [
        { op: "setValueAtTime", v: 523.25, t },
        { op: "setValueAtTime", v: 659.25, t: t + 0.09 },
        { op: "setValueAtTime", v: 783.99, t: t + 0.18 },
        { op: "setValueAtTime", v: 1046.5, t: t + 0.27 },
      ]);
      assert.equal(subOsc.type, "triangle");
      assert.deepEqual(subOsc.frequency.calls, [
        { op: "setValueAtTime", v: 261.63, t },
        { op: "setValueAtTime", v: 523.25, t: t + 0.27 },
      ]);
      assert.equal(subGain.gain.value, 0.25);
      assert.equal(subGain.connections[0], envGain);
      assert.deepEqual(envGain.gain.calls, [
        { op: "setValueAtTime", v: 0, t },
        { op: "linearRampToValueAtTime", v: 0.42, t: t + 0.004 },
        { op: "setValueAtTime", v: 0.42, t: t + 0.27 },
        { op: "exponentialRampToValueAtTime", v: 0.001, t: t + 0.55 },
      ]);
      approx(mainOsc.stoppedAt, t + 0.55 + 0.02);
      approx(subOsc.stoppedAt, t + 0.55 + 0.02);

      mainOsc.onended();
      subOsc.onended();
      assert.equal(mainOsc.disconnected, 1);
      assert.equal(envGain.disconnected, 1);
      assert.equal(subOsc.disconnected, 1);
      assert.equal(subGain.disconnected, 1);
    }
  } finally {
    env.restore();
  }
});

// ---------------------------------------------------------------------------
// 5. initSfx() delegated [data-sfx], tr:trophy, and idempotent guard
// ---------------------------------------------------------------------------

test("initSfx() wires delegated click/keydown [data-sfx] and tr:trophy, guarded against duplicate init", async () => {
  const env = await setupEnv({ stored: { sound: true, volume: 0.6 } });
  try {
    env.sfx.initSfx();
    env.sfx.initSfx(); // must be idempotent

    // Unlock via pointerdown
    dispatchOnDoc(env.doc, "pointerdown");

    const btn = makeTarget({ sfxName: "back" });
    dispatchOnDoc(env.doc, "click", { target: btn });
    const ctx = env.audio.instances[0];
    assert.equal(ctx.oscillators.length, 1);
    assert.equal(ctx.oscillators[0].type, "triangle"); // 'back'

    // Disabled / aria-disabled elements are ignored
    dispatchOnDoc(env.doc, "click", {
      target: makeTarget({ sfxName: "select", disabled: true }),
    });
    dispatchOnDoc(env.doc, "click", {
      target: makeTarget({ sfxName: "select", ariaDisabled: "true" }),
    });
    assert.equal(ctx.oscillators.length, 1);

    // Keydown Enter on [data-sfx] plays once, and immediate synthetic click does not double-play
    const keyBtn = makeTarget({ sfxName: "move" });
    dispatchOnDoc(env.doc, "keydown", { key: "Enter", target: keyBtn });
    assert.equal(ctx.oscillators.length, 2);
    dispatchOnDoc(env.doc, "click", { target: keyBtn });
    assert.equal(ctx.oscillators.length, 2);

    // Non-activation or repeated keydown does not trigger
    dispatchOnDoc(env.doc, "keydown", {
      key: "Enter",
      repeat: true,
      target: keyBtn,
    });
    dispatchOnDoc(env.doc, "keydown", { key: "Tab", target: keyBtn });
    assert.equal(ctx.oscillators.length, 2);

    // Spacebar also activates [data-sfx]
    const spaceBtn = makeTarget({ sfxName: "select" });
    dispatchOnDoc(env.doc, "keydown", { key: " ", target: spaceBtn });
    assert.equal(ctx.oscillators.length, 3);

    // tr:trophy triggers coin exactly once
    env.doc.dispatchEvent(
      new MockCustomEvent("tr:trophy", { detail: { id: "first-boot" } }),
    );
    assert.equal(ctx.oscillators.length, 4);
    assert.equal(ctx.oscillators[3].frequency.calls[0].v, 987.77); // 'coin'
  } finally {
    env.restore();
  }
});
