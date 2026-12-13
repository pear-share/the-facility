// ProgramCard: builds the software directory from js/programs.js.
import { painter } from "../pixel/paint.js";
import { arts } from "../pixel/scenes.js";
import { animate, esc, reducedMotion } from "../lib/util.js";

function cardHTML(p) {
  const available = p.status === "available";
  return `
  <article data-reveal class="card${p.featured ? " featured" : ""}" data-status="${esc(p.status)}" data-id="${esc(p.id)}">
    <div class="card-art">
      <canvas data-art="${esc(p.art)}" role="img" aria-label="${esc(p.alt)}"></canvas>
      ${p.tag ? `<span class="art-tag label">${esc(p.tag)}</span>` : ""}
    </div>
    <div class="card-body">
      <div class="meta label">
        <span>Program ${esc(p.number)} · <span class="ver">v${esc(p.version)}</span></span>
        <span class="ready" aria-hidden="true">${available ? "&gt; Ready" : "&gt; Restricted"}</span>
      </div>
      <h3>${esc(p.name)}</h3>
      <p class="desc">${esc(p.description)}</p>
      ${p.featured ? `<p class="sysline label">No correct outcome detected.</p>` : ""}
      <div class="card-foot">
        <span class="chip label ${available ? "available" : "development"}"><i aria-hidden="true"></i>${available ? "Available" : "In development"}</span>
        ${available
          ? `<button class="btn primary" type="button" data-action="run" data-id="${esc(p.id)}"><span class="caret" aria-hidden="true">&gt;</span> Run ${esc(p.name)}</button>`
          : `<button class="btn" type="button" aria-disabled="true" data-action="locked" data-id="${esc(p.id)}" aria-label="${esc(p.name)} is locked, in development">Locked</button>`}
      </div>
    </div>
  </article>`;
}

/**
 * renderPrograms(root, programs, { onAction, onExplore })
 * onAction(action, program) — "run" or "locked"
 * onExplore(program) — fired the first time each card is hovered or focused
 */
export function renderPrograms(root, programs, { onAction, onExplore } = {}) {
  root.innerHTML = programs.map(cardHTML).join("");

  const scenes = [];
  for (const prog of programs) {
    const card = root.querySelector(`[data-id="${CSS.escape(prog.id)}"]`);
    const canvas = card.querySelector("canvas");
    const art = arts[prog.art];
    if (!art) continue;
    const scene = { p: painter(canvas, art.w, art.h), art, st: { hover: false, since: 0, start: 0 }, visible: true, card };
    scenes.push(scene);

    let explored = false;
    const enter = () => {
      if (scene.st.hover) return;
      scene.st.hover = true;
      scene.st.start = performance.now();
      if (!explored) { explored = true; onExplore?.(prog); }
      if (reducedMotion.matches) { scene.st.since = 5000; paint(scene, 0); }
    };
    const leave = (e) => {
      if (e.type === "focusout" && card.contains(e.relatedTarget)) return;
      scene.st.hover = false;
      if (reducedMotion.matches) paint(scene, 0);
    };
    card.addEventListener("pointerenter", enter);
    card.addEventListener("pointerleave", leave);
    card.addEventListener("focusin", enter);
    card.addEventListener("focusout", leave);
    paint(scene, 0);
  }

  root.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-action]");
    if (!btn) return;
    const prog = programs.find((p) => p.id === btn.dataset.id);
    onAction?.(btn.dataset.action, prog);
  });

  const seen = new IntersectionObserver((entries) => {
    for (const en of entries) {
      const s = scenes.find((x) => x.card === en.target);
      if (s) s.visible = en.isIntersecting;
    }
  });
  scenes.forEach((s) => seen.observe(s.card));

  animate((t) => {
    for (const s of scenes) if (s.visible) paint(s, t);
  });
}

function paint(scene, t) {
  const { st } = scene;
  if (st.hover && !reducedMotion.matches) st.since = performance.now() - st.start;
  scene.art.draw(scene.p, t, st);
}
