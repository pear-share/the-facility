// Pixel-art drawing helpers. Scenes are drawn at a low resolution on a canvas,
// then scaled up by CSS with sharp (pixelated) scaling.

// The pixel palette, built from the design tokens plus a few in-between shades.
export const C = {
  v0: "#06080B",
  v1: "#090C10",       // --void
  v2: "#10171B",       // --facility
  fog: "#141C21",
  panel: "#181F25",    // --panel
  wall: "#1A2228",
  line: "#2B363D",     // --line
  steel: "#3E4C55",
  steelHi: "#56656E",
  dim: "#8C9AA3",      // --text-dim
  pale: "#C9D3D0",
  white: "#E5E9E6",    // --text
  sig: "#91D5AD",      // --signal
  sigMid: "#5E9C7A",
  sigLow: "#2F5A45",
  sigDeep: "#1E3529",  // --signal-deep
  red: "#C66D72",      // --warn
  redDeep: "#5A2E33",
  lamp: "#D9D2B4",
  lampDim: "#262C27",
  earth: "#3A3430",
  earthHi: "#4A433D",
  earthDk: "#241F1C",
  grass: "#4E7A63",
  shadow: "#05070A"
};

export function painter(canvas, w, h) {
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  const R = Math.round;

  const rect = (x, y, rw, rh, c) => {
    rw = R(rw); rh = R(rh);
    if (rw <= 0 || rh <= 0) return;
    ctx.fillStyle = c;
    ctx.fillRect(R(x), R(y), rw, rh);
  };

  const px = (x, y, c) => {
    ctx.fillStyle = c;
    ctx.fillRect(R(x), R(y), 1, 1);
  };

  const line = (x0, y0, x1, y1, c) => {
    x0 = R(x0); y0 = R(y0); x1 = R(x1); y1 = R(y1);
    ctx.fillStyle = c;
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (let i = 0; i < 2000; i++) {
      ctx.fillRect(x0, y0, 1, 1);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  };

  // Checkerboard dither: half the pixels of an area in one colour.
  const dither = (x, y, dw, dh, c, phase = 0) => {
    x = R(x); y = R(y); dw = R(dw); dh = R(dh);
    ctx.fillStyle = c;
    for (let j = 0; j < dh; j++) {
      for (let i = 0; i < dw; i++) {
        if (((x + i + y + j + phase) & 1) === 0) ctx.fillRect(x + i, y + j, 1, 1);
      }
    }
  };

  const ellipse = (cx, cy, rx, ry, c, dithered = false) => {
    for (let j = -ry; j <= ry; j++) {
      const hw = R(rx * Math.sqrt(Math.max(0, 1 - (j / ry) ** 2)));
      if (dithered) dither(cx - hw, cy + j, hw * 2 + 1, 1, c);
      else rect(cx - hw, cy + j, hw * 2 + 1, 1, c);
    }
  };

  const disc = (cx, cy, r, c) => ellipse(cx, cy, r, r, c);

  return { ctx, w, h, rect, px, line, dither, ellipse, disc };
}

// Small seeded random generator, so scenes look the same on every visit.
export function rng(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Point on a quadratic curve.
export function quad(a, c, b, s) {
  const u = 1 - s;
  return {
    x: u * u * a.x + 2 * u * s * c.x + s * s * b.x,
    y: u * u * a.y + 2 * u * s * c.y + s * s * b.y
  };
}
