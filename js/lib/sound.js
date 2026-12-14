// Sound, synthesised live with the Web Audio API: no audio files needed.
// Browsers only allow sound after the visitor interacts, so everything starts
// on the first click or key press. The on/off choice is remembered.

import { store } from "./util.js";

let ctx = null, master = null, ambGain = null, noiseBuf = null, ambient = false;
let on = store.get("facility.sound", "on") === "on";
const listeners = new Set();

function ensure() {
  if (ctx) return true;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = on ? 0.9 : 0;
  master.connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } // brown noise
  return true;
}

function unlock() {
  if (!ensure()) return;
  ctx.resume?.();
  if (on) startAmbient();
  window.removeEventListener("pointerdown", unlock);
  window.removeEventListener("keydown", unlock);
}
window.addEventListener("pointerdown", unlock);
window.addEventListener("keydown", unlock);

const live = () => ctx && on && ctx.state !== "closed";

function noise(filterType, freq, q = 0.7) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = filterType;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.value = 0;
  src.connect(f).connect(g).connect(master);
  src.start();
  return { src, f, g };
}

function tone(type, freq, dur, vol, slideTo = null, delay = 0) {
  if (!live()) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function startAmbient() {
  // Pages that make their own sound (SIGNAL.EXE) switch the drone off
  if (ambient || !ctx || document.documentElement.dataset.ambient === "off") return;
  ambient = true;
  ambGain = ctx.createGain();
  ambGain.gain.value = 0;
  ambGain.gain.setTargetAtTime(1, ctx.currentTime, 2);
  ambGain.connect(master);
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 380;
  lp.connect(ambGain);
  [[55, "sine", 0.05], [82.6, "triangle", 0.018], [110.4, "sine", 0.01]].forEach(([f, type, v]) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = f;
    g.gain.value = v;
    o.connect(g).connect(lp);
    o.start();
  });
  const lfo = ctx.createOscillator();
  const depth = ctx.createGain();
  lfo.frequency.value = 0.06;
  depth.gain.value = 120;
  lfo.connect(depth).connect(lp.frequency);
  lfo.start();
  const hiss = ctx.createBufferSource();
  hiss.buffer = noiseBuf;
  hiss.loop = true;
  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = 900;
  const hg = ctx.createGain();
  hg.gain.value = 0.012;
  hiss.connect(bp).connect(hg).connect(ambGain);
  hiss.start();
}

function duckAmbient(seconds) {
  if (!ambGain) return;
  const t = ctx.currentTime;
  ambGain.gain.cancelScheduledValues(t);
  ambGain.gain.setValueAtTime(0, t);
  ambGain.gain.setTargetAtTime(1, t + seconds, 1.2);
}

export const sound = {
  get on() { return on; },
  onChange(fn) { listeners.add(fn); fn(on); },
  toggle() {
    on = !on;
    store.set("facility.sound", on ? "on" : "off");
    if (ensure()) {
      ctx.resume?.();
      master.gain.setTargetAtTime(on ? 0.9 : 0, ctx.currentTime, 0.05);
      if (on) startAmbient();
    }
    listeners.forEach((fn) => fn(on));
  },

  // Interface
  blip() { tone("square", 660, 0.05, 0.03); },
  tick() { tone("square", 1500, 0.012, 0.012); },
  notice() { tone("sine", 880, 0.12, 0.04); tone("sine", 1320, 0.16, 0.03, null, 0.08); },
  denied() { tone("square", 220, 0.09, 0.04); tone("square", 165, 0.14, 0.04, null, 0.1); },

  // Scenes
  lever() { tone("square", 190, 0.04, 0.07); tone("square", 120, 0.06, 0.07, null, 0.09); },
  thunk() { tone("sine", 110, 0.22, 0.35, 45); },
  process(n = 8) { for (let i = 0; i < n; i++) tone("square", 520 + i * 60, 0.04, 0.02, null, i * 0.12); },
  rumble(ms, peak = 0.5) {
    if (!live()) return;
    const n = noise("lowpass", 140);
    const t = ctx.currentTime, d = ms / 1000;
    n.g.gain.setValueAtTime(0.02, t);
    n.g.gain.linearRampToValueAtTime(peak, t + d);
    n.g.gain.linearRampToValueAtTime(0, t + d + 0.25);
    n.src.stop(t + d + 0.3);
    const clack = Math.max(2, Math.floor(d * 4));
    for (let i = 0; i < clack; i++) tone("square", 70, 0.03, 0.03 + (0.08 * i) / clack, null, (i / clack) * d);
  },
  screech() {
    if (!live()) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(2100, t);
    o.frequency.linearRampToValueAtTime(1500, t + 0.9);
    f.type = "bandpass";
    f.frequency.value = 2200;
    f.Q.value = 6;
    g.gain.setValueAtTime(0.05, t);
    g.gain.linearRampToValueAtTime(0, t + 0.9);
    o.connect(f).connect(g).connect(master);
    o.start(t);
    o.stop(t + 1);
  },
  crackle(ms) {
    if (!live()) return;
    const n = noise("highpass", 1400);
    const t = ctx.currentTime, d = ms / 1000;
    for (let i = 0; i < d * 30; i++) {
      const at = t + Math.random() * d;
      n.g.gain.setValueAtTime(0.06 * Math.random(), at);
      n.g.gain.setTargetAtTime(0, at + 0.01, 0.01);
    }
    n.src.stop(t + d + 0.1);
  },
  whoosh() {
    if (!live()) return;
    const n = noise("lowpass", 300);
    const t = ctx.currentTime;
    n.f.frequency.exponentialRampToValueAtTime(2400, t + 0.4);
    n.g.gain.setValueAtTime(0, t);
    n.g.gain.linearRampToValueAtTime(0.35, t + 0.35);
    n.g.gain.linearRampToValueAtTime(0, t + 0.6);
    n.src.stop(t + 0.7);
  },
  impact() {
    if (!live()) return;
    const n = noise("lowpass", 700);
    const t = ctx.currentTime;
    n.g.gain.setValueAtTime(0.9, t);
    n.g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    n.src.stop(t + 0.6);
    tone("sine", 70, 0.9, 0.8, 28);
    duckAmbient(1.6);
  }
};
