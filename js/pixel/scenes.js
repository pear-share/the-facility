// Pixel-art scenes. Each draw function paints one frame.
// t = time in ms, st = card state ({ hover, since }) where relevant.

import { C, rng, quad } from "./paint.js";

/* ==========================================================================
   HERO — the facility at the edge of the void
   ========================================================================== */

export function heroState(W, H) {
  const r = rng(41);
  return {
    stars: Array.from({ length: Math.round((W * H) / 480) }, () => ({
      x: Math.floor(r() * W), y: Math.floor(r() * H),
      bright: r() < 0.18, tw: r() < 0.22, ph: r() * 10
    })),
    jit: Array.from({ length: 30 }, () => Math.round(r() * 2 - 1)),
    debris: Array.from({ length: 6 }, () => ({
      dx: Math.round((r() - 0.5) * 56), dy: Math.round(r() * 18),
      w: 2 + Math.floor(r() * 4), h: 1 + Math.floor(r() * 2), ph: r() * 6
    })),
    specks: Array.from({ length: 18 }, () => ({
      x: Math.floor(r() * W), y: r() * H, sp: 2 + r() * 5, c: r() < 0.4 ? C.sigLow : C.line
    }))
  };
}

export function drawHero(p, t, s, narrow) {
  const { w: W, h: H, rect, px, line, dither } = p;
  const hy = Math.round(H * (narrow ? 0.62 : 0.64));

  // Sky in three dithered bands
  const b1 = Math.round(hy * 0.42), b2 = Math.round(hy * 0.78);
  rect(0, 0, W, b1, C.v0);
  rect(0, b1, W, b2 - b1, C.v1);
  dither(0, b1 - 2, W, 2, C.v1);
  rect(0, b2, W, hy - b2, C.v2);
  dither(0, b2 - 3, W, 3, C.v2);
  dither(0, hy - 3, W, 2, C.fog);
  rect(0, hy - 1, W, 1, C.sigDeep);

  for (const st of s.stars) {
    if (st.y >= hy - 3) continue;
    if (st.tw && Math.floor(t / 700 + st.ph) % 4 === 0) continue;
    px(st.x, st.y, st.bright ? C.dim : C.line);
  }

  // The void floor: a perspective grid fading towards the horizon
  rect(0, hy, W, H - hy, C.v0);
  const vx = W / 2, depth = H - hy;
  for (let k = -16; k <= 16; k++) {
    const xb = vx + k * (W / 7);
    line(vx + (xb - vx) * (2 / depth), hy + 2, xb, H, "#121A1F");
  }
  for (let i = 1; i <= 12; i++) {
    const f = (i / 12) ** 2.1;
    const y = hy + Math.round(depth * f);
    if (y >= H) break;
    rect(0, y, W, 1, f < 0.12 ? C.v2 : f < 0.4 ? "#182127" : C.line);
  }

  // Specks rising out of the void
  for (const sp of s.specks) {
    const y = (((sp.y - (t / 1000) * sp.sp) % H) + H) % H;
    px(sp.x, y, sp.c);
  }

  // The unidentified object
  cube(p, Math.round(W * (narrow ? 0.8 : 0.6)), Math.round(H * (narrow ? 0.27 : 0.17)), narrow ? 6 : 8, t / 2600);

  // The facility, floating
  const lx = Math.round(W * (narrow ? 0.5 : 0.76));
  const top = Math.round(narrow ? H * 0.36 : hy - 24) + Math.round(Math.sin(t / 1500));
  facility(p, lx, top, t, s);
}

function cube(p, cx, cy, size, a) {
  const pts = [];
  const tilt = 0.5;
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) {
    const X = x * Math.cos(a) - z * Math.sin(a);
    let Z = x * Math.sin(a) + z * Math.cos(a);
    const Y = y * Math.cos(tilt) - Z * Math.sin(tilt);
    Z = y * Math.sin(tilt) + Z * Math.cos(tilt);
    pts.push({ x: cx + X * size, y: cy + Y * size, z: Z });
  }
  const edges = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
  const depth = (e) => pts[e[0]].z + pts[e[1]].z;
  edges.sort((e1, e2) => depth(e2) - depth(e1));
  for (const e of edges) {
    p.line(pts[e[0]].x, pts[e[0]].y, pts[e[1]].x, pts[e[1]].y, depth(e) > 0 ? C.line : C.dim);
  }
  p.px(pts[7].x, pts[7].y, C.sig);
}

function facility(p, lx, top, t, s) {
  const { rect, px, line, dither } = p;
  const PW = 46;

  // Cables hanging down into the void
  line(lx - 12, top + 12, lx - 17, p.h, "#121A1F");
  line(lx + 8, top + 16, lx + 12, p.h, "#121A1F");
  line(lx + 9, top + 16, lx + 13, p.h, "#0D1317");

  // Underside of the platform
  for (let r = 0; r < 28; r++) {
    const hw = Math.round(PW * Math.pow(1 - r / 28, 1.35)) + s.jit[r];
    if (hw <= 0) break;
    const y = top + 4 + r;
    rect(lx - hw, y, hw * 2, 1, C.wall);
    rect(lx + Math.round(hw * 0.3), y, hw - Math.round(hw * 0.3), 1, "#11181C");
    px(lx - hw, y, C.steel);
    if (r % 6 === 3) rect(lx - hw + 2, y, Math.round(hw * 0.8), 1, "#20292F");
  }
  for (const d of s.debris) {
    const y = top + 30 + d.dy + Math.round(Math.sin(t / 1100 + d.ph) * 1.5);
    rect(lx + d.dx, y, d.w, d.h, C.wall);
    rect(lx + d.dx, y, d.w, 1, C.steel);
  }

  // Deck
  rect(lx - PW + 2, top, PW * 2 - 4, 1, C.steelHi);
  rect(lx - PW, top + 1, PW * 2, 2, C.steel);
  rect(lx - PW, top + 3, PW * 2, 1, C.line);

  // Building
  const bw = 54, bh = 28, x0 = lx - 32, y0 = top - bh;
  rect(x0, y0, bw, bh, C.wall);
  rect(x0 + bw, y0 + 2, 4, bh - 2, "#121A1F");
  for (let i = x0 + 9; i < x0 + bw - 2; i += 11) rect(i, y0 + 1, 1, bh - 1, "#161E23");
  rect(x0 - 2, y0 - 2, bw + 6, 2, C.line);
  rect(x0 - 2, y0 - 3, bw + 6, 1, C.steel);
  rect(x0 + 6, y0 - 7, 9, 4, C.wall);
  rect(x0 + 6, y0 - 7, 9, 1, C.steel);

  // Antenna with a slow red blink
  const ax = x0 + bw - 7;
  line(ax, y0 - 3, ax, y0 - 18, C.steel);
  line(ax - 3, y0 - 13, ax + 3, y0 - 13, C.steel);
  px(ax, y0 - 19, t % 1800 < 220 ? C.red : C.redDeep);

  // Lit window with three CRT monitors
  const wx = x0 + 5, wy = y0 + 8, ww = 31, wh = 13;
  dither(wx - 3, wy - 3, ww + 6, wh + 6, C.sigDeep);
  rect(wx - 1, wy - 1, ww + 2, wh + 2, "#0B0F12");
  rect(wx, wy, ww, wh, "#0F1E18");
  dither(wx, wy, ww, wh, "#13261D");
  rect(wx, wy + wh - 2, ww, 2, C.line);
  const f = Math.floor(t / 110);
  for (let i = 0; i < 3; i++) {
    const mx = wx + 2 + i * 10, my = wy + 2;
    const off = i === 1 && (f % 29 === 0 || f % 29 === 2);
    rect(mx, my, 8, 8, C.steel);
    rect(mx, my, 8, 1, C.steelHi);
    rect(mx + 1, my + 1, 6, 5, off ? C.sigLow : C.sig);
    rect(mx + 1, my + 2, 6, 1, off ? C.sigDeep : C.sigMid);
    rect(mx + 1, my + 4, 6, 1, off ? C.sigDeep : C.sigMid);
  }
  px(wx + 4 + (f % 5), wy + 6, C.white);
  dither(wx - 6, top + 1, ww + 12, 2, C.sigLow);

  // Door and sign
  const dx = x0 + 41;
  rect(dx - 1, y0 + 9, 11, 1, C.line);
  rect(dx, y0 + 10, 9, bh - 10, "#0D1216");
  px(dx + 7, y0 + 18, C.sig);
  rect(wx, y0 + 2, 19, 4, C.line);
  rect(wx + 2, y0 + 3, 4, 1, C.dim);
  rect(wx + 8, y0 + 3, 2, 1, C.dim);
  rect(wx + 12, y0 + 3, 5, 1, C.dim);

  // A figure at the edge, facing the void
  const fx = lx + PW - 9, fig = C.line;
  rect(fx, top - 9, 2, 2, fig);
  rect(fx - 1, top - 7, 4, 4, fig);
  rect(fx - 1, top - 3, 1, 3, fig);
  rect(fx + 2, top - 3, 1, 3, fig);
  px(fx - 1, top - 6, C.sigLow);
}

/* ==========================================================================
   Shared pieces for the card art
   ========================================================================== */

function starsFor(seed, n, w, h) {
  const r = rng(seed);
  return Array.from({ length: n }, () => ({ x: Math.floor(r() * w), y: Math.floor(r() * h), b: r() < 0.2 }));
}

function samples(a, c, b, n) {
  return Array.from({ length: n }, (_, i) => quad(a, c, b, i / (n - 1)));
}

// Draws railway track along a list of points, widening from w0 to w1.
function track(p, pts, w0, w1, rail = C.steelHi) {
  const n = pts.length, L = [], R = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let tx = b.x - a.x, ty = b.y - a.y;
    const len = Math.hypot(tx, ty) || 1;
    tx /= len; ty /= len;
    const nx = -ty, ny = tx, w = (w0 + (w1 - w0) * (i / (n - 1))) / 2, q = pts[i];
    L.push({ x: q.x + nx * w, y: q.y + ny * w });
    R.push({ x: q.x - nx * w, y: q.y - ny * w });
    p.line(q.x + nx * (w + 1.5), q.y + ny * (w + 1.5), q.x - nx * (w + 1.5), q.y - ny * (w + 1.5), C.line);
  }
  for (let i = 1; i < n; i++) {
    p.line(L[i - 1].x, L[i - 1].y, L[i].x, L[i].y, rail);
    p.line(R[i - 1].x, R[i - 1].y, R[i].x, R[i].y, rail);
  }
}

function person(p, x, y, body, head = body) {
  p.rect(x, y - 9, 2, 2, head);
  p.rect(x - 1, y - 7, 4, 4, body);
  p.rect(x - 1, y - 3, 1, 3, body);
  p.rect(x + 2, y - 3, 1, 3, body);
}

/* ==========================================================================
   01 MORAL.EXE — the junction (240 × 150)
   ========================================================================== */

const moralStars = starsFor(11, 44, 240, 42);
export const J = { x: 120, y: 90 };
export const mainLine = samples({ x: 120, y: 47 }, { x: 120, y: 68 }, J, 12);
export const leftLine = samples(J, { x: 108, y: 116 }, { x: 28, y: 158 }, 20);
export const rightLine = samples(J, { x: 132, y: 116 }, { x: 212, y: 158 }, 20);

export function drawMoral(p, t, st) {
  const { rect, px, line, dither } = p;
  const W = 240, H = 150, hy = 46;
  const pulled = st.hover;

  // Sky and horizon
  rect(0, 0, W, hy, C.v0);
  rect(0, 22, W, hy - 22, C.v1);
  dither(0, 19, W, 3, C.v1);
  dither(0, hy - 7, W, 7, C.v2);
  for (const s of moralStars) px(s.x, s.y, s.b ? C.dim : C.line);

  // Distant silhouettes
  rect(0, 36, 30, 10, "#0D1317");
  rect(24, 40, 26, 6, "#0D1317");
  rect(186, 33, 12, 13, "#0D1317");
  rect(198, 39, 42, 7, "#0D1317");
  line(192, 33, 192, 26, "#0D1317");
  px(192, 25, t % 2400 < 300 ? C.red : C.redDeep);
  px(8, 40, C.line); px(14, 40, C.sigLow); px(205, 42, C.line);

  // Ground
  rect(0, hy, W, H - hy, "#0B0F12");
  dither(0, hy, W, 4, C.v2);

  // Lamp light
  for (let y = 62; y <= 97; y++) {
    const l = 92 - (y - 61) * 0.3, r = 92 + (y - 61) * 0.55;
    dither(l, y, r - l, 1, C.lampDim);
  }
  p.ellipse(100, 98, 28, 7, C.lampDim, true);

  // Track: one line in, two lines out
  track(p, mainLine, 2, 8);
  track(p, leftLine, 8, 26);
  track(p, rightLine, 8, 26);

  // The switch shows which branch is live
  const live = pulled ? rightLine : leftLine;
  for (let i = 1; i < 5; i++) line(live[i - 1].x, live[i - 1].y, live[i].x, live[i].y, C.pale);

  // Trolley in the distance, headlight beam on the rails
  if (!st.noTrolley) {
  for (let y = 48; y <= 62; y++) {
    const hw = 2 + (y - 48) * 0.4;
    dither(120 - hw, y, hw * 2, 1, C.lampDim);
  }
  rect(115, 40, 10, 6, C.wall);
  rect(115, 40, 10, 1, C.steel);
  rect(117, 42, 6, 1, C.line);
  const on = Math.floor(t / 130) % 23 !== 0;
  px(116, 45, on ? C.lamp : C.dim);
  px(123, 45, on ? C.lamp : C.dim);
  }

  // Lamp post
  line(92, 60, 92, 97, C.steel);
  rect(89, 58, 7, 2, C.steel);
  rect(92, 60, 3, 1, C.lamp);

  // Five on one branch, one on the other
  const bl = quad(J, { x: 108, y: 116 }, { x: 28, y: 158 }, 0.66);
  const br = quad(J, { x: 132, y: 116 }, { x: 212, y: 158 }, 0.66);
  if (st.hide !== "left") {
    person(p, Math.round(bl.x) - 3, Math.round(bl.y) - 5, C.dim, C.pale);
    person(p, Math.round(bl.x) - 11, Math.round(bl.y), C.dim, C.pale);
    person(p, Math.round(bl.x) - 5, Math.round(bl.y) + 1, C.dim, C.pale);
    person(p, Math.round(bl.x) + 1, Math.round(bl.y), C.dim, C.pale);
    person(p, Math.round(bl.x) + 7, Math.round(bl.y) + 1, C.dim, C.pale);
  }
  if (st.hide !== "right") person(p, Math.round(br.x), Math.round(br.y) + 1, C.dim, C.pale);

  // The lever
  const half = st.hover && st.since < 140;
  const end = half ? { x: 151, y: 89 } : pulled ? { x: 157, y: 91 } : { x: 145, y: 91 };
  rect(146, 100, 11, 4, C.line);
  rect(146, 100, 11, 1, C.steel);
  line(151, 100, end.x, end.y, C.steelHi);
  rect(end.x - 1, end.y - 1, 3, 3, C.red);
  px(155, 102, pulled ? C.sig : C.redDeep);
}

/* ==========================================================================
   02 CONSEQUENCE.EXE — sandwich, pigeon, open door (160 × 100)
   ========================================================================== */

export function drawConsequence(p, t, st) {
  const { rect, px, dither } = p;
  const W = 160;

  rect(0, 0, W, 100, C.v1);
  rect(0, 0, W, 32, C.v0);
  dither(0, 32, W, 3, C.v0);

  // Background buildings
  rect(0, 38, 34, 44, "#0D1317");
  rect(30, 50, 28, 32, "#0F161A");
  rect(58, 44, 20, 38, "#0D1317");
  [[6, 44, C.line], [12, 44, C.sigLow], [6, 52, C.line], [18, 58, C.line], [36, 56, C.line], [64, 50, C.sigLow], [70, 62, C.line]]
    .forEach(([x, y, c]) => px(x, y, c));

  // Street
  rect(0, 82, W, 18, C.v2);
  rect(0, 82, W, 1, C.line);
  rect(0, 92, W, 1, "#121A1F");

  // Shop with its door left open
  rect(108, 24, 52, 58, C.panel);
  rect(108, 24, 52, 2, C.line);
  rect(118, 29, 30, 6, C.v2);
  rect(121, 31, 4, 2, C.dim); rect(127, 31, 3, 2, C.dim); rect(132, 31, 8, 2, C.dim); rect(142, 31, 3, 2, C.dim);
  for (let i = 0; i < 54; i += 4) { rect(106 + i, 38, 2, 5, C.steel); rect(108 + i, 38, 2, 5, C.line); }
  rect(106, 43, 54, 1, "#0D1317");
  rect(112, 48, 12, 16, "#0F1E18");
  dither(112, 48, 12, 16, "#13261D");
  rect(112, 48, 12, 1, C.line);
  rect(128, 50, 18, 32, "#22302A");
  dither(128, 50, 18, 32, "#2E3E36");
  rect(127, 49, 20, 1, C.line);
  rect(146, 50, 4, 32, "#0D1216");
  dither(122, 83, 30, 3, "#1E2A26");

  // What happens next: a marching dotted line to the door
  const a = { x: 74, y: 74 }, c = { x: 100, y: 50 }, b = { x: 125, y: 66 };
  const off = Math.floor(t / 160) % 3;
  for (let i = 0; i <= 26; i++) {
    if ((i + off) % 3) continue;
    const q = quad(a, c, b, i / 26);
    px(q.x, q.y, C.dim);
  }
  [[126, 66], [124, 64], [124, 68], [125, 65], [125, 67]].forEach(([x, y]) => px(x, y, C.pale));

  // The sandwich, mid-fall
  const sx = 30, sy = 24 + Math.round(Math.sin(t / 420) * 1.5);
  const rows = [[1, 13, C.lamp], [0, 15, C.lamp], [0, 15, "#B8AE8C"], [0, 16, C.sig], [1, 15, C.red], [1, 15, "#B8AE8C"], [1, 15, C.lamp], [2, 13, "#B8AE8C"]];
  rows.forEach(([o, w, col], k) => rect(sx + o + Math.floor(k * 0.7), sy + k, w, 1, col));
  dither(sx + 1, sy + 4, 16, 1, C.sigMid);
  px(sx - 3, sy + 10, C.lamp); px(sx + 19, sy + 13, C.lamp); px(sx + 6, sy + 15, "#B8AE8C");
  [[3, 7, 3], [9, 9, 4], [14, 6, 3]].forEach(([x, h, l]) => p.line(sx + x, sy - h, sx + x, sy - h + l, C.line));

  // The pigeon, hopping when you look at it
  const hop = st.hover ? [0, -2, -4, -2, 0, 0][Math.floor(st.since / 90) % 6] : 0;
  pigeon(p, 62, 81 + hop);
}

function pigeon(p, x, y) {
  const { rect, px } = p;
  p.ellipse(x, y - 6, 6, 3, C.steelHi);
  rect(x - 4, y - 5, 9, 2, "#6E7D86");
  rect(x - 1, y - 8, 7, 3, C.steel);
  rect(x + 5, y - 8, 4, 2, C.steel);
  rect(x + 8, y - 8, 2, 1, C.line);
  rect(x - 6, y - 9, 3, 2, C.steelHi);
  rect(x - 7, y - 12, 4, 4, C.steelHi);
  px(x - 8, y - 12, C.lamp);
  px(x - 6, y - 11, C.white);
  px(x - 6, y - 8, C.sigMid); px(x - 5, y - 8, C.sig); px(x - 4, y - 8, C.sigMid);
  px(x - 1, y - 2, C.red); px(x - 1, y - 1, C.red);
  px(x + 2, y - 2, C.red); px(x + 2, y - 1, C.red);
}

/* ==========================================================================
   03 UNFINISHED.EXE — a house drawn by several hands (160 × 100)
   ========================================================================== */

const S = 24;
const iso = (x, y, z) => ({ x: 80 + (x - y) * S, y: 44 + (x + y) * S * 0.5 - z });
const HP = {
  A: iso(0, 0, 0), B: iso(1, 0, 0), C: iso(1, 1, 0), D: iso(0, 1, 0),
  A2: iso(0, 0, 18), B2: iso(1, 0, 18), C2: iso(1, 1, 18), D2: iso(0, 1, 18),
  R1: iso(0, 0.5, 32), R2: iso(1, 0.5, 32)
};
const houseEdges = [
  ["A", "B"], ["B", "C"], ["C", "D"], ["D", "A"], ["A", "A2"], ["B", "B2"], ["C", "C2"], ["D", "D2"],
  ["A2", "B2"], ["B2", "C2"], ["C2", "D2"], ["D2", "A2"], ["A2", "R1"], ["D2", "R1"], ["R1", "R2"], ["B2", "R2"], ["C2", "R2"]
];
const hands = [0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 1, 0, 2];
const inks = [C.pale, C.sig, C.dim, C.lamp];

function dashed(p, a, b, c) {
  const n = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y));
  for (let i = 0; i <= n; i += 3) p.px(a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n, c);
}

export function drawUnfinished(p, t, st) {
  const { rect, px, line } = p;
  rect(0, 0, 160, 100, C.v1);
  for (let x = 4; x < 160; x += 8) for (let y = 4; y < 100; y += 8) px(x, y, "#18222A");

  const done = 9 + (st.hover ? Math.min(houseEdges.length - 9, Math.floor(st.since / 320)) : 0);
  const frac = st.hover ? (st.since % 320) / 320 : 0.55;
  let tip = null;

  houseEdges.forEach(([from, to], i) => {
    const a = HP[from], b = HP[to];
    if (i < done) line(a.x, a.y, b.x, b.y, inks[hands[i]]);
    else if (i === done) {
      const e = { x: a.x + (b.x - a.x) * frac, y: a.y + (b.y - a.y) * frac };
      dashed(p, e, b, C.line);
      line(a.x, a.y, e.x, e.y, inks[hands[i]]);
      tip = { x: Math.round(e.x), y: Math.round(e.y), c: inks[hands[i]] };
    } else dashed(p, a, b, C.line);
  });

  if (tip) {
    for (let i = 1; i <= 8; i++) { px(tip.x + i, tip.y - i, C.lamp); px(tip.x + i + 1, tip.y - i, "#B8AE8C"); }
    px(tip.x, tip.y, tip.c);
    px(tip.x + 9, tip.y - 9, C.red); px(tip.x + 10, tip.y - 9, C.red);
  }

  // Who drew what: one mark per contributor
  inks.forEach((c, i) => rect(8 + i * 6, 88, 3, 3, c));
}

/* ==========================================================================
   04 WORLD.EXE — one island, one tree (160 × 100)
   ========================================================================== */

const worldStars = starsFor(5, 34, 160, 100);
const worldJit = (() => { const r = rng(9); return Array.from({ length: 26 }, () => Math.round(r() * 2 - 1)); })();

export function drawWorld(p, t, st) {
  const { rect, px, dither } = p;
  rect(0, 0, 160, 100, C.v0);
  dither(0, 48, 160, 4, C.v1);
  rect(0, 52, 160, 48, C.v1);
  for (const s of worldStars) px(s.x, s.y, s.b ? C.dim : C.line);

  const cx = 80, ty = 50 + Math.round(Math.sin(t / 1300));

  // Underside
  for (let r = 0; r < 24; r++) {
    const hw = Math.round(32 * Math.pow(1 - r / 24, 1.4)) + worldJit[r];
    if (hw <= 0) break;
    const y = ty + 3 + r;
    rect(cx - hw, y, hw * 2, 1, C.earth);
    rect(cx + Math.round(hw * 0.25), y, hw - Math.round(hw * 0.25), 1, C.earthDk);
    px(cx - hw, y, C.earthHi);
  }
  // Floating rocks
  const b1 = Math.round(Math.sin(t / 900) * 1.5), b2 = Math.round(Math.sin(t / 1000 + 2) * 1.5);
  rect(cx - 47, ty + 12 + b1, 4, 3, C.earth); rect(cx - 47, ty + 12 + b1, 4, 1, C.earthHi);
  rect(cx + 42, ty + 19 + b2, 3, 2, C.earth); rect(cx + 42, ty + 19 + b2, 3, 1, C.earthHi);

  // Grass top
  p.ellipse(cx, ty, 33, 4, C.grass);
  p.ellipse(cx - 3, ty - 1, 26, 2, C.sigMid);
  dither(cx - 31, ty + 3, 62, 1, C.grass);

  // The tree
  rect(cx - 9, ty - 1, 7, 1, "#3D6150");
  rect(cx - 12, ty - 9, 2, 9, C.earth);
  p.disc(cx - 11, ty - 14, 6, C.grass);
  p.disc(cx - 13, ty - 16, 3, C.sigMid);
  px(cx - 14, ty - 18, C.sig);

  // A visitor adds something
  if (st.hover) {
    const k = st.since;
    if (k < 160) cursor(p, cx + 14, ty - 12 + Math.round((160 - k) / 20));
    else {
      house(p, cx + 10, ty - 1);
      if (k < 800) [[-3, -9], [13, -10], [5, -14], [15, -3]].forEach(([x, y]) => px(cx + 10 + x, ty + y, C.sig));
    }
  }
}

function house(p, x, y) {
  p.rect(x, y - 6, 9, 6, C.pale);
  p.rect(x + 6, y - 6, 3, 6, C.dim);
  p.rect(x + 2, y - 3, 2, 3, C.line);
  for (let k = 0; k < 5; k++) p.rect(x - 1 + k, y - 7 - k, 11 - 2 * k, 1, C.red);
}

function cursor(p, x, y) {
  const rows = [1, 2, 3, 4, 5, 3, 2];
  rows.forEach((w, i) => p.rect(x, y + i, w, 1, C.white));
}


/* ==========================================================================
   05 SIGNAL.EXE — machines wired together, a wave on the scope (160 × 100)
   ========================================================================== */

function module(p, x, y, w, h, stripe) {
  p.rect(x, y, w, h, C.panel);
  p.rect(x, y, w, 2, stripe);
  p.rect(x, y + h - 1, w, 1, C.line);
  p.rect(x + w, y + 2, 1, h - 2, C.v0);
}

function cable(p, a, b, sag, t, on) {
  const c = { x: (a.x + b.x) / 2, y: Math.max(a.y, b.y) + sag };
  const pts = Array.from({ length: 28 }, (_, i) => quad(a, c, b, i / 27));
  pts.forEach((q) => p.px(q.x, q.y, on ? C.sigLow : C.line));
  if (on) {
    const k = Math.floor(t / 60) % 28;
    [k, (k + 14) % 28].forEach((i) => p.px(pts[i].x, pts[i].y, C.sig));
  }
}

export function drawSignal(p, t, st) {
  const { rect, px, dither } = p;
  rect(0, 0, 160, 100, C.v1);
  for (let x = 4; x < 160; x += 8) for (let y = 4; y < 100; y += 8) px(x, y, "#18222A");

  const on = true;
  const fast = st.hover ? 2.2 : 1;
  // Wave source
  module(p, 8, 26, 34, 28, C.sig);
  p.disc(18, 40, 4, C.line); p.disc(18, 40, 2, C.steel); px(19, 37, C.sig);
  p.disc(31, 40, 4, C.line); p.disc(31, 40, 2, C.steel); px(33, 39, C.sig);
  rect(12, 48, 26, 2, C.line); rect(12, 48, 14, 2, C.sigMid);
  // Effect
  module(p, 58, 50, 34, 26, C.pale);
  rect(63, 58, 24, 2, C.line); rect(63, 58, st.hover ? 20 : 10, 2, C.pale);
  rect(63, 66, 24, 2, C.line); rect(63, 66, 16, 2, C.pale);
  // Scope / speaker
  module(p, 106, 18, 46, 40, C.lamp);
  rect(110, 23, 38, 24, "#0B1013");
  rect(110, 35, 38, 1, "#18222A");
  let last = null;
  for (let x = 0; x < 38; x++) {
    const y = Math.round(35 + Math.sin((x / 38) * Math.PI * 2 * 1.5 * fast + t / 260) * (st.hover ? 9 : 7));
    if (last != null) for (let k = Math.min(last, y); k <= Math.max(last, y); k++) px(110 + x, k, C.sig);
    last = y;
  }
  dither(110, 23, 38, 24, "rgba(0,0,0,0.25)");
  rect(110, 50, 6, 4, C.line); rect(118, 50, 6, 4, C.line); px(144, 52, Math.floor(t / 400) % 2 ? C.sig : C.sigLow);

  // Ports and cables
  const p1 = { x: 42, y: 36 }, p2 = { x: 58, y: 60 }, p3 = { x: 92, y: 60 }, p4 = { x: 106, y: 30 };
  cable(p, p1, p2, 14, t * fast, on);
  cable(p, p3, p4, 18, t * fast, on);
  [p1, p3].forEach((q) => { p.disc(q.x, q.y, 2, C.sig); });
  [p2, p4].forEach((q) => { p.disc(q.x, q.y, 2, C.lamp); });
}

export const arts = {
  moral: { w: 240, h: 150, draw: drawMoral },
  consequence: { w: 160, h: 100, draw: drawConsequence },
  unfinished: { w: 160, h: 100, draw: drawUnfinished },
  world: { w: 160, h: 100, draw: drawWorld },
  signal: { w: 160, h: 100, draw: drawSignal }
};
