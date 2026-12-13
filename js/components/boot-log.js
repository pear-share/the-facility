// BootLog: system lines that type themselves in. Any key or tap skips it.
import { reducedMotion } from "../lib/util.js";

/**
 * runBoot(el, lines)
 * lines: [{ text, hl }] — hl marks a highlighted (green) line.
 */
export function runBoot(el, lines) {
  el.textContent = "";
  const spans = lines.map((l, i) => {
    const s = document.createElement("span");
    s.className = [i === 0 && lines.length > 3 ? "first" : "", l.hl ? "hl" : ""].join(" ").trim();
    el.append(s);
    el.append(document.createTextNode("\n"));
    return s;
  });
  const caret = document.createElement("span");
  caret.className = "caret-block";
  caret.setAttribute("aria-hidden", "true");

  let li = 0, ci = 0, timer = 0, done = false;

  const finish = () => {
    if (done) return;
    done = true;
    clearTimeout(timer);
    spans.forEach((s, i) => (s.textContent = lines[i].text));
    el.append(caret);
    window.removeEventListener("keydown", finish);
    window.removeEventListener("pointerdown", finish);
  };

  const step = () => {
    if (li >= lines.length) return finish();
    const text = lines[li].text;
    ci += 1;
    spans[li].textContent = text.slice(0, ci);
    if (ci >= text.length) {
      li += 1;
      ci = 0;
      timer = setTimeout(step, 220);
    } else {
      timer = setTimeout(step, 16);
    }
  };

  if (reducedMotion.matches) return finish();
  window.addEventListener("keydown", finish);
  window.addEventListener("pointerdown", finish);
  timer = setTimeout(step, 350);
}
