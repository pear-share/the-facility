// Sections ease into place as they scroll into view. Content is never hidden:
// it starts slightly faded and lowered, so it is still readable if this never runs.
import { reducedMotion } from "../lib/util.js";

export function initReveal(selector = "[data-reveal]") {
  if (reducedMotion.matches || !("IntersectionObserver" in window)) return;
  const items = [...document.querySelectorAll(selector)];
  const fold = window.innerHeight;
  const watch = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.classList.add("in");
      watch.unobserve(e.target);
    }
  }, { rootMargin: "0px 0px -8% 0px" });

  for (const item of items) {
    if (item.getBoundingClientRect().top < fold) continue; // already on screen
    item.classList.add("reveal");
    watch.observe(item);
  }
}
