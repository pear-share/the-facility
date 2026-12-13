// Pixel-art scenes for each MORAL.EXE case, 240 × 150.
//
// Every case moves through the same phases:
//   idle      waiting for a decision
//   approach  the first choice plays out up to the point of no return
//   paused    the simulation holds while the new information appears
//   outcome   the final choice plays out
//   after     what is left
//
// st = { phase, pt (ms into phase), choice (first), final, preview (hovered option), leverSince }
// Each scene also lists how long its phases last and which sounds play when.

import { C, rng, quad } from "../../js/pixel/paint.js";
import { drawMoral, J, mainLine, leftLine, rightLine } from "../../js/pixel/scenes.js";

const F = { fire: "#D98A4E", fireDim: "#6B3A26", fireDeep: "#2A1A14", ember: "#8A3B2E" };
const W = 240, H = 150;
const clamp = (x) => Math.max(0, Math.min(1, x));
const easeOut = (x) => 1 - (1 - x) ** 3;
const easeIn = (x) => x * x;
const decided = (st) => (st.phase === "outcome" || st.phase === "after" ? st.final : null);
const revealed = (st) => ["paused", "outcome", "after"].includes(st.phase);
// The option the player is hovering, before they commit
const tentative = (st) => (st.preview != null && (st.phase === "idle" || st.phase === "paused") ? st.preview : null);

function person(p, x, y, body, head = body) {
  p.rect(x, y - 9, 2, 2, head);
  p.rect(x - 1, y - 7, 4, 4, body);
  p.rect(x - 1, y - 3, 1, 3, body);
  p.rect(x + 2, y - 3, 1, 3, body);
}

// Cut to black, then dissolve back. Returns true while fully black.
function blackout(p, ms) {
  if (ms < 0) return false;
  if (ms < 750) { p.rect(0, 0, W, H, "#000"); return true; }
  if (ms < 1150) { p.dither(0, 0, W, H, "#000"); return false; }
  return false;
}

/* 01 The junction ---------------------------------------------------------- */

function along(pts, u) {
  const f = clamp(u) * (pts.length - 1);
  const i = Math.min(pts.length - 2, Math.floor(f)), r = f - i;
  return { x: pts[i].x + (pts[i + 1].x - pts[i].x) * r, y: pts[i].y + (pts[i + 1].y - pts[i].y) * r };
}

function trolley(p, x, y, t) {
  const s = 0.8 + ((y - 47) / 103) * 3.4;
  const w = Math.round(10 * s), h = Math.round(7 * s), u = Math.max(1, Math.round(s));
  const x0 = Math.round(x - w / 2), y0 = Math.round(y - h);
  for (let k = 1; k <= Math.round(16 * s); k++) { const hw = 2 * s + k * 0.55; p.dither(x - hw, y + k, hw * 2, 1, C.lampDim); }
  p.rect(x0, y0, w, h, C.wall);
  p.rect(x0, y0, w, u, C.steel);
  p.rect(x0 + u, y0 + 2 * u, w - 2 * u, u, C.line);
  const on = Math.floor(t / 90) % 13 !== 0;
  const hl = Math.max(1, Math.round(s * 0.8));
  p.rect(x0 + u, y - hl - u, hl, hl, on ? C.lamp : C.dim);
  p.rect(x0 + w - u - hl, y - hl - u, hl, hl, on ? C.lamp : C.dim);
  p.rect(x0, y - 1, w, 1, C.line);
}

const HIT = 1500; // ms into the outcome when the trolley arrives

function doomed(p, side, t) {
  if (Math.floor(t / 260) % 2) return;
  const at = side === "left"
    ? quad(J, { x: 108, y: 116 }, { x: 28, y: 158 }, 0.66)
    : quad(J, { x: 132, y: 116 }, { x: 212, y: 158 }, 0.66);
  const x = Math.round(at.x) + (side === "left" ? -2 : 1), y = Math.round(at.y) - (side === "left" ? 22 : 16);
  p.rect(x - 2, y, 5, 1, C.red);
  p.rect(x - 1, y + 1, 3, 1, C.red);
  p.px(x, y + 2, C.red);
}

function junction(p, t, st) {
  const tent = tentative(st);
  const pick = tent ?? st.final ?? st.choice;
  const pulled = pick === 0;
  let pos = null, hide = null, dark = -1;

  if (st.phase === "idle") pos = along(mainLine, 0);
  else if (st.phase === "approach") pos = along(mainLine, easeOut(clamp(st.pt / 2800)) * 0.94);
  else if (st.phase === "paused") {
    pos = along(mainLine, 0.94);
    pos.y += Math.floor(t / 160) % 2 ? 0 : 0.4;
  } else if (st.phase === "outcome") {
    const branch = st.final === 0 ? rightLine : leftLine;
    if (st.pt < HIT) {
      const u = easeIn(clamp(st.pt / HIT));
      pos = u < 0.06 ? along(mainLine, 0.94 + u) : along(branch, (u - 0.06) / 0.94 * 0.6);
    } else {
      dark = st.pt - HIT;
      hide = st.final === 0 ? "right" : "left";
    }
  } else if (st.phase === "after") hide = st.final === 0 ? "right" : "left";

  drawMoral(p, t, { hover: pulled, since: st.leverSince ?? 9999, noTrolley: true, hide });
  if (tent != null) doomed(p, tent === 0 ? "right" : "left", t);
  if (pos) trolley(p, pos.x, pos.y, t);
  blackout(p, dark);
}

/* 02 The fire --------------------------------------------------------------- */

function fire(p, t, st) {
  const { rect, dither, line } = p;
  rect(0, 0, W, H, "#12191E");
  for (let y = 0; y < 30; y++) { const s = (30 - y) * 1.4; rect(70 - s, y, 100 + s * 2, 1, C.v0); }
  for (let y = 100; y < H; y++) { const s = (y - 100) * 1.4; rect(70 - s, y, 100 + s * 2, 1, "#0E1317"); }
  line(70, 30, 28, 0, C.line); line(170, 30, 212, 0, C.line);
  line(70, 100, 0, 149, C.line); line(170, 100, 240, 149, C.line);
  rect(70, 30, 100, 70, C.wall);
  rect(70, 30, 100, 1, C.line); rect(70, 99, 100, 1, C.line);
  for (let i = 0; i < 3; i++) { line(56 - i * 18, 20 - i * 12, 56 - i * 18, 110 + i * 12, "#1A2228"); line(184 + i * 18, 20 - i * 12, 184 + i * 18, 110 + i * 12, "#1A2228"); }

  const fin = decided(st);
  const lost = fin == null ? -1 : 1 - fin;
  const flareMs = st.phase === "outcome" ? st.pt : st.phase === "after" ? 99999 : -1;
  const flick = (o) => (Math.floor(t / 90 + o) % 5 === 0 ? F.fireDim : F.fire);
  const doors = [{ x: 80, n: 5 }, { x: 132, n: 1 }];

  const target = tentative(st) ?? ((st.phase === "approach" || st.phase === "paused") ? st.choice : null);
  doors.forEach((d, i) => {
    const near = target === i;
    rect(d.x - 2, 48, 32, 2, near ? C.dim : C.line);
    rect(d.x - 2, 48, 2, 52, near ? C.dim : C.line);
    rect(d.x + 28, 48, 2, 52, near ? C.dim : C.line);

    if (fin === i) {
      // the door you opened
      rect(d.x, 50, 28, 49, F.fireDeep);
      dither(d.x, 50, 28, 49, F.fireDim, Math.floor(t / 120));
      rect(d.x, 90, 28, 9, F.fireDim);
      const out = clamp((flareMs - 200) / 1200);
      const offs = d.n === 5 ? [3, 8, 13, 18, 23] : [13];
      offs.forEach((o, k) => person(p, d.x + o + (o - 13) * out * 0.6, 97 + Math.round(out * (14 + (k % 2) * 3)), out > 0.3 ? C.dim : C.v0, out > 0.3 ? C.pale : C.v0));
    } else if (lost === i && flareMs > 1300) {
      // the door nobody opened
      rect(d.x, 50, 28, 49, "#0A0C0D");
      for (let k = 0; k < 18; k++) { const r = rng(k + 3); p.px(d.x + r() * 28, 50 + r() * 49, Math.floor(t / 300 + k) % 3 ? F.ember : "#0A0C0D"); }
    } else {
      rect(d.x, 50, 28, 49, "#0D1216");
      rect(d.x + 22, 74, 3, 2, C.steel);
      const grow = lost === i ? clamp(flareMs / 1300) : 0;
      const threatened = fin == null && target != null && target !== i;
      const hgt = 1 + Math.round(grow * 10) + (threatened ? 2 + (Math.floor(t / 120) % 2) : 0);
      rect(d.x, 99 - hgt, 28, hgt, flick(i * 2));
      if (grow > 0) { rect(d.x - 2, 50 + (1 - grow) * 48, 2, grow * 48, F.fireDim); rect(d.x + 28, 50 + (1 - grow) * 48, 2, grow * 48, F.fireDim); }
      dither(d.x - 4, 100, 36, 3 + grow * 6, F.fireDeep);
    }
  });

  // smoke thickens once you are committed
  const thick = st.phase === "idle" ? 14 : st.phase === "after" ? 10 : 26;
  const r = rng(3);
  for (let k = 0; k < thick; k++) {
    const x = ((r() * W + t / (40 + k * 6)) % (W + 40)) - 20, y = 6 + r() * (st.phase === "idle" ? 30 : 44);
    dither(x, y, 18 + r() * 16, 3, "#1F272C");
  }
  line(120, 0, 120, 12, C.line);
  rect(116, 12, 8, 2, C.steel);
  if (Math.floor(t / 150) % 7 !== 0) dither(112, 14, 16, 4, C.lampDim);

  if (st.phase === "outcome") blackout(p, st.pt - 1300);
}

/* 03 The erasure ------------------------------------------------------------- */

function erasure(p, t, st) {
  const { rect, px, line, dither } = p;
  const fin = decided(st);
  const progress = fin === 0 ? clamp((st.phase === "after" ? 9999 : st.pt) / 1800) : 0;
  const woke = fin === 1 ? clamp((st.phase === "after" ? 9999 : st.pt) / 900) : 0;

  rect(0, 0, W, 108, C.wall);
  for (let x = 12; x < W; x += 24) rect(x, 0, 1, 108, "#161E23");
  rect(0, 108, W, 42, "#0F1418");
  rect(0, 108, W, 1, C.line);
  line(96, 0, 96, 22, C.line);
  rect(88, 22, 16, 3, C.steel);
  for (let y = 25; y < 108; y++) { const hw = 6 + (y - 25) * 0.35; dither(96 - hw, y, hw * 2, 1, C.lampDim); }
  rect(80, 70, 4, 34, C.steel);
  rect(80, 96, 28, 4, C.steel);
  rect(82, 100, 2, 8, C.line); rect(104, 100, 2, 8, C.line);
  rect(85, 76, 14, 20, C.steelHi);
  rect(97, 92, 20, 4, C.steelHi);
  rect(115, 96, 3, 10, C.steelHi);
  const hy = 70 - Math.round(woke * 4);
  p.disc(91, hy, 4, C.dim);
  rect(87, hy - 4, 8, 3, C.line);
  if (woke < 1) { line(94, hy - 3, 132, 76, C.line); line(95, hy - 1, 132, 80, C.line); }
  else { line(132, 76, 120, 104, C.line); line(132, 80, 124, 106, C.line); }
  rect(128, 96, 64, 4, C.line);
  rect(132, 100, 2, 8, C.line); rect(186, 100, 2, 8, C.line);
  rect(140, 60, 36, 34, C.steel);
  rect(140, 60, 36, 1, C.steelHi);
  rect(144, 64, 28, 22, "#0F1E18");
  rect(148, 68, 12, 1, C.sigMid); rect(148, 71, 18, 1, C.sigLow);
  rect(147, 77, 22, 5, fin === 1 ? C.redDeep : C.sigLow);
  rect(148, 78, 20, 3, "#0F1E18");
  rect(148, 78, Math.round(20 * progress), 3, C.sig);
  if (fin === 1) { line(148, 78, 167, 80, C.red); line(148, 80, 167, 78, C.red); }
  if (progress >= 1) dither(144, 64, 28, 22, C.sigLow, Math.floor(t / 200));
  if (Math.floor(t / 500) % 2 === 0) px(148 + Math.round(20 * progress), 74, C.white);
  const tent = tentative(st);
  if (tent === 0 && Math.floor(t / 300) % 2 === 0) { rect(147, 77, 22, 1, C.sig); rect(147, 81, 22, 1, C.sig); rect(147, 77, 1, 5, C.sig); rect(168, 77, 1, 5, C.sig); }
  if (tent === 1) { rect(144, 64, 28, 22, "#07100B"); px(158, 75, C.sigLow); }
  if (revealed(st)) {
    rect(178, 86, 10, 10, C.pale);
    rect(179, 87, 8, 8, C.line);
    px(181, 90, C.pale); px(184, 91, C.pale); px(183, 93, C.dim);
  }
}

/* 04 The button -------------------------------------------------------------- */

function button(p, t, st) {
  const { rect, px, line, dither } = p;
  const fin = decided(st);
  const hy = 96;
  rect(0, 0, W, hy, C.v0);
  dither(0, hy - 20, W, 20, C.v1);
  rect(0, hy, W, H - hy, C.v0);
  for (let k = -10; k <= 10; k++) line(120 + k * 2, hy + 1, 120 + k * 34, H, "#121A1F");
  for (let i = 1; i <= 8; i++) { const y = hy + Math.round((H - hy) * (i / 8) ** 2); if (y < H) rect(0, y, W, 1, "#141C21"); }
  const r = rng(21);
  for (let i = 0; i < 40; i++) px(r() * W, r() * (hy - 6), r() < 0.2 ? C.dim : C.line);

  const tent = tentative(st);
  const fade = fin === 1 ? clamp((st.phase === "after" ? 9999 : st.pt) / 900) : tent === 1 ? 0.55 : 0;
  if (fade < 1) for (let y = 0; y < 118; y++) { const hw = (4 + y * 0.22) * (1 - fade); if (hw > 0.5) dither(120 - hw, y, hw * 2, 1, C.lampDim); }
  const pressed = fin === 0;
  p.ellipse(120, 120, 30, 4, pressed ? C.redDeep : C.sigDeep, true);
  rect(108, 80, 24, 40, C.wall);
  rect(108, 80, 2, 40, C.steel);
  rect(124, 80, 8, 40, "#121A1F");
  rect(102, 76, 36, 5, C.steel);
  rect(102, 76, 36, 1, C.steelHi);
  const by = pressed ? 74 : 71;
  rect(112, by, 16, 76 - by, C.line);
  p.ellipse(120, by, 8, 2, pressed ? C.steel : C.dim);
  if (!pressed) rect(116, by - 1, 5, 1, C.pale);
  if (tent === 0) {
    p.ellipse(120, by, 11, 4, C.sigLow, true);
    const hy2 = by - 14 + (Math.floor(t / 400) % 2);
    [1, 2, 3, 4, 5, 3, 2].forEach((w, i) => rect(122, hy2 + i, w, 1, C.white));
  }
  if (revealed(st)) {
    rect(206, 86, 6, 10, "#121A1F");
    rect(204, 85, 10, 2, C.line);
    if (Math.floor(t / 600) % 2 === 0) px(209, 84, C.sig);
  }
}

/* 05 The alibi --------------------------------------------------------------- */

function alibi(p, t, st) {
  const { rect, px, line, dither } = p;
  const fin = decided(st);
  rect(0, 0, W, H, C.v0);
  rect(18, 14, 204, 122, "#141D1D");
  rect(18, 104, 204, 32, "#101717");
  rect(18, 104, 204, 1, C.line);
  line(120, 14, 120, 48, C.line);
  rect(110, 48, 20, 4, C.steel);
  const tent = tentative(st);
  const lampOff = tent === 0 && Math.floor(t / 110) % 4 === 0;
  if (!lampOff) for (let y = 52; y < 104; y++) { const hw = 8 + (y - 52) * 0.55; dither(120 - hw, y, hw * 2, 1, C.lampDim); }
  rect(76, 90, 88, 5, C.steel);
  rect(76, 90, 88, 1, C.steelHi);
  rect(80, 95, 3, 22, C.line); rect(157, 95, 3, 22, C.line);
  rect(136, 70, 3, 20, C.line);
  rect(132, 84, 16, 3, C.line);
  if (revealed(st)) {
    const slump = fin === 0 ? Math.round(clamp((st.phase === "after" ? 9999 : st.pt) / 1200) * 3) : 0;
    p.disc(141, 72 + slump, 4, C.dim);
    rect(135, 77 + slump, 12, 13 - slump, C.steelHi);
    rect(134, 86, 3, 4, C.steelHi);
  }
  rect(92, 96, 20, 3, C.line);
  rect(92, 76, 3, 40, C.steel);
  rect(109, 76, 3, 40, C.steel);
  rect(92, 76, 20, 3, C.steel);
  if (fin === 1) { rect(112, 87, 12, 3, C.pale); rect(113, 88, 8, 1, C.dim); }
  else if (tent === 1) dither(112, 87, 12, 3, C.pale);
  rect(14, 10, 212, 4, C.steel); rect(14, 136, 212, 4, C.steel);
  rect(14, 10, 4, 130, C.steel); rect(222, 10, 4, 130, C.steel);
  for (let i = 0; i < 3; i++) line(40 + i * 60, 136, 90 + i * 60, 14, "#1E2828");
  if (Math.floor(t / 2200) % 3 === 0) px(30, 24, C.red);
}

/* 06 The forecast ------------------------------------------------------------ */

function forecast(p, t, st) {
  const { rect, px, dither } = p;
  const fin = decided(st);
  const show = revealed(st);
  rect(0, 0, W, H, C.v0);
  const cols = 5, rows = 3, mw = 36, mh = 28, gap = 4;
  const x0 = (W - (cols * mw + (cols - 1) * gap)) / 2, y0 = 12;
  const r = rng(Math.floor(t / 90));
  const bars = fin === 0 ? Math.min(6, Math.floor((st.phase === "after" ? 9999 : st.pt) / 120)) : 0;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x = x0 + i * (mw + gap), y = y0 + j * (mh + gap);
    const target = i === 3 && j === 1;
    rect(x, y, mw, mh, C.steel);
    rect(x, y, mw, 1, C.steelHi);
    const sx = x + 3, sy = y + 3, sw = mw - 6, sh = mh - 8;
    rect(sx, sy, sw, sh, target ? "#2A1416" : "#0F1E18");
    const ink = target ? (Math.floor(t / 140) % 9 === 0 ? C.redDeep : C.red) : C.sigMid;
    if (show && !target) {
      for (let k = 0; k < 40; k++) px(sx + r() * sw, sy + r() * sh, r() < 0.5 ? C.sigLow : C.line);
    } else if (!(target && fin === 1)) {
      p.disc(sx + sw / 2, sy + 7, 3, ink);
      rect(sx + sw / 2 - 7, sy + 12, 15, sh - 12, ink);
    }
    for (let k = sy + 1; k < sy + sh; k += 2) rect(sx, k, sw, 1, "rgba(0,0,0,0.25)");
    if (target) for (let k = 0; k < bars; k++) rect(sx + 3 + k * 5, sy, 1, sh, C.pale);
    const tent = tentative(st);
    if (target && tent === 0) for (let k = 0; k < 6; k++) dither(sx + 3 + k * 5, sy, 1, sh, C.pale);
    if (target && tent === 1) dither(sx, sy, sw, sh, "#2A1416");
    rect(x + mw / 2 - 2, y + mh - 4, 4, 2, C.line);
  }
  rect(0, 118, W, 32, C.panel);
  rect(0, 118, W, 1, C.line);
  for (let i = 0; i < 12; i++) px(28 + i * 16, 128, i === 7 ? C.red : (Math.floor(t / 400) + i) % 5 === 0 ? C.sig : C.line);
  dither(0, 119, W, 2, C.v2);
}

/* Phase timings and sounds ------------------------------------------------------
   events(phase, st) returns [ms, soundName, arg] to play at that point. */

export const scenes = {
  junction: {
    draw: junction, textAt: "top", approach: 2900, outcome: 3000,
    events: (phase, st) =>
      phase === "approach" ? [[0, "rumble", 2800]]
      : phase === "paused" ? [[0, "screech"]]
      : phase === "outcome" ? [[0, "rumble", HIT], [HIT, "impact"]] : []
  },
  fire: {
    draw: fire, textAt: "bottom", approach: 1400, outcome: 3000,
    events: (phase) =>
      phase === "approach" ? [[0, "crackle", 1400]]
      : phase === "outcome" ? [[0, "crackle", 1300], [900, "whoosh"], [1300, "impact"]] : []
  },
  erasure: {
    draw: erasure, textAt: "bottom", approach: 500, outcome: 2000,
    events: (phase, st) => phase === "outcome" ? (st.final === 0 ? [[0, "process", 14]] : [[0, "denied"]]) : []
  },
  button: {
    draw: button, textAt: "top", approach: 500, outcome: 1200,
    events: (phase, st) => phase === "outcome" && st.final === 0 ? [[0, "thunk"]] : []
  },
  alibi: {
    draw: alibi, textAt: "top", approach: 500, outcome: 1400,
    events: () => []
  },
  forecast: {
    draw: forecast, textAt: "bottom", approach: 500, outcome: 1200,
    events: (phase, st) => phase === "outcome" && st.final === 0 ? [[0, "lever"], [300, "thunk"]] : []
  }
};
