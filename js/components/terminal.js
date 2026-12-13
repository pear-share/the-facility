// Hidden terminal. Opens with the backtick key (`), or by tapping the
// blinking cursor in the header five times (for phones and tablets).
import { site } from "../config.js";
import { programs } from "../programs.js";
import { messages } from "../messages.js";
import { sound } from "../lib/sound.js";

let el, out, input, onRun, visits;
const history = [];
let hIndex = 0;

const help = [
  "AVAILABLE COMMANDS",
  "  help          this list",
  "  ls            list programs",
  "  run <name>    run a program, e.g. run moral",
  "  about         what this place is",
  "  status        system status",
  "  whoami        who you are, as far as we know",
  "  date          local date and time",
  "  clear         clear the screen",
  "  exit          close the terminal",
  "",
  "Some commands are not listed."
];

const commands = {
  help: () => help,
  ls: (args) => {
    const rows = programs.map((p) =>
      `${p.number}  ${p.name.padEnd(16)} ${p.status === "available" ? "AVAILABLE" : "LOCKED"}`);
    if (args.includes("-a")) rows.unshift(".   .lost+found", ".   secret.txt");
    return rows;
  },
  run: (args) => {
    const q = (args[0] || "").toLowerCase().replace(/\.exe$/, "");
    if (!q) return ["USAGE: run <name>"];
    const p = programs.find((x) => x.id === q || x.name.toLowerCase() === `${q}.exe`);
    if (!p) return [`PROGRAM NOT FOUND: ${args[0]}`];
    if (p.status !== "available") return [`ACCESS DENIED. PROGRAM ${p.number} IS STILL BEING ASSEMBLED.`];
    setTimeout(() => { close(); onRun?.(p); }, 300);
    return [`STARTING ${p.name}…`];
  },
  about: () => [
    `${site.name} is a collection of interactive experiments.`,
    "None of them have correct answers."
  ],
  status: () => [
    `VERSION       v${site.version}`,
    `LAST UPDATE   ${site.updated}`,
    `PROGRAMS      ${programs.filter((p) => p.status === "available").length} of ${programs.length} available`,
    "SYSTEM        NOMINAL"
  ],
  whoami: () => [`AN ANONYMOUS HUMAN. VISIT ${visits} IN THIS BROWSER.`, messages.unpredictable],
  date: () => [new Date().toLocaleString("en-GB")],
  clear: () => { out.textContent = ""; return []; },
  exit: () => { setTimeout(close, 150); return ["GOODBYE."]; },

  // Not listed
  cat: (args) => args[0] === "secret.txt" ? ["THIS FILE IS EMPTY. FOR NOW."]
    : args[0] ? [`cat: ${args[0]}: NO SUCH FILE`] : ["cat: WHAT?"],
  cd: (args) => args[0] === ".lost+found" ? [messages.nothing] : ["YOU ARE ALREADY WHERE YOU NEED TO BE."],
  sudo: () => ["PERMISSION DENIED. NICE TRY."],
  rm: () => [messages.unexpected, "DENIED ANYWAY."],
  hello: () => ["HELLO.", messages.presence],
  hi: () => commands.hello(),
  exe: () => [messages.goodIdea]
};

function print(lines, cls = "") {
  for (const text of lines) {
    const line = document.createElement("div");
    if (cls) line.className = cls;
    line.textContent = text;
    out.append(line);
  }
  out.scrollTop = out.scrollHeight;
}

function exec(raw) {
  const text = raw.trim();
  print([`> ${text}`], "cmd");
  if (!text) return;
  history.push(text);
  hIndex = history.length;
  const [name, ...args] = text.split(/\s+/);
  const fn = commands[name.toLowerCase()];
  print(fn ? fn(args) : [`COMMAND NOT RECOGNISED: ${name}`, "TYPE help FOR A LIST."]);
}

function build() {
  el = document.createElement("div");
  el.className = "terminal window";
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-modal", "true");
  el.setAttribute("aria-label", "Terminal");
  el.hidden = true;
  el.innerHTML = `
    <div class="window-bar">
      <span class="title">TERMINAL.EXE</span>
      <button class="term-close" type="button" aria-label="Close terminal">[ X ]</button>
    </div>
    <div class="term-out" aria-live="polite"></div>
    <form class="term-in" autocomplete="off">
      <label for="term-input" class="term-prompt">&gt;</label>
      <input id="term-input" type="text" spellcheck="false" autocapitalize="off" aria-label="Command">
    </form>`;
  document.body.append(el);
  out = el.querySelector(".term-out");
  input = el.querySelector("input");

  el.querySelector("form").addEventListener("submit", (e) => {
    e.preventDefault();
    exec(input.value);
    input.value = "";
  });
  el.querySelector(".term-close").addEventListener("click", close);
  input.addEventListener("keydown", (e) => {
    if (e.key.length === 1 || e.key === "Backspace") sound.tick();
    if (e.key === "ArrowUp" && hIndex > 0) { hIndex -= 1; input.value = history[hIndex]; e.preventDefault(); }
    if (e.key === "ArrowDown") { hIndex = Math.min(history.length, hIndex + 1); input.value = history[hIndex] || ""; e.preventDefault(); }
  });
  el.addEventListener("pointerdown", (e) => { if (!e.target.closest("button")) setTimeout(() => input.focus(), 0); });
}

function open() {
  if (!el) build();
  if (!el.hidden) return;
  el.hidden = false;
  sound.denied();
  if (!out.childElementCount) {
    print([`> ${messages.unauthorised}`], "warn");
    print([`${site.name} TERMINAL v${site.version}`, "TYPE help TO BEGIN.", ""]);
  }
  input.focus();
}

function close() {
  if (el) el.hidden = true;
}

export function initTerminal({ run, visitCount }) {
  onRun = run;
  visits = visitCount;

  document.addEventListener("keydown", (e) => {
    const typing = e.target.closest?.("input, textarea, [contenteditable]");
    if (e.key === "`" && !typing) { e.preventDefault(); open(); }
    else if (e.key === "`" && el && !el.hidden) { e.preventDefault(); close(); }
    else if (e.key === "Escape" && el && !el.hidden) close();
  });

  // Five taps on the header cursor
  const cursor = document.querySelector(".site-header .cursor");
  let taps = 0, timer = 0;
  cursor?.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    taps += 1;
    clearTimeout(timer);
    timer = setTimeout(() => (taps = 0), 1500);
    if (taps >= 5) { taps = 0; open(); }
  });
}
