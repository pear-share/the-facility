// Small shared helpers: safe storage, reduced motion, one animation loop.

export const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

export function esc(value) {
  return String(value).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[c]);
}

export const store = {
  get(key, fallback = null) {
    try {
      const v = localStorage.getItem(key);
      return v === null ? fallback : v;
    } catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(key, String(value)); } catch { /* storage unavailable */ }
  }
};

// Counts visits in this browser only: once per browser session.
export function countVisit() {
  let n = parseInt(store.get("facility.visits", "0"), 10) || 0;
  let fresh = true;
  try {
    fresh = !sessionStorage.getItem("facility.session");
    sessionStorage.setItem("facility.session", "1");
  } catch { /* ignore */ }
  if (fresh) {
    n += 1;
    store.set("facility.visits", n);
  }
  return Math.max(n, 1);
}

// One shared animation loop at a low, pixel-art frame rate.
const FPS = 12;
const jobs = new Set();
let frame = 0;
let last = 0;

function tick(now) {
  frame = requestAnimationFrame(tick);
  if (now - last < 1000 / FPS) return;
  last = now;
  for (const job of jobs) job(now);
}

function start() {
  if (!frame && jobs.size && !reducedMotion.matches && !document.hidden) {
    frame = requestAnimationFrame(tick);
  }
}

function stop() {
  cancelAnimationFrame(frame);
  frame = 0;
}

export function animate(job) {
  jobs.add(job);
  start();
  return () => jobs.delete(job);
}

document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));
reducedMotion.addEventListener?.("change", () => (reducedMotion.matches ? stop() : start()));
