// SystemDialog: a retro window that pops up over the page.
import { reducedMotion } from "../lib/util.js";

let dlg = null;

function build() {
  dlg = document.createElement("dialog");
  dlg.className = "sysdlg window";
  dlg.setAttribute("aria-labelledby", "sysdlg-title");
  dlg.innerHTML = `
    <div class="window-bar">
      <span class="title" id="sysdlg-title"></span>
      <span class="ctl" aria-hidden="true"><i></i><i></i></span>
    </div>
    <div class="window-body">
      <div class="loading" hidden>
        <span class="label"></span>
        <span class="track"><span class="fill"></span></span>
      </div>
      <div class="msg" aria-live="polite"></div>
      <div class="btns"></div>
    </div>`;
  document.body.append(dlg);
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
}

/**
 * openDialog({ title, lead, body, kind, loading, buttons })
 * kind: "info" | "warn". loading: optional label shown with a progress bar first.
 */
export function openDialog({ title, lead = "", body = "", kind = "info", loading = null, buttons = [{ label: "OK" }] }) {
  if (!dlg) build();
  const titleEl = dlg.querySelector(".title");
  const load = dlg.querySelector(".loading");
  const fill = dlg.querySelector(".fill");
  const msg = dlg.querySelector(".msg");
  const btns = dlg.querySelector(".btns");

  const showMessage = () => {
    titleEl.textContent = title;
    titleEl.classList.toggle("warn", kind === "warn");
    load.hidden = true;
    msg.hidden = false;
    msg.innerHTML = "";
    if (lead) {
      const s = document.createElement("strong");
      s.textContent = lead;
      msg.append(s);
    }
    msg.append(document.createTextNode(body));
    btns.hidden = false;
    btns.querySelector("button")?.focus();
  };

  btns.innerHTML = "";
  for (const b of buttons) {
    const el = document.createElement("button");
    el.type = "button";
    el.className = b.primary ? "btn primary" : "btn";
    el.textContent = b.label;
    el.addEventListener("click", () => { dlg.close(); b.onClick?.(); });
    btns.append(el);
  }

  if (typeof dlg.showModal === "function") { if (!dlg.open) dlg.showModal(); }
  else dlg.setAttribute("open", "");

  if (loading && !reducedMotion.matches) {
    titleEl.textContent = loading;
    titleEl.classList.remove("warn");
    load.hidden = false;
    load.querySelector(".label").textContent = `LOADING ${loading}`;
    msg.hidden = true;
    btns.hidden = true;
    fill.style.transition = "none";
    fill.style.width = "0";
    void fill.offsetWidth;
    fill.style.transition = "";
    fill.style.width = "100%";
    setTimeout(showMessage, 760);
  } else {
    showMessage();
  }
}
