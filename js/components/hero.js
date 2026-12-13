// HeroScene: the facility drawn at low resolution and scaled up in whole-number steps.
import { painter } from "../pixel/paint.js";
import { heroState, drawHero } from "../pixel/scenes.js";
import { animate, reducedMotion } from "../lib/util.js";

export function initHero(canvas) {
  const host = canvas.parentElement;
  let p = null, state = null, narrow = false, visible = true;

  const draw = (t) => { if (p) drawHero(p, reducedMotion.matches ? 0 : t, state, narrow); };

  const size = () => {
    const r = host.getBoundingClientRect();
    const cw = Math.ceil(r.width), ch = Math.ceil(r.height);
    const scale = Math.max(2, Math.min(Math.round(ch / 180), Math.floor(cw / 150)));
    const W = Math.ceil(cw / scale), H = Math.ceil(ch / scale);
    narrow = cw < 900;
    canvas.style.width = `${W * scale}px`;
    canvas.style.height = `${H * scale}px`;
    p = painter(canvas, W, H);
    state = heroState(W, H);
    draw(performance.now());
  };

  let pending = 0;
  const resized = new ResizeObserver(() => {
    cancelAnimationFrame(pending);
    pending = requestAnimationFrame(size);
  });
  resized.observe(host);

  const seen = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
  seen.observe(host);

  size();
  animate((t) => { if (visible) draw(t); });
}
