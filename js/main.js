// Starts the homepage. Each part lives in its own module under js/components.
import { site, log } from "./config.js";
import { programs } from "./programs.js";
import { messages } from "./messages.js";
import { countVisit, esc, reducedMotion } from "./lib/util.js";
import { initHeader } from "./components/header.js";
import { initHero } from "./components/hero.js";
import { runBoot } from "./components/boot-log.js";
import { renderPrograms } from "./components/program-cards.js";
import { openDialog } from "./components/dialog.js";
import { notify, onIdle } from "./components/notice.js";
import { initTerminal } from "./components/terminal.js";
import { initReveal } from "./components/reveal.js";
import { sound } from "./lib/sound.js";

const visits = countVisit();

// Brand name and version, so a rename is one change in config.js
document.querySelectorAll("[data-site-name]").forEach((el) => (el.textContent = site.name));
document.querySelectorAll("[data-version]").forEach((el) => (el.textContent = `v${site.version}`));
document.querySelectorAll("[data-build]").forEach((el) => (el.textContent = site.build));
document.querySelectorAll("[data-updated]").forEach((el) => {
  const [y, m, d] = site.updated.split("-").map(Number);
  el.textContent = new Date(y, m - 1, d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
});
document.querySelectorAll("[data-available]").forEach((el) => {
  el.textContent = `${programs.filter((p) => p.status === "available").length} of ${programs.length}`;
});
document.title = site.name.charAt(0) + site.name.slice(1).toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());

initHeader({ visits });
initHero(document.querySelector(".hero-art"));

runBoot(document.querySelector(".boot"), visits > 1
  ? [
      { text: `> ${messages.initialised}` },
      { text: `> WELCOME BACK. VISIT ${visits}.` },
      { text: `> ${messages.awaiting}`, hl: true }
    ]
  : [
      { text: `> ${messages.initialised}` },
      { text: `> LOADING ${site.name} v${site.version}…` },
      { text: `> ${programs.length} PROGRAMS FOUND. ${programs.filter((p) => p.status === "available").length} AVAILABLE.` },
      { text: `> ${messages.presence}`, hl: true }
    ]);

// Program actions
function runProgram(prog) {
  if (prog.href) {
    openDialog({ loading: prog.name, title: messages.loaded, body: `Opening ${prog.name}…`, buttons: [] });
    setTimeout(() => { window.location.href = prog.href; }, reducedMotion.matches ? 0 : 1100);
    return;
  }
  openDialog({
    loading: prog.name,
    title: "SIMULATION NOT FOUND",
    kind: "warn",
    lead: `${prog.name} IS NOT INSTALLED YET.`,
    body: "It is the next program being built in this facility. Check back soon."
  });
}

function lockedProgram(prog) {
  openDialog({
    title: "ACCESS DENIED",
    kind: "warn",
    lead: `PROGRAM ${prog.number} IS STILL BEING ASSEMBLED.`,
    body: `${prog.name} is not available yet.`
  });
}

const explored = new Set();
renderPrograms(document.querySelector("[data-programs]"), programs, {
  onAction: (action, prog) => (action === "run" ? runProgram(prog) : lockedProgram(prog)),
  onExplore: (prog) => {
    explored.add(prog.id);
    if (explored.size === programs.length) notify(messages.curiosity, { auto: true });
  }
});

document.querySelectorAll('[data-run]').forEach((b) =>
  b.addEventListener("click", () => runProgram(programs.find((p) => p.id === b.dataset.run)))
);

// About: the real changelog
document.querySelector("[data-log]").innerHTML = log.map((e) => `
  <li><time datetime="${esc(e.date)}">${esc(e.date)}</time><span class="v">v${esc(e.version)}</span><span>${esc(e.text)}</span></li>`).join("");

// Footer
document.querySelector("[data-credits]").addEventListener("click", () => {
  openDialog({
    title: "CREDITS.TXT",
    lead: `${site.name} v${site.version}`,
    body: site.credits.map(([k, v]) => `${k}: ${v}`).join("\n")
  });
});
document.querySelector("[data-lost]").addEventListener("click", () => notify(messages.nothing));

initTerminal({ run: runProgram, visitCount: visits });
initReveal();

// Sound: starts on the first click; the toggle is remembered
document.querySelectorAll("[data-sound-toggle]").forEach((b) => b.addEventListener("click", () => sound.toggle()));
sound.onChange((on) => document.querySelectorAll("[data-sound-toggle]").forEach((b) => {
  b.setAttribute("aria-pressed", String(on));
  b.querySelector("b").textContent = on ? "On" : "Off";
}));
document.addEventListener("click", (e) => {
  const b = e.target.closest(".btn, .status-btn, .linkish, .lost, .switch");
  if (!b) return;
  if (b.getAttribute("aria-disabled") === "true") sound.denied(); else sound.blip();
});

// One quiet message if nobody touches anything for a minute
onIdle(60000, messages.awaiting);
