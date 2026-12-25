import { get, subscribe } from "./settings.js";
const MAX = 0.2512,
  D = typeof document < "u" ? document : null,
  W = typeof window < "u" ? window : null;
const M = ["set", "linearRampTo", "exponentialRampTo"].map(
  (s) => s + "ValueAtTime",
);
const V = {
  move: [
    0,
    0.045,
    [
      [440, 0],
      [520, 0.035, 1],
    ],
    [
      [0.35, 0.002, 1],
      [0.001, 0.045, 2],
    ],
  ],
  select: [
    0,
    0.12,
    [
      [523.25, 0],
      [783.99, 0.045],
    ],
    [
      [0.45, 0.002, 1],
      [0.4, 0.02, 1],
      [0.4, 0.08],
      [0.001, 0.12, 2],
    ],
  ],
  back: [
    1,
    0.095,
    [
      [440, 0],
      [220, 0.09, 2],
    ],
    [
      [0.5, 0.003, 1],
      [0.001, 0.095, 1],
    ],
  ],
  coin: [
    0,
    0.3,
    [
      [987.77, 0],
      [1318.51, 0.07],
    ],
    [
      [0.45, 0.002, 1],
      [0.45, 0.07],
      [0.001, 0.3, 2],
    ],
  ],
  error: [
    0,
    0.17,
    [
      [160, 0],
      [110, 0.16, 1],
    ],
    [
      [0.4, 0.003, 1],
      [0.4, 0.1],
      [0.001, 0.17, 1],
    ],
  ],
  boot: [
    0,
    0.55,
    [
      [523.25, 0],
      [659.25, 0.09],
      [783.99, 0.18],
      [1046.5, 0.27],
    ],
    [
      [0.42, 0.004, 1],
      [0.42, 0.27],
      [0.001, 0.55, 2],
    ],
    [
      [261.63, 0],
      [523.25, 0.27],
    ],
  ],
};
let ctx,
  master,
  on,
  vol = 0.6,
  ok,
  init,
  kEl,
  kAt = 0,
  cAt = 0;
const ramp = (p, s, t) => s.forEach(([v, dt, m]) => p[M[m | 0]](v, t + dt));
const resume = () => {
  if (ctx?.state === "suspended")
    try {
      ctx.resume?.()?.catch?.(() => {});
    } catch {}
};
const sync = (s) => {
  if (!s) return;
  on = !!s.sound;
  vol = Number.isFinite(+s.volume) ? Math.max(0, Math.min(1, +s.volume)) : 0;
  if (master) master.gain.value = on ? MAX * vol : 0;
};
const unlock = () => {
  if (!ok) {
    ok = 1;
    resume();
  }
};
function ac() {
  if (ctx) return ctx;
  const C = W && (W.AudioContext || W.webkitAudioContext);
  if (!C) return null;
  ctx = new C();
  master = ctx.createGain();
  master.gain.value = MAX * vol;
  const c = ctx.createDynamicsCompressor();
  c.threshold.value = -12;
  c.ratio.value = 12;
  c.attack.value = 0.002;
  c.release.value = 0.05;
  master.connect(c);
  c.connect(ctx.destination);
  return ctx;
}
function osc(type, dur, fs, dest) {
  const o = ctx.createOscillator(),
    t = ctx.currentTime;
  o.type = type ? "triangle" : "square";
  ramp(o.frequency, fs, t);
  o.connect(dest);
  o.onended = () => {
    o.disconnect();
    dest.disconnect();
  };
  o.start(t);
  o.stop(t + dur + 0.02);
}
export function play(name) {
  const s = V[name];
  if (!s || !on || vol <= 0 || !ok || !ac()) return;
  if (name === "coin") cAt = Date.now();
  resume();
  master.gain.value = MAX * vol;
  const [type, dur, fs, gs, sub] = s,
    t = ctx.currentTime,
    env = ctx.createGain();
  env.gain.setValueAtTime(0, t);
  ramp(env.gain, gs, t);
  env.connect(master);
  osc(type, dur, fs, env);
  if (sub) {
    const sg = ctx.createGain();
    sg.gain.value = 0.25;
    sg.connect(env);
    osc(1, dur, sub, sg);
  }
}
const hit = (e) => {
  const el = e?.target?.closest?.("[data-sfx]");
  return el && !el.disabled && el.getAttribute?.("aria-disabled") !== "true"
    ? el
    : null;
};
const fire = (el) => play(el.dataset?.sfx ?? el.getAttribute?.("data-sfx"));
export function initSfx() {
  if (init || !D) return;
  init = 1;
  sync(get());
  D.addEventListener("click", (e) => {
    const el = hit(e);
    if (!el) return;
    if (el === kEl && Date.now() - kAt < 400) {
      kEl = 0;
      return;
    }
    fire(el);
  });
  D.addEventListener("keydown", (e) => {
    if (
      e.repeat ||
      e.metaKey ||
      e.ctrlKey ||
      e.altKey ||
      (e.key !== "Enter" && e.key !== " ")
    )
      return;
    const el = hit(e);
    if (!el) return;
    ok = 1;
    kEl = el;
    kAt = Date.now();
    fire(el);
  });
  D.addEventListener("tr:trophy", () => Date.now() - cAt > 50 && play("coin"));
}
sync(get());
subscribe(sync);
const O = { once: true, capture: true, passive: true };
D?.addEventListener("pointerdown", unlock, O);
D?.addEventListener("keydown", unlock, O);
