// SiteHeader, StatusIndicator and MobileMenu.
import { store } from "../lib/util.js";

export function initHeader({ visits }) {
  const header = document.querySelector(".site-header");
  const onScroll = () => header.classList.toggle("solid", window.scrollY > 24);
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  initStatus(visits);
  initMenu();
}

function initStatus(visits) {
  const panel = document.getElementById("status-panel");
  const toggles = document.querySelectorAll("[data-status-toggle]");
  const session = panel.querySelector("[data-session]");
  const scan = panel.querySelector("[data-scanlines]");
  panel.querySelector("[data-visits]").textContent = String(visits);

  const loaded = Date.now();
  let clock = 0;
  const tick = () => {
    const s = Math.floor((Date.now() - loaded) / 1000);
    session.textContent = `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  };

  const set = (open, from) => {
    panel.hidden = !open;
    toggles.forEach((t) => t.setAttribute("aria-expanded", String(open)));
    clearInterval(clock);
    if (open) { tick(); clock = setInterval(tick, 1000); }
    else if (from) from.focus();
  };

  toggles.forEach((t) => t.addEventListener("click", (e) => {
    e.stopPropagation();
    document.getElementById("mobile-menu").hidden = true;
    document.body.style.overflow = "";
    set(panel.hidden, null);
  }));
  document.addEventListener("click", (e) => { if (!panel.hidden && !panel.contains(e.target)) set(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !panel.hidden) set(false, toggles[0]); });

  // Scanline switch, remembered in this browser
  const applyScan = (on) => {
    document.documentElement.classList.toggle("no-scanlines", !on);
    scan.setAttribute("aria-pressed", String(on));
    scan.querySelector("b").textContent = on ? "On" : "Off";
  };
  applyScan(store.get("facility.scanlines", "on") === "on");
  scan.addEventListener("click", () => {
    const on = scan.getAttribute("aria-pressed") !== "true";
    store.set("facility.scanlines", on ? "on" : "off");
    applyScan(on);
  });
}

function initMenu() {
  const btn = document.querySelector(".menu-btn");
  const menu = document.getElementById("mobile-menu");
  const close = menu.querySelector("[data-close]");

  const set = (open) => {
    menu.hidden = !open;
    btn.setAttribute("aria-expanded", String(open));
    document.body.style.overflow = open ? "hidden" : "";
    (open ? close : btn).focus();
  };

  btn.addEventListener("click", () => set(true));
  close.addEventListener("click", () => set(false));
  menu.addEventListener("click", (e) => { if (e.target.closest("a")) set(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !menu.hidden) set(false); });
}
