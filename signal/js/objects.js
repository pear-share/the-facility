// SIGNAL.EXE object library.
// Each object type says what it is called, what it does in plain English,
// whether it takes sound in and/or sends sound out, its controls, and how
// to build it with the Web Audio API.

export const categories = [
  { id: "source", name: "Sound sources", color: "#91D5AD" },
  { id: "effect", name: "Effects", color: "#C9D3D0" },
  { id: "rhythm", name: "Rhythm", color: "#C66D72" },
  { id: "output", name: "Output", color: "#D9D2B4" }
];

/* Value helpers ------------------------------------------------------------- */
const NOTES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
const hz = (v) => 40 * Math.pow(50, v); // slider 0–1 → 40–2000 Hz
function noteName(f) {
  const n = Math.round(12 * Math.log2(f / 440)) + 57;
  return `${NOTES[((n % 12) + 12) % 12]}${Math.floor(n / 12)}`;
}
const fmtPitch = (v) => { const f = hz(v); return `${noteName(f)} · ${Math.round(f)} Hz`; };
const fmtPct = (v) => `${Math.round(v * 100)}%`;
const muffleHz = (v) => 150 * Math.pow(120, v); // 150 Hz – 18 kHz
const echoTime = (v) => 0.05 + v * 0.95; // 0.05 – 1 s
const bpm = (v) => Math.round(40 + v * 440); // 40 – 480 BPM

// Smoothly move an AudioParam, so nothing clicks
const glide = (ctx, param, value, t = 0.02) => param.setTargetAtTime(value, ctx.currentTime, t);

/* Sound sources -------------------------------------------------------------- */
function wave(shape, loudness) {
  return (ctx, values) => {
    const osc = ctx.createOscillator();
    const out = ctx.createGain();
    osc.type = shape;
    osc.frequency.value = hz(values.pitch);
    out.gain.value = 0;
    osc.connect(out);
    osc.start();
    const level = () => (values.on ? loudness : 0);
    glide(ctx, out.gain, level(), 0.05);
    return {
      output: out,
      set(id) {
        if (id === "pitch") glide(ctx, osc.frequency, hz(values.pitch), 0.015);
        if (id === "on") glide(ctx, out.gain, level(), 0.03);
      },
      dispose() { glide(ctx, out.gain, 0, 0.01); setTimeout(() => { try { osc.stop(); } catch {} osc.disconnect(); out.disconnect(); }, 80); }
    };
  };
}

const sourceControls = (pitch) => [
  { id: "pitch", label: "Pitch", value: pitch, format: fmtPitch },
  { id: "on", label: "Sound", type: "toggle", value: true }
];

/* Library -------------------------------------------------------------------- */
export const types = {
  sine: {
    name: "Sine Wave", cat: "source", inputs: 0, outputs: 1,
    blurb: "A smooth, pure tone",
    info: "A smooth, pure tone, like a tuning fork or someone whistling. Slide Pitch to make it higher or lower.",
    controls: sourceControls(0.62),
    create: wave("sine", 0.3)
  },
  square: {
    name: "Square Wave", cat: "source", inputs: 0, outputs: 1,
    blurb: "A hollow, buzzy, retro tone",
    info: "A hollow, buzzy tone, like an old video game. It sounds rougher than a sine wave because it is full of extra, higher tones.",
    controls: sourceControls(0.45),
    create: wave("square", 0.12)
  },
  saw: {
    name: "Saw Wave", cat: "source", inputs: 0, outputs: 1,
    blurb: "A bright, sharp, brassy tone",
    info: "A bright, sharp tone, like a synthesiser in a dance track. Try it through Muffle to tame it.",
    controls: sourceControls(0.4),
    create: wave("sawtooth", 0.12)
  },

  volume: {
    name: "Volume", cat: "effect", inputs: 1, outputs: 1,
    blurb: "Louder or quieter",
    info: "Makes whatever goes through it louder or quieter. It can't go louder than the original sound, so it's always safe.",
    controls: [{ id: "level", label: "Volume", value: 0.6, format: fmtPct }],
    create(ctx, values) {
      const g = ctx.createGain();
      g.gain.value = values.level ** 2;
      return { input: g, output: g, set() { glide(ctx, g.gain, values.level ** 2); }, dispose() { g.disconnect(); } };
    }
  },
  muffle: {
    name: "Muffle", cat: "effect", inputs: 1, outputs: 1,
    blurb: "Removes high frequencies",
    info: "Takes away the high, bright parts of a sound, like hearing music through a wall or underwater. Slide Brightness down to muffle more.",
    controls: [{ id: "brightness", label: "Brightness", value: 0.45, format: (v) => `${Math.round(muffleHz(v))} Hz` }],
    create(ctx, values) {
      const f = ctx.createBiquadFilter();
      f.type = "lowpass";
      f.Q.value = 0.8;
      f.frequency.value = muffleHz(values.brightness);
      return { input: f, output: f, set() { glide(ctx, f.frequency, muffleHz(values.brightness), 0.03); }, dispose() { f.disconnect(); } };
    }
  },
  echo: {
    name: "Echo", cat: "effect", inputs: 1, outputs: 1,
    blurb: "Repeats the sound back",
    info: "Repeats the sound back to you, like shouting in a canyon. Gap sets the time between repeats; Repeats sets how long they keep going.",
    controls: [
      { id: "gap", label: "Gap", value: 0.3, format: (v) => `${echoTime(v).toFixed(2)} s` },
      { id: "repeats", label: "Repeats", value: 0.45, format: fmtPct }
    ],
    create(ctx, values) {
      const input = ctx.createGain();
      const output = ctx.createGain();
      const delay = ctx.createDelay(2);
      const feedback = ctx.createGain();
      const wet = ctx.createGain();
      delay.delayTime.value = echoTime(values.gap);
      feedback.gain.value = values.repeats * 0.85; // capped so it can never run away
      wet.gain.value = 0.6;
      input.connect(output);
      input.connect(delay);
      delay.connect(feedback).connect(delay);
      delay.connect(wet).connect(output);
      return {
        input, output,
        set(id) {
          if (id === "gap") glide(ctx, delay.delayTime, echoTime(values.gap), 0.08);
          if (id === "repeats") glide(ctx, feedback.gain, values.repeats * 0.85);
        },
        dispose() { [input, output, delay, feedback, wet].forEach((n) => n.disconnect()); }
      };
    }
  },

  pulse: {
    name: "Pulse", cat: "rhythm", inputs: 1, outputs: 1,
    blurb: "Chops sound into a beat",
    info: "Switches the sound on and off in a steady beat, turning a long tone into a rhythm. Speed sets how fast; Length sets how long each note lasts.",
    controls: [
      { id: "speed", label: "Speed", value: 0.18, format: (v) => `${bpm(v)} BPM` },
      { id: "length", label: "Length", value: 0.4, format: fmtPct }
    ],
    create(ctx, values) {
      const g = ctx.createGain();
      g.gain.value = 0;
      let next = ctx.currentTime + 0.05;
      const tick = () => {
        if (ctx.state !== "running") { next = ctx.currentTime + 0.05; return; }
        const beat = 60 / bpm(values.speed);
        if (next < ctx.currentTime) next = ctx.currentTime + 0.01;
        while (next < ctx.currentTime + 0.12) {
          const len = Math.max(0.02, beat * (0.1 + values.length * 0.85));
          g.gain.setTargetAtTime(1, next, 0.004);
          g.gain.setTargetAtTime(0, next + len, 0.012);
          next += beat;
        }
      };
      const timer = setInterval(tick, 25);
      tick();
      return { input: g, output: g, set() {}, dispose() { clearInterval(timer); g.disconnect(); } };
    }
  },

  speaker: {
    name: "Speaker", cat: "output", inputs: 1, outputs: 0,
    blurb: "Plays sound out loud",
    info: "Sends sound to your headphones or speakers. Nothing is heard unless it ends up here. You can have more than one.",
    controls: [{ id: "on", label: "Speaker", type: "toggle", value: true }],
    create(ctx, values, master) {
      const g = ctx.createGain();
      g.gain.value = values.on ? 1 : 0;
      g.connect(master);
      return { input: g, set() { glide(ctx, g.gain, values.on ? 1 : 0, 0.03); }, dispose() { g.disconnect(); } };
    }
  },
  viewer: {
    name: "Waveform Viewer", cat: "output", inputs: 1, outputs: 1,
    blurb: "Shows the shape of sound",
    info: "Draws the shape of the sound passing through it, so you can see what you hear. The sound carries on through unchanged.",
    controls: [],
    scope: true,
    create(ctx) {
      const g = ctx.createGain();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      g.connect(analyser);
      return { input: g, output: g, analyser, set() {}, dispose() { g.disconnect(); analyser.disconnect(); } };
    }
  }
};

export const order = ["sine", "square", "saw", "volume", "muffle", "echo", "pulse", "speaker", "viewer"];

// What a new workspace starts with: a sound you can hear straight away
export const starter = {
  nodes: [
    { id: "n1", type: "sine", x: 80, y: 120, values: { pitch: 0.62, on: true } },
    { id: "n2", type: "volume", x: 400, y: 140, values: { level: 0.6 } },
    { id: "n3", type: "speaker", x: 700, y: 150, values: { on: true } }
  ],
  wires: [{ from: "n1", to: "n2" }, { from: "n2", to: "n3" }]
};
