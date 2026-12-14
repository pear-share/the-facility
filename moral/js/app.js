// MORAL.EXE: intro → six cases → summary.
// Each case plays like a short film: title card, scene, lines of text fading
// in one at a time, a choice, the choice playing out, new information, a second
// choice, the outcome, then a fade to black and one question.
// Answers are kept in this browser only until shared voting exists.

import { cases } from "./cases.js";
import { scenes } from "./scenes.js";
import { painter } from "../../js/pixel/paint.js";
import { animate, esc, store, reducedMotion } from "../../js/lib/util.js";
import { sound } from "../../js/lib/sound.js";
import { site } from "../../js/config.js";
import { messages } from "../../js/messages.js";
import { sendVote, allResults, MIN_VOTES } from "./api.js";
import { notify } from "../../js/components/notice.js";

const KEY = "moral.progress.v1";
const app = document.getElementById("app");
const progressEl = document.querySelector("[data-progress]");
const counterEl = document.querySelector("[data-counter]");
const touch = window.matchMedia("(hover: none)").matches;

/* Saved progress ------------------------------------------------------------ */
function load() {
  try {
    const s = JSON.parse(store.get(KEY, "null"));
    if (s && typeof s.index === "number" && s.answers && typeof s.answers === "object") return s;
  } catch { /* ignore broken data */ }
  return { index: 0, answers: {} };
}
let state = load();
const save = () => store.set(KEY, JSON.stringify(state));
const isDone = (c) => state.answers[c.id]?.final != null;
const completed = () => cases.filter(isDone).length;

/* Timing, with skip ----------------------------------------------------------
   Every case run gets an id; when the player leaves or moves on, the old run
   stops at its next step. Clicking the scene or pressing Space skips text. */
let run = 0;
let fast = false;
const pending = new Set();
const timers = [];

function wait(ms) {
  return new Promise((res) => {
    if (fast || reducedMotion.matches) return res();
    const done = () => { pending.delete(done); res(); };
    pending.add(done);
    timers.push(setTimeout(done, ms));
  });
}
function skip() {
  fast = true;
  app.querySelectorAll(".line").forEach((l) => l.classList.add("in"));
  [...pending].forEach((f) => f());
}
function cancelAll() {
  run += 1;
  timers.splice(0).forEach(clearTimeout);
  pending.clear();
  fast = false;
}
const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

/* Scene ------------------------------------------------------------------- */
let scene = null; // { p, cfg, st, timers }

animate((now) => {
  if (!scene) return;
  scene.st.pt = now - scene.st.t0;
  scene.st.leverSince = now - scene.st.leverAt;
  scene.cfg.draw(scene.p, now, scene.st);
});

function mountScene(canvas, name) {
  if (scene) scene.timers.forEach(clearTimeout);
  scene = {
    p: painter(canvas, 240, 150),
    cfg: scenes[name],
    st: { phase: "idle", t0: performance.now(), pt: 0, choice: null, final: null, preview: null, leverAt: -1e6, leverSince: 1e6 },
    timers: []
  };
  scene.cfg.draw(scene.p, 0, scene.st);
}
function clearScene() {
  if (scene) scene.timers.forEach(clearTimeout);
  scene = null;
}

// Moves the scene into a phase, plays its sounds, resolves when it has run.
function phase(name) {
  if (!scene) return Promise.resolve();
  const s = scene;
  s.st.phase = name;
  s.st.preview = null;
  s.st.t0 = performance.now();
  if (reducedMotion.matches) {
    s.st.pt = 1e6;
    s.cfg.draw(s.p, 0, s.st);
    return Promise.resolve();
  }
  for (const [at, fn, arg] of s.cfg.events(name, s.st)) s.timers.push(setTimeout(() => sound[fn]?.(arg), at));
  const ms = name === "approach" ? s.cfg.approach : name === "outcome" ? s.cfg.outcome : 0;
  return new Promise((res) => s.timers.push(setTimeout(res, ms)));
}

function setPreview(k, junction) {
  if (!scene || scene.st.preview === k) return;
  const before = scene.st.preview ?? scene.st.final ?? scene.st.choice;
  scene.st.preview = k;
  const after = k ?? scene.st.final ?? scene.st.choice;
  if (junction && (before === 0) !== (after === 0)) { scene.st.leverAt = performance.now(); sound.lever(); }
  else if (k != null) sound.tick();
}

/* Header ------------------------------------------------------------------- */
function renderProgress(current = -1) {
  progressEl.innerHTML = cases.map((c, i) =>
    `<i class="${isDone(c) ? "done" : i === current ? "now" : ""}"></i>`).join("");
  counterEl.textContent = current >= 0 ? `Case ${current + 1} of ${cases.length}` : `${completed()} of ${cases.length} complete`;
}

const soundBtn = document.querySelector("[data-sound-toggle]");
sound.onChange((on) => {
  soundBtn.setAttribute("aria-pressed", String(on));
  soundBtn.querySelector("b").textContent = on ? "On" : "Off";
});
soundBtn.addEventListener("click", () => sound.toggle());

const focusTop = () => { window.scrollTo({ top: 0 }); app.querySelector("h1")?.focus({ preventScroll: true }); };

/* Intro ------------------------------------------------------------------- */
function intro() {
  cancelAll();
  clearScene();
  renderProgress();
  const started = completed() > 0 && completed() < cases.length;
  const next = cases[state.index];
  app.innerHTML = `
  <section class="intro wrap">
    <div class="intro-copy">
      <p class="label sys-ok">&gt; ${esc(messages.loaded)}</p>
      <h1 tabindex="-1">MORAL.EXE</h1>
      <p class="lede">Six situations. Two choices each. Each one plays out to the point of no return, then pauses: you learn one more fact and get one chance to change your mind.</p>
      <p class="dim">There are no correct answers, and nobody is scoring you. Answers are anonymous, with no names, accounts or IP addresses, so you can see how other visitors chose. Best with sound on.</p>
      <div class="actions">
        ${started
          ? `<button class="btn primary" type="button" data-go="resume"><span class="caret" aria-hidden="true">&gt;</span> Resume at ${esc(next.id)}</button>
             <button class="btn" type="button" data-go="restart">Start over</button>`
          : `<button class="btn primary" type="button" data-go="start"><span class="caret" aria-hidden="true">&gt;</span> Begin simulation</button>`}
      </div>
    </div>
    <div class="window library">
      <div class="window-bar"><span class="title">CASE LIBRARY</span><span class="ctl" aria-hidden="true"><i></i><i></i></span></div>
      <ol class="cases">
        ${cases.map((c, i) => `
          <li class="${isDone(c) ? "done" : i === state.index ? "next" : "locked"}">
            <span class="cid">${esc(c.id)}</span>
            <span class="ctitle">${esc(c.title)}</span>
            <span class="cstate">${isDone(c) ? "Complete" : i === state.index ? "Next" : "Locked"}</span>
          </li>`).join("")}
      </ol>
    </div>
  </section>`;
  focusTop();
}

/* Case: the theatre ----------------------------------------------------------- */
const sentences = (text) => text.match(/[^.!?]+[.!?]+(\s|$)/g)?.map((s) => s.trim()) ?? [text];

// Fades lines in one by one. Returns false if the run was cancelled.
async function say(el, lines, r, { append = false, cls = "", pace = 1 } = {}) {
  if (!append) el.innerHTML = "";
  for (const text of lines) {
    if (r !== run) return false;
    const span = document.createElement("span");
    span.className = `line ${cls}`.trim();
    span.textContent = text;
    el.append(span, document.createTextNode(" "));
    await frame();
    span.classList.add("in");
    await wait((700 + text.length * 32) * pace);
  }
  return r === run;
}

// Shows two options. Hovering previews them in the scene. Resolves with the index clicked.
function ask(box, labels, toPreview, junction, r) {
  fast = false;
  box.innerHTML = labels.map((l, k) => `
    <button class="th-choice" type="button" data-k="${k}">
      <span class="key label" aria-hidden="true">${k + 1}</span><span class="tl">${esc(l)}</span><span class="confirm label" aria-hidden="true">Tap again to confirm</span>
    </button>`).join("");
  box.classList.add("in");
  const buttons = [...box.querySelectorAll(".th-choice")];
  return new Promise((resolve) => {
    let armed = null;
    buttons.forEach((b) => {
      const k = Number(b.dataset.k);
      const on = () => setPreview(toPreview(k), junction);
      const off = () => { if (armed == null) setPreview(null, junction); };
      b.addEventListener("pointerenter", on);
      b.addEventListener("focus", on);
      b.addEventListener("pointerleave", off);
      b.addEventListener("blur", off);
      b.addEventListener("click", () => {
        if (r !== run) return;
        if (touch && armed !== k) {
          armed = k;
          buttons.forEach((x) => x.classList.toggle("armed", x === b));
          on();
          return;
        }
        buttons.forEach((x) => { x.disabled = true; x.classList.toggle("picked", x === b); });
        sound.blip();
        resolve(k);
      });
    });
  });
}

async function playCase(i) {
  cancelAll();
  const r = run;
  state.index = i;
  const c = cases[i];
  delete state.answers[c.id];
  save();
  renderProgress(i);
  const cfg = scenes[c.scene];
  const junction = c.scene === "junction";

  app.innerHTML = `
  <section class="theatre text-${cfg.textAt}" aria-labelledby="case-title">
    <canvas class="th-scene" role="img" aria-label="${esc(c.alt)}"></canvas>
    <div class="th-shade" aria-hidden="true"></div>
    <div class="th-black" aria-hidden="true"></div>
    <div class="th-top label"><span>${esc(c.id)} · ${i + 1} of ${cases.length}</span><span class="th-status" aria-live="polite"></span></div>
    <div class="th-title">
      <p class="label">${esc(c.id)}</p>
      <h1 id="case-title" tabindex="-1">${esc(c.title)}</h1>
    </div>
    <div class="th-text">
      <p class="th-lines" aria-live="polite"></p>
      <div class="th-choices" role="group" aria-label="Your decision"></div>
    </div>
    <div class="th-final">
      <p class="th-q" aria-live="polite"></p>
      <div class="th-results" aria-live="polite"></div>
      <div class="th-end">
        <p class="label">&gt; ${esc(messages.noCorrect)}</p>
        <div class="end-row">
          <button class="btn" type="button" data-share>Share</button>
          <button class="btn primary" type="button" data-go="next">${i + 1 < cases.length ? "Next case" : "View summary"} <span class="caret" aria-hidden="true">&gt;</span></button>
        </div>
      </div>
    </div>
    <p class="th-hint label" aria-hidden="true">${touch ? "Tap" : "Click or press space"} to skip</p>
  </section>`;

  const th = app.querySelector(".theatre");
  const text = th.querySelector(".th-text");
  const lines = th.querySelector(".th-lines");
  const box = th.querySelector(".th-choices");
  const status = (t) => { th.querySelector(".th-status").textContent = t ? `> ${t}` : ""; };
  const hideText = async () => { text.classList.add("out"); box.classList.remove("in"); await wait(500); text.classList.remove("out"); lines.innerHTML = ""; box.innerHTML = ""; };

  mountScene(th.querySelector("canvas"), c.scene);
  window.scrollTo({ top: 0 });
  th.querySelector("h1").focus({ preventScroll: true });

  // Title card, then the scene fades up
  await frame();
  th.classList.add("title-in");
  await wait(1900);
  if (r !== run) return;
  th.classList.remove("title-in");
  th.classList.add("lit");
  await wait(1000);

  // Briefing
  if (!(await say(lines, sentences(c.brief), r))) return;
  const first = await ask(box, c.choices.map((ch) => ch.label), (k) => k, junction, r);
  if (r !== run) return;
  state.answers[c.id] = { first };
  save();
  scene.st.choice = first;
  scene.st.preview = null;
  status(messages.recorded);
  await hideText();
  status("RUNNING…");
  await phase("approach");
  if (r !== run) return;
  await phase("paused");
  status("SIMULATION PAUSED.");

  // New information
  if (!(await say(lines, sentences(c.reveal), r))) return;
  if (!(await say(lines, ["Does this change your decision?"], r, { append: true, cls: "dim", pace: 0.6 }))) return;
  const keepOrChange = await ask(box,
    [`Keep: ${c.choices[first].label}`, `Change to: ${c.choices[1 - first].label}`],
    (k) => (k === 0 ? first : 1 - first), junction, r);
  if (r !== run) return;
  const final = keepOrChange === 0 ? first : 1 - first;
  state.answers[c.id].final = final;
  save();
  renderProgress(i);
  const vote = sendVote(c.id, first, final);
  scene.st.final = final;
  if (junction && final !== first) scene.st.leverAt = performance.now();
  status(messages.recorded);
  await hideText();
  status("RUNNING…");
  await phase("outcome");
  if (r !== run) return;
  await phase("after");
  status(messages.complete);
  fast = false;
  await wait(1400);
  if (r !== run) return;

  // Fade to black, then the question
  th.classList.add("dark");
  await wait(1500);
  if (!(await say(th.querySelector(".th-q"), c.question[final], r, { pace: 1.35 }))) return;
  const totals = await Promise.race([vote, new Promise((res) => setTimeout(() => res(null), 3000))]);
  if (r !== run) return;
  shareText = caseShareText(c, final, totals);
  if (totals) await showResults(th.querySelector(".th-results"), c, final, totals, r);
  await wait(500);
  if (r !== run) return;
  th.classList.add("ended");
  th.querySelector("[data-go=next]").focus({ preventScroll: true });
}

/* Sharing --------------------------------------------------------------------- */
let shareText = "";
const gameUrl = () => new URL("./", location.href).href;

function caseShareText(c, final, t) {
  const picked = c.choices[final].label;
  let line = `I chose “${picked}”.`;
  if (t && t.total >= MIN_VOTES) {
    const same = final === 0 ? t.final0 : t.total - t.final0;
    line += ` ${pct(same, t.total)}% of ${t.total} visitors agreed.`;
  }
  return `MORAL.EXE · ${c.id} · ${c.title}\n${line}\nWhat would you do?`;
}

async function share(text) {
  const url = gameUrl();
  if (navigator.share) {
    try { await navigator.share({ title: "MORAL.EXE", text, url }); return; }
    catch (e) { if (e?.name === "AbortError") return; }
  }
  try {
    await navigator.clipboard.writeText(`${text}\n${url}`);
    notify("COPIED. PASTE IT WHEREVER HUMANS GATHER.");
  } catch {
    notify("SHARING ISN'T AVAILABLE HERE. COPY THE ADDRESS BAR INSTEAD.");
  }
}

/* Other visitors ----------------------------------------------------------- */
const pct = (n, d) => (d ? Math.round((n / d) * 100) : 0);

async function showResults(el, c, final, t, r) {
  if (t.total < MIN_VOTES) {
    el.innerHTML = `<p class="label">&gt; Results pending. Not enough humans yet.</p>
      <p class="label dim">${t.total} ${t.total === 1 ? "visitor has" : "visitors have"} decided so far.</p>`;
    el.classList.add("in");
    return;
  }
  const same = final === 0 ? t.final0 : t.total - t.final0;
  const target = pct(same, t.total);
  el.innerHTML = `
    <p class="label">Visitors to this site</p>
    <p class="r-big"><span data-n>0</span>%</p>
    <p class="r-line">also chose “${esc(c.choices[final].label)}”.</p>
    <p class="label dim">${pct(t.changed, t.total)}% changed their mind after the new information · ${t.total} visitors</p>`;
  el.classList.add("in");
  const n = el.querySelector("[data-n]");
  if (reducedMotion.matches) { n.textContent = target; return; }
  const start = performance.now();
  await new Promise((done) => {
    const step = (now) => {
      if (r !== run) return done();
      const k = Math.min(1, (now - start) / 1200);
      n.textContent = Math.round(target * (1 - (1 - k) ** 3));
      if (k < 1) requestAnimationFrame(step); else done();
    };
    requestAnimationFrame(step);
  });
}

/* Summary ----------------------------------------------------------------- */
function summary() {
  cancelAll();
  clearScene();
  renderProgress();
  const rows = cases.map((c) => ({ c, a: state.answers[c.id] }));
  const changed = rows.filter((r) => r.a.final !== r.a.first).length;
  const line = changed === 0
    ? "POSITIONS HELD UNDER NEW INFORMATION. NOTED."
    : changed <= 2 ? `SOME POSITIONS REVISED. ${messages.goodIdea}` : messages.unpredictable;

  app.innerHTML = `
  <section class="summary wrap">
    <p class="label sys-ok">&gt; ${esc(messages.complete)}</p>
    <h1 tabindex="-1">Your session</h1>
    <p class="lede">${esc(line)}</p>
    <div class="tiles">
      <div class="tile"><span class="big">${cases.length}</span><span class="label">Cases decided</span></div>
      <div class="tile"><span class="big">${changed}</span><span class="label">Times you changed your mind</span></div>
      <div class="tile"><span class="big">${cases.length - changed}</span><span class="label">Times you held your position</span></div>
      <div class="tile" data-majority hidden><span class="big"></span><span class="label">Times you sided with most visitors</span></div>
    </div>
    <div class="sum-one">
      <h2 class="label">Case by case</h2>
      <ol class="recap">
        ${rows.map(({ c, a }) => `
          <li>
            <span class="cid">${esc(c.id)} · ${esc(c.title)}</span>
            <span class="pick">${a.final !== a.first
              ? `${esc(c.choices[a.first].label)} <span class="arrow">→</span> <b>${esc(c.choices[a.final].label)}</b> <span class="label chg">Changed after new information</span>`
              : `<b>${esc(c.choices[a.final].label)}</b>`}</span>
            <span class="label agree" data-agree="${esc(c.id)}"></span>
          </li>`).join("")}
      </ol>
    </div>
    <div class="actions">
      <button class="btn primary" type="button" data-share-summary>Share your results</button>
      <a class="btn" href="../index.html"><span class="caret" aria-hidden="true">&lt;</span> Return to the facility</a>
      <button class="btn" type="button" data-go="restart">Run again</button>
    </div>
    <p class="dim small">Results describe visitors to this site, not humanity as a whole. Answers are anonymous: no names, accounts or IP addresses are stored.</p>
  </section>`;
  sound.notice();
  focusTop();
  shareText = `MORAL.EXE \u00b7 6 impossible decisions.\nI changed my mind ${changed} ${changed === 1 ? "time" : "times"}.\nWhat would you do?`;
  fillSummary(rows);
}

async function fillSummary(rows) {
  const all = await allResults();
  if (!all) return;
  let counted = 0, majority = 0;
  for (const { c, a } of rows) {
    const t = all[c.id];
    const el = app.querySelector(`[data-agree="${c.id}"]`);
    if (!el || !t || t.total < MIN_VOTES) continue;
    const same = a.final === 0 ? t.final0 : t.total - t.final0;
    const p = pct(same, t.total);
    el.textContent = `${p}% of ${t.total} visitors chose the same`;
    counted += 1;
    if (p > 50) majority += 1;
  }
  const tile = app.querySelector("[data-majority]");
  if (tile && counted) {
    tile.querySelector(".big").textContent = `${majority} of ${counted}`;
    tile.hidden = false;
    shareText = shareText.replace("\nWhat would you do?", `\nI sided with most visitors ${majority} out of ${counted} times.\nWhat would you do?`);
  }
}

/* Events ------------------------------------------------------------------ */
app.addEventListener("click", (e) => {
  if (e.target.closest("[data-share], [data-share-summary]")) { sound.blip(); share(shareText); return; }
  const go = e.target.closest("[data-go]")?.dataset.go;
  if (go) {
    sound.blip();
    if (go === "start" || go === "resume") playCase(state.index);
    else if (go === "restart") { state = { index: 0, answers: {} }; save(); playCase(0); }
    else if (go === "next") {
      if (state.index + 1 < cases.length) playCase(state.index + 1);
      else summary();
    }
    return;
  }
  if (e.target.closest(".theatre") && !e.target.closest("button")) skip();
});

document.addEventListener("keydown", (e) => {
  if (e.target.closest?.("input, textarea")) return;
  if (["1", "2"].includes(e.key)) {
    const btn = [...app.querySelectorAll(".th-choices.in .th-choice:not(:disabled)")][Number(e.key) - 1];
    if (btn) { btn.focus(); if (!touch) btn.click(); }
  } else if ((e.key === " " || e.key === "Enter") && app.querySelector(".theatre") && !e.target.closest("button, a")) {
    e.preventDefault();
    skip();
  }
});

/* Start ------------------------------------------------------------------- */
document.querySelectorAll("[data-site-name]").forEach((el) => (el.textContent = site.name));
if (completed() === cases.length) summary();
else intro();
