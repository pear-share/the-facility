import { sound } from "../lib/sound.js";

// SystemNotice: a small message in the corner that fades away.
// Automatic notices are limited to one per visit so they stay rare.

let autoShown = 0;
const MAX_AUTO = 1;

function root() {
  let el = document.querySelector(".notices");
  if (!el) {
    el = document.createElement("div");
    el.className = "notices";
    el.setAttribute("role", "status");
    el.setAttribute("aria-live", "polite");
    document.body.append(el);
  }
  return el;
}

export function notify(text, { auto = false, duration = 6000 } = {}) {
  if (auto) {
    if (autoShown >= MAX_AUTO) return;
    autoShown += 1;
  }
  const el = document.createElement("div");
  el.className = "notice";
  el.textContent = text;
  root().append(el);
  sound.notice();
  setTimeout(() => {
    el.classList.add("out");
    setTimeout(() => el.remove(), 450);
  }, duration);
}

// Shows a message once after a period with no input.
export function onIdle(ms, text) {
  let timer = 0;
  const reset = () => {
    clearTimeout(timer);
    timer = setTimeout(() => notify(text, { auto: true }), ms);
  };
  ["pointermove", "pointerdown", "keydown", "scroll", "touchstart"].forEach((e) =>
    window.addEventListener(e, reset, { passive: true })
  );
  reset();
}
