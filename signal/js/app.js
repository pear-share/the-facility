// SIGNAL.EXE — the workspace: objects, wires, pan and zoom, undo, saving, sharing.
// The sound itself is built by the objects in objects.js using the Web Audio API.

import { types, categories, order, starter } from "./objects.js";
import { store, esc, reducedMotion } from "../../js/lib/util.js";
import { openDialog } from "../../js/components/dialog.js";
import { notify } from "../../js/components/notice.js";
import { site } from "../../js/config.js";

const KEY = "signal.patch.v1";
const NODE_W = 232;  // node width in px (matches .node in signal.css)
const PORT_Y = 20;   // port centre, measured from the top of a node
const ZMIN = 0.4, ZMAX = 2;

/* Audio: every Speaker feeds one master bus with a limiter -------------------- */
const AC = window.AudioContext || window.webkitAudioContext;
const ctx = AC ? new AC() : null;
let master = null;
if (ctx) {
  master = ctx.createGain();
  master.gain.value = 0.8;
  const limiter = ctx.createDynamicsCompressor(); // stops anything getting too loud
  limiter.threshold.value = -10;
  limiter.knee.value = 0;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.25;
  master.connect(limiter).connect(ctx.destination);
}
let muted = store.get("signal.muted", "0") === "1";
// Silent until the visitor deliberately switches sound on, even in browsers that allow autoplay
let started = false;
if (master) master.gain.value = 0;
const level = () => (started && !muted ? 0.8 : 0);

/* State ---------------------------------------------------------------------- */
let patch = { nodes: [], wires: [] };
const audio = new Map(); // node id → audio handle from objects.js
let selected = null;     // { kind: "node" | "wire", id }
let view = { x: 0, y: 0, z: 1 };
let history = [], hIndex = -1;
let seq = 0;
const newId = () => `n${Date.now().toString(36)}${(seq++).toString(36)}`;
const byId = (id) => patch.nodes.find((n) => n.id === id);
const wireKey = (w) => `${w.from}>${w.to}`;

/* DOM --------------------------------------------------------------------------- */
const ws = document.querySelector(".ws");
const world = ws.querySelector(".world");
const svg = world.querySelector(".wires");
const nodesEl = world.querySelector(".nodes");
const statusEl = ws.querySelector(".ws-status");
const startBtn = ws.querySelector(".start-audio");
const libEl = document.querySelector(".lib");
const zoomVal = document.querySelector(".zoom-val");
document.querySelectorAll("[data-site-name]").forEach((el) => (el.textContent = site.name));

/* Graph helpers ---------------------------------------------------------------- */
function reaches(from, target) {
  const seen = new Set();
  const stack = [from];
  while (stack.length) {
    const id = stack.pop();
    if (id === target) return true;
    if (seen.has(id)) continue;
    seen.add(id);
    patch.wires.filter((w) => w.from === id).forEach((w) => stack.push(w.to));
  }
  return false;
}

// Objects that currently carry sound (downstream of a switched-on source)
function liveSet() {
  const live = new Set();
  const stack = patch.nodes.filter((n) => types[n.type].cat === "source" && n.values.on).map((n) => n.id);
  while (stack.length) {
    const id = stack.pop();
    if (live.has(id)) continue;
    live.add(id);
    patch.wires.filter((w) => w.from === id).forEach((w) => stack.push(w.to));
  }
  return live;
}

/* Audio wiring ----------------------------------------------------------------- */
function buildAudio(n) {
  if (!ctx) return;
  audio.set(n.id, types[n.type].create(ctx, n.values, master));
}
function linkAudio(w) {
  const a = audio.get(w.from), b = audio.get(w.to);
  if (a?.output && b?.input) a.output.connect(b.input);
}
function unlinkAudio(w) {
  const a = audio.get(w.from), b = audio.get(w.to);
  if (a?.output && b?.input) { try { a.output.disconnect(b.input); } catch { /* already apart */ } }
}
function teardown() {
  for (const h of audio.values()) h.dispose?.();
  audio.clear();
}

/* Rendering --------------------------------------------------------------------- */
function nodeHTML(n) {
  const t = types[n.type];
  const cat = categories.find((c) => c.id === t.cat);
  const controls = t.controls.map((c) => c.type === "toggle"
    ? `<button class="n-toggle" type="button" data-ctl="${c.id}" aria-pressed="${!!n.values[c.id]}">${esc(c.label)}: <b>${n.values[c.id] ? "On" : "Off"}</b></button>`
    : `<label class="n-ctl"><span class="n-lbl"><span>${esc(c.label)}</span><output>${esc(c.format(n.values[c.id]))}</output></span>
         <input type="range" min="0" max="1" step="0.001" value="${n.values[c.id]}" data-ctl="${c.id}" aria-label="${esc(t.name)} ${esc(c.label)}"></label>`).join("");
  return `
  <div class="node" data-id="${esc(n.id)}" style="--cat:${cat.color};left:${n.x}px;top:${n.y}px">
    <div class="n-head">
      <span class="n-name">${esc(t.name)}</span>
      <button class="n-btn n-info" type="button" aria-label="What does ${esc(t.name)} do?" aria-expanded="false">?</button>
      <button class="n-btn n-del" type="button" aria-label="Delete ${esc(t.name)}">×</button>
    </div>
    <p class="n-help" hidden>${esc(t.info)}</p>
    <div class="n-body">${n.type === "speaker" ? `<p class="n-speaker"><i aria-hidden="true"></i><span>Silent</span></p>` : ""}${controls}${t.scope ? `<canvas class="n-scope" width="408" height="140" aria-label="Waveform"></canvas>` : ""}</div>
    ${t.inputs ? `<button class="port in" type="button" data-port="in" aria-label="${esc(t.name)}: sound in"><span class="p-lbl">in</span></button>` : ""}
    ${t.outputs ? `<button class="port out" type="button" data-port="out" aria-label="${esc(t.name)}: sound out"><span class="p-lbl">out</span></button>` : ""}
  </div>`;
}

function renderNodes() {
  nodesEl.innerHTML = patch.nodes.map(nodeHTML).join("");
  markSelected();
}

const nodeEl = (id) => nodesEl.querySelector(`.node[data-id="${CSS.escape(id)}"]`);

function curve(x1, y1, x2, y2) {
  const dx = Math.max(60, Math.abs(x2 - x1) * 0.5);
  return `M${x1} ${y1} C${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
}
const outPt = (n) => ({ x: n.x + NODE_W, y: n.y + PORT_Y });
const inPt = (n) => ({ x: n.x, y: n.y + PORT_Y });

let tempWire = null; // path string while dragging a new wire

function renderWires() {
  const live = liveSet();
  const running = ctx?.state === "running" && started && !muted;
  let html = "";
  for (const w of patch.wires) {
    const a = byId(w.from), b = byId(w.to);
    if (!a || !b) continue;
    const p1 = outPt(a), p2 = inPt(b);
    const d = curve(p1.x, p1.y, p2.x, p2.y);
    const sel = selected?.kind === "wire" && selected.id === wireKey(w);
    html += `<g class="wire${live.has(w.from) && running && !reducedMotion.matches ? " live" : ""}${sel ? " sel" : ""}" data-w="${esc(wireKey(w))}">
      <path class="w-hit" d="${d}"></path><path class="w-line" d="${d}"></path></g>`;
    if (sel) {
      const mx = (p1.x + p2.x) / 2, my = (p1.y + p2.y) / 2;
      html += `<g class="w-del" data-del="${esc(wireKey(w))}" transform="translate(${mx} ${my})"><circle r="12"></circle><path d="M-4 -4 L4 4 M4 -4 L-4 4"></path></g>`;
    }
  }
  if (tempWire) html += `<path class="w-temp" d="${tempWire}"></path>`;
  svg.innerHTML = html;

  // Port fill and speaker lamps follow the wires
  nodesEl.querySelectorAll(".port").forEach((p) => p.classList.remove("linked"));
  for (const w of patch.wires) {
    nodeEl(w.from)?.querySelector(".port.out")?.classList.add("linked");
    nodeEl(w.to)?.querySelector(".port.in")?.classList.add("linked");
  }
  let heard = false;
  for (const n of patch.nodes.filter((x) => x.type === "speaker")) {
    const playing = live.has(n.id) && n.values.on;
    heard ||= playing;
    const lamp = nodeEl(n.id)?.querySelector(".n-speaker");
    if (lamp) {
      lamp.classList.toggle("on", playing && running);
      lamp.querySelector("span").textContent = !n.values.on ? "Switched off" : playing ? (running ? "Playing" : "Ready") : "Nothing connected";
    }
  }
  const count = `${patch.nodes.length} ${patch.nodes.length === 1 ? "object" : "objects"} · ${patch.wires.length} ${patch.wires.length === 1 ? "wire" : "wires"}`;
  statusEl.innerHTML = `${count} · ${heard
    ? `<span class="ok">Sound reaches a speaker</span>`
    : `<span class="warn">Connect a sound to a Speaker to hear it</span>`}`;
}

function applyView() {
  world.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.z})`;
  const g = 24 * view.z;
  ws.style.backgroundSize = `${g}px ${g}px`;
  ws.style.backgroundPosition = `${view.x}px ${view.y}px`;
  zoomVal.textContent = `${Math.round(view.z * 100)}%`;
}

function markSelected() {
  nodesEl.querySelectorAll(".node").forEach((el) => el.classList.toggle("sel", selected?.kind === "node" && selected.id === el.dataset.id));
}
function select(s) {
  selected = s;
  markSelected();
  renderWires();
}

/* Loading, saving, history -------------------------------------------------------- */
function sanitise(p) {
  const out = { nodes: [], wires: [] };
  if (!p || !Array.isArray(p.nodes)) return out;
  for (const n of p.nodes.slice(0, 200)) {
    const t = types[n?.type];
    if (!t || typeof n.id !== "string" || !/^[\w-]{1,40}$/.test(n.id) || out.nodes.some((m) => m.id === n.id)) continue;
    const num = (v, d) => (Number.isFinite(v) ? Math.max(-20000, Math.min(20000, v)) : d);
    const values = {};
    for (const c of t.controls) {
      const v = n.values?.[c.id];
      values[c.id] = c.type === "toggle" ? (typeof v === "boolean" ? v : c.value) : (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : c.value);
    }
    out.nodes.push({ id: n.id, type: n.type, x: num(n.x, 0), y: num(n.y, 0), values });
  }
  const ids = new Set(out.nodes.map((n) => n.id));
  for (const w of Array.isArray(p.wires) ? p.wires.slice(0, 400) : []) {
    if (!ids.has(w?.from) || !ids.has(w?.to) || w.from === w.to) continue;
    const a = out.nodes.find((n) => n.id === w.from), b = out.nodes.find((n) => n.id === w.to);
    if (!types[a.type].outputs || !types[b.type].inputs) continue;
    if (out.wires.some((x) => x.from === w.from && x.to === w.to)) continue;
    patch = out; // reaches() reads the patch being built
    if (reaches(w.to, w.from)) continue;
    out.wires.push({ from: w.from, to: w.to });
  }
  return out;
}

function load(p) {
  teardown();
  patch = sanitise(p);
  patch.nodes.forEach(buildAudio);
  patch.wires.forEach(linkAudio);
  selected = null;
  renderNodes();
  renderWires();
}

function save() { store.set(KEY, JSON.stringify(patch)); }

function commit() {
  history = history.slice(0, hIndex + 1);
  history.push(JSON.stringify(patch));
  if (history.length > 100) history.shift();
  hIndex = history.length - 1;
  save();
  updateTools();
}

function undo() { if (hIndex > 0) { hIndex -= 1; load(JSON.parse(history[hIndex])); save(); updateTools(); } }
function redo() { if (hIndex < history.length - 1) { hIndex += 1; load(JSON.parse(history[hIndex])); save(); updateTools(); } }

function updateTools() {
  document.querySelector('[data-act="undo"]').disabled = hIndex <= 0;
  document.querySelector('[data-act="redo"]').disabled = hIndex >= history.length - 1;
}

/* Editing ------------------------------------------------------------------------- */
function addNode(type, x, y) {
  const t = types[type];
  const values = Object.fromEntries(t.controls.map((c) => [c.id, c.value]));
  const n = { id: newId(), type, x: Math.round(x), y: Math.round(y), values };
  patch.nodes.push(n);
  buildAudio(n);
  nodesEl.insertAdjacentHTML("beforeend", nodeHTML(n));
  select({ kind: "node", id: n.id });
  commit();
}

function removeNode(id) {
  patch.wires.filter((w) => w.from === id || w.to === id).forEach(unlinkAudio);
  patch.wires = patch.wires.filter((w) => w.from !== id && w.to !== id);
  audio.get(id)?.dispose?.();
  audio.delete(id);
  patch.nodes = patch.nodes.filter((n) => n.id !== id);
  nodeEl(id)?.remove();
  selected = null;
  renderWires();
  commit();
}

function connect(from, to) {
  if (from === to) return false;
  if (patch.wires.some((w) => w.from === from && w.to === to)) return false;
  if (reaches(to, from)) {
    notify("THAT WOULD MAKE A LOOP. LOOPS HOWL, SO THE FACILITY WON'T ALLOW THEM.");
    return false;
  }
  const w = { from, to };
  patch.wires.push(w);
  linkAudio(w);
  renderWires();
  commit();
  return true;
}

function removeWire(key) {
  const w = patch.wires.find((x) => wireKey(x) === key);
  if (!w) return;
  unlinkAudio(w);
  patch.wires = patch.wires.filter((x) => x !== w);
  selected = null;
  renderWires();
  commit();
}

/* Coordinates ---------------------------------------------------------------------- */
function toWorld(clientX, clientY) {
  const r = ws.getBoundingClientRect();
  return { x: (clientX - r.left - view.x) / view.z, y: (clientY - r.top - view.y) / view.z };
}

function zoomAt(z, cx, cy) {
  const nz = Math.max(ZMIN, Math.min(ZMAX, z));
  const wx = (cx - view.x) / view.z, wy = (cy - view.y) / view.z;
  view = { x: cx - wx * nz, y: cy - wy * nz, z: nz };
  applyView();
}

function fit() {
  const r = ws.getBoundingClientRect();
  if (!patch.nodes.length) { view = { x: 40, y: 40, z: 1 }; applyView(); return; }
  const xs = patch.nodes.map((n) => n.x), ys = patch.nodes.map((n) => n.y);
  const minX = Math.min(...xs) - 40, minY = Math.min(...ys) - 40;
  const maxX = Math.max(...xs) + NODE_W + 40;
  const maxY = Math.max(...patch.nodes.map((n) => n.y + (nodeEl(n.id)?.offsetHeight || 160))) + 40;
  const floor = r.width < 600 ? 0.7 : ZMIN; // on phones, stay readable and let people pan
  const z = Math.max(floor, Math.min(1, r.width / (maxX - minX), (r.height - 40) / (maxY - minY)));
  view = { z, x: (r.width - (maxX - minX) * z) / 2 - minX * z, y: (r.height - (maxY - minY) * z) / 2 - minY * z };
  if ((maxX - minX) * z > r.width) view.x = 24 - minX * z; // too wide: start from the first object
  applyView();
}

/* Pointer interaction ---------------------------------------------------------------- */
let drag = null; // what the pointer is doing right now
let armed = null; // a port tapped once, waiting for a second tap

function compatible(kind, nodeId) {
  // kind = the port kind the drag started from; highlight the opposite kind
  nodesEl.querySelectorAll(".port").forEach((p) => p.classList.remove("ok", "source"));
  ws.classList.add("wiring");
  for (const n of patch.nodes) {
    if (n.id === nodeId) continue;
    const want = kind === "out" ? "in" : "out";
    const port = nodeEl(n.id)?.querySelector(`.port.${want}`);
    if (!port) continue;
    const from = kind === "out" ? nodeId : n.id, to = kind === "out" ? n.id : nodeId;
    if (!patch.wires.some((w) => w.from === from && w.to === to) && !reaches(to, from)) port.classList.add("ok");
  }
  nodeEl(nodeId)?.querySelector(`.port.${kind}`)?.classList.add("source");
}
function endWiring() {
  ws.classList.remove("wiring");
  nodesEl.querySelectorAll(".port").forEach((p) => p.classList.remove("ok", "source", "armed"));
  tempWire = null;
}

function portUnder(x, y) {
  const el = document.elementFromPoint(x, y)?.closest(".port");
  if (!el) return null;
  return { kind: el.dataset.port, id: el.closest(".node").dataset.id };
}

function finishWire(from, to) {
  // from/to = { kind, id }; accept either direction
  if (!to || to.kind === from.kind) return false;
  return from.kind === "out" ? connect(from.id, to.id) : connect(to.id, from.id);
}

ws.addEventListener("pointerdown", (e) => {
  if (e.button !== 0) return;
  resumeAudio();
  const port = e.target.closest(".port");
  const head = e.target.closest(".n-head");
  const nodeDiv = e.target.closest(".node");
  const del = e.target.closest(".w-del");
  const wire = e.target.closest(".wire");

  if (del) { removeWire(del.dataset.del); return; }
  if (e.target.closest("button:not(.port), input, canvas")) return; // controls handle themselves

  if (port) {
    e.preventDefault();
    const id = nodeDiv.dataset.id;
    let kind = port.dataset.port;
    let anchorId = id;
    // Grabbing a connected "in" picks up its newest wire so it can be moved
    if (kind === "in" && !armed) {
      const w = [...patch.wires].reverse().find((x) => x.to === id);
      if (w) { unlinkAudio(w); patch.wires = patch.wires.filter((x) => x !== w); anchorId = w.from; kind = "out"; renderWires(); drag = { type: "wire", from: { kind, id: anchorId }, moved: true, regrab: true }; compatible(kind, anchorId); ws.setPointerCapture(e.pointerId); return; }
    }
    drag = { type: "wire", from: { kind, id: anchorId }, sx: e.clientX, sy: e.clientY, moved: false };
    compatible(kind, anchorId);
    ws.setPointerCapture(e.pointerId);
    return;
  }

  if (head) {
    const n = byId(nodeDiv.dataset.id);
    select({ kind: "node", id: n.id });
    nodesEl.append(nodeDiv); // bring to front
    drag = { type: "node", id: n.id, sx: e.clientX, sy: e.clientY, ox: n.x, oy: n.y, moved: false };
    ws.setPointerCapture(e.pointerId);
    return;
  }

  if (wire) { select({ kind: "wire", id: wire.dataset.w }); return; }
  if (nodeDiv) { select({ kind: "node", id: nodeDiv.dataset.id }); return; }

  // Empty space: pan
  if (armed) { armed = null; endWiring(); }
  select(null);
  drag = { type: "pan", sx: e.clientX, sy: e.clientY, ox: view.x, oy: view.y };
  ws.classList.add("panning");
  ws.setPointerCapture(e.pointerId);
});

ws.addEventListener("pointermove", (e) => {
  if (!drag) return;
  if (drag.type === "pan") {
    view.x = drag.ox + (e.clientX - drag.sx);
    view.y = drag.oy + (e.clientY - drag.sy);
    applyView();
  } else if (drag.type === "node") {
    const n = byId(drag.id);
    if (!n) return;
    if (Math.abs(e.clientX - drag.sx) + Math.abs(e.clientY - drag.sy) > 3) drag.moved = true;
    n.x = Math.round(drag.ox + (e.clientX - drag.sx) / view.z);
    n.y = Math.round(drag.oy + (e.clientY - drag.sy) / view.z);
    const el = nodeEl(n.id);
    el.style.left = `${n.x}px`;
    el.style.top = `${n.y}px`;
    renderWires();
  } else if (drag.type === "wire") {
    if (Math.abs(e.clientX - (drag.sx ?? e.clientX)) + Math.abs(e.clientY - (drag.sy ?? e.clientY)) > 4) drag.moved = true;
    if (!drag.moved) return;
    const n = byId(drag.from.id);
    const p = toWorld(e.clientX, e.clientY);
    const a = drag.from.kind === "out" ? outPt(n) : p;
    const b = drag.from.kind === "out" ? p : inPt(n);
    tempWire = curve(a.x, a.y, b.x, b.y);
    renderWires();
  }
});

function endDrag(e) {
  if (!drag) return;
  const d = drag;
  drag = null;
  ws.classList.remove("panning");
  if (d.type === "node" && d.moved) commit();
  if (d.type === "wire") {
    const target = portUnder(e.clientX, e.clientY);
    if (!d.moved && target && target.id === d.from.id) {
      // A tap on a port: wait for a tap on a port of the other kind
      if (armed && armed.kind !== d.from.kind) { finishWire(armed, d.from); armed = null; endWiring(); }
      else { armed = d.from; nodeEl(d.from.id)?.querySelector(`.port.${d.from.kind}`)?.classList.add("armed"); }
      tempWire = null;
      renderWires();
      return;
    }
    endWiring();
    const made = finishWire(d.from, target);
    if (!made && d.regrab) commit(); // a wire picked up and dropped nowhere is deleted
    renderWires();
  }
}
ws.addEventListener("pointerup", endDrag);
ws.addEventListener("pointercancel", endDrag);

ws.addEventListener("wheel", (e) => {
  e.preventDefault();
  const r = ws.getBoundingClientRect();
  zoomAt(view.z * Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top);
}, { passive: false });

/* Node controls ------------------------------------------------------------------ */
nodesEl.addEventListener("input", (e) => {
  const input = e.target.closest("input[data-ctl]");
  if (!input) return;
  const n = byId(input.closest(".node").dataset.id);
  const c = types[n.type].controls.find((x) => x.id === input.dataset.ctl);
  n.values[c.id] = Number(input.value);
  audio.get(n.id)?.set(c.id);
  input.closest(".n-ctl").querySelector("output").textContent = c.format(n.values[c.id]);
});
nodesEl.addEventListener("change", (e) => { if (e.target.matches("input[data-ctl]")) commit(); });

nodesEl.addEventListener("click", (e) => {
  const nodeDiv = e.target.closest(".node");
  if (!nodeDiv) return;
  const n = byId(nodeDiv.dataset.id);
  const toggle = e.target.closest(".n-toggle");
  if (toggle) {
    resumeAudio();
    const id = toggle.dataset.ctl;
    n.values[id] = !n.values[id];
    audio.get(n.id)?.set(id);
    toggle.setAttribute("aria-pressed", String(n.values[id]));
    toggle.querySelector("b").textContent = n.values[id] ? "On" : "Off";
    renderWires();
    commit();
  } else if (e.target.closest(".n-info")) {
    const btn = e.target.closest(".n-info");
    const help = nodeDiv.querySelector(".n-help");
    help.hidden = !help.hidden;
    btn.setAttribute("aria-expanded", String(!help.hidden));
  } else if (e.target.closest(".n-del")) {
    removeNode(n.id);
  }
});

/* Object library -------------------------------------------------------------------- */
const libList = document.querySelector("[data-lib]");
libList.innerHTML = categories.map((cat) => `
  <p class="lib-cat label" style="--cat:${cat.color}"><i aria-hidden="true"></i>${esc(cat.name)}</p>
  ${order.filter((k) => types[k].cat === cat.id).map((k) => `
    <button class="lib-item" type="button" data-type="${k}" style="--cat:${cat.color}">
      <b>${esc(types[k].name)}</b><span>${esc(types[k].blurb)}</span>
    </button>`).join("")}`).join("");

// Adds an object in the middle of the view, moving it down until it doesn't cover another
function addAtCentre(type) {
  const r = ws.getBoundingClientRect();
  const p = toWorld(r.left + r.width / 2, r.top + r.height / 3);
  let x = p.x - NODE_W / 2, y = p.y - 60;
  const hits = (x, y) => patch.nodes.some((n) => {
    const h = nodeEl(n.id)?.offsetHeight || 170;
    return x < n.x + NODE_W + 24 && x + NODE_W + 24 > n.x && y < n.y + h + 24 && y + 200 > n.y;
  });
  for (let i = 0; i < 24 && hits(x, y); i++) {
    if (i % 2) y += 120; else x += NODE_W + 60;
  }
  addNode(type, x, y);
  const el = nodeEl(selected.id);
  if (el) {
    const box = el.getBoundingClientRect();
    if (box.right > r.right || box.bottom > r.bottom || box.left < r.left || box.top < r.top) {
      view.x -= box.left + box.width / 2 - (r.left + r.width / 2);
      view.y -= box.top + box.height / 2 - (r.top + r.height / 2);
      applyView();
    }
  }
}

libList.addEventListener("pointerdown", (e) => {
  const item = e.target.closest(".lib-item");
  if (!item || e.button !== 0) return;
  e.preventDefault();
  resumeAudio();
  const type = item.dataset.type;
  const start = { x: e.clientX, y: e.clientY };
  let ghost = null;
  const move = (ev) => {
    if (!ghost && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) > 6) {
      ghost = document.createElement("div");
      ghost.className = "ghost";
      ghost.style.setProperty("--cat", item.style.getPropertyValue("--cat"));
      ghost.textContent = types[type].name;
      document.body.append(ghost);
      libEl.classList.remove("open");
    }
    if (ghost) { ghost.style.left = `${ev.clientX}px`; ghost.style.top = `${ev.clientY}px`; }
  };
  const up = (ev) => {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    if (!ghost) { addAtCentre(type); libEl.classList.remove("open"); setLibToggle(); return; }
    ghost.remove();
    const r = ws.getBoundingClientRect();
    if (ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom) {
      const p = toWorld(ev.clientX, ev.clientY);
      addNode(type, p.x - NODE_W / 2, p.y - PORT_Y);
    }
    setLibToggle();
  };
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
});

/* Toolbar --------------------------------------------------------------------------- */
const setLibToggle = () => document.querySelector(".lib-toggle").setAttribute("aria-expanded", String(libEl.classList.contains("open")));

function setMuted(m) {
  muted = m;
  store.set("signal.muted", m ? "1" : "0");
  if (master) master.gain.setTargetAtTime(level(), ctx.currentTime, 0.03);
  const b = document.querySelector('[data-act="mute"]');
  b.setAttribute("aria-pressed", String(!m));
  b.querySelector("b").textContent = m ? "Off" : "On";
  renderWires();
}

function encodePatch() {
  const compact = { v: 1, n: patch.nodes.map((n) => [n.id, n.type, n.x, n.y, n.values]), w: patch.wires.map((w) => [w.from, w.to]) };
  const bytes = new TextEncoder().encode(JSON.stringify(compact));
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function decodePatch(code) {
  try {
    const bin = atob(code.replace(/-/g, "+").replace(/_/g, "/"));
    const json = new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
    const c = JSON.parse(json);
    return { nodes: c.n.map(([id, type, x, y, values]) => ({ id, type, x, y, values })), wires: c.w.map(([from, to]) => ({ from, to })) };
  } catch { return null; }
}

async function share() {
  const url = `${location.origin}${location.pathname}#patch=${encodePatch()}`;
  try {
    await navigator.clipboard.writeText(url);
    notify("LINK COPIED. ANYONE WHO OPENS IT HEARS WHAT YOU BUILT.");
  } catch {
    openDialog({ title: "SHARE.LNK", lead: "COPY THIS LINK:", body: url });
  }
}

document.querySelector(".tools").addEventListener("click", onTool);
document.querySelector(".lib-close").addEventListener("click", onTool);
document.querySelector('[data-act="hint-close"]').addEventListener("click", () => { ws.querySelector(".hint").hidden = true; store.set("signal.hint", "seen"); });

function onTool(e) {
  const act = e.target.closest("[data-act]")?.dataset.act;
  const r = ws.getBoundingClientRect();
  if (act === "undo") undo();
  else if (act === "redo") redo();
  else if (act === "zoom-in") zoomAt(view.z * 1.2, r.width / 2, r.height / 2);
  else if (act === "zoom-out") zoomAt(view.z / 1.2, r.width / 2, r.height / 2);
  else if (act === "fit") fit();
  else if (act === "share") share();
  else if (act === "mute") { if (!started) { startSound(); setMuted(false); } else setMuted(!muted); }
  else if (act === "library") { libEl.classList.toggle("open"); setLibToggle(); }
  else if (act === "clear") {
    openDialog({
      title: "CLEAR.EXE", kind: "warn", lead: "CLEAR THE WORKSPACE?",
      body: "Every object and wire will be removed. You can undo this.",
      buttons: [{ label: "Cancel" }, { label: "Clear everything", primary: true, onClick: () => { load({ nodes: [], wires: [] }); commit(); } }]
    });
  }
}

document.addEventListener("keydown", (e) => {
  if (e.target.closest?.("input, textarea")) return;
  const mod = e.ctrlKey || e.metaKey;
  if (mod && e.key.toLowerCase() === "z") { e.preventDefault(); e.shiftKey ? redo() : undo(); }
  else if (mod && e.key.toLowerCase() === "y") { e.preventDefault(); redo(); }
  else if ((e.key === "Delete" || e.key === "Backspace") && selected) {
    e.preventDefault();
    selected.kind === "node" ? removeNode(selected.id) : removeWire(selected.id);
  } else if (e.key === "Escape") { armed = null; endWiring(); select(null); libEl.classList.remove("open"); setLibToggle(); renderWires(); }
});

/* Sound start ------------------------------------------------------------------------ */
// Wakes the audio engine without making any sound
function resumeAudio() {
  if (ctx && ctx.state !== "running") ctx.resume?.();
}
// Only the start button (or the Sound button) actually lets sound out
function startSound() {
  if (!ctx) return;
  resumeAudio();
  if (!started) {
    started = true;
    master.gain.setTargetAtTime(level(), ctx.currentTime, 0.08);
    syncStart();
  }
}
function syncStart() {
  startBtn.hidden = !ctx || (started && ctx.state === "running");
  renderWires();
}
if (ctx) ctx.onstatechange = syncStart;
startBtn.addEventListener("click", startSound);
if (!ctx) statusEl.textContent = "This browser can't make sound with the Web Audio API.";

/* Waveform viewers ----------------------------------------------------------------- */
const scopeBuf = new Uint8Array(1024);
function drawScopes() {
  requestAnimationFrame(drawScopes);
  for (const n of patch.nodes) {
    if (!types[n.type].scope) continue;
    const h = audio.get(n.id);
    const c = nodeEl(n.id)?.querySelector(".n-scope");
    if (!h?.analyser || !c) continue;
    const g = c.getContext("2d");
    const W = c.width, H = c.height;
    g.fillStyle = "#0B1013";
    g.fillRect(0, 0, W, H);
    g.fillStyle = "#18222A";
    for (let x = 0; x < W; x += 34) g.fillRect(x, 0, 1, H);
    g.fillRect(0, H / 2, W, 1);
    h.analyser.getByteTimeDomainData(scopeBuf);
    // Start at a rising zero crossing so the shape holds still
    let s = 0;
    for (let i = 1; i < 512; i++) if (scopeBuf[i - 1] < 128 && scopeBuf[i] >= 128) { s = i; break; }
    g.strokeStyle = "#91D5AD";
    g.lineWidth = 3;
    g.beginPath();
    for (let i = 0; i < 400; i++) {
      const v = (scopeBuf[s + i] - 128) / 128;
      const x = (i / 399) * W, y = H / 2 - v * (H / 2 - 6);
      i ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.stroke();
  }
}

/* Start --------------------------------------------------------------------------------- */
function initial() {
  const m = location.hash.match(/patch=([\w-]+)/);
  if (m) {
    const p = decodePatch(m[1]);
    if (p) return p;
    notify("THAT LINK IS DAMAGED. LOADING YOUR LAST WORKSPACE INSTEAD.");
  }
  try {
    const saved = JSON.parse(store.get(KEY, "null"));
    if (saved && Array.isArray(saved.nodes)) return saved;
  } catch { /* ignore */ }
  return starter;
}

load(initial());
commit();
setMuted(muted);
requestAnimationFrame(() => { fit(); syncStart(); });
if (store.get("signal.hint") !== "seen") ws.querySelector(".hint").hidden = false;
drawScopes();
window.addEventListener("resize", () => applyView());
