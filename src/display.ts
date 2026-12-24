// Theme, text size and line spacing. Kept on this device and used on every screen.
type Theme = "auto" | "light" | "dark";
type Display = { theme: Theme; size: number; wide: boolean };
const KEY = "brilworks-display", SIZES = [90, 100, 110, 120, 135, 150, 175];
const root = document.documentElement, dark = matchMedia("(prefers-color-scheme: dark)");
const el = (id: string) => document.getElementById(id) as HTMLButtonElement;

let now: Display = { theme: "auto", size: 100, wide: false };
try {
  const old = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Display>;
  if (old.theme === "light" || old.theme === "dark") now.theme = old.theme;
  if (SIZES.includes(old.size ?? 0)) now.size = old.size!;
  now.wide = old.wide === true;
} catch { /* the defaults are fine */ }

function apply() {
  root.dataset.theme = now.theme === "auto" ? (dark.matches ? "dark" : "light") : now.theme;
  root.style.fontSize = now.size === 100 ? "" : `${now.size}%`;
  root.toggleAttribute("data-wide", now.wide);
  document.querySelectorAll<HTMLElement>("#disp [data-theme-is]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.themeIs === now.theme)));
  document.querySelectorAll<HTMLElement>("#disp [data-wide-is]").forEach((b) => b.setAttribute("aria-pressed", String((b.dataset.wideIs === "1") === now.wide)));
  el("dsize").textContent = `${now.size}%`;
  el("dless").disabled = now.size === SIZES[0];
  el("dmore").disabled = now.size === SIZES[SIZES.length - 1];
  place();
  dispatchEvent(new Event("display"));
}

// keep the menu just under the button that opened it
let opener: HTMLElement | null = null;
function place() {
  if (opener?.isConnected) el("disp").style.top = `${Math.max(8, Math.min(opener.getBoundingClientRect().bottom + 8, innerHeight - 260))}px`;
}

function change(patch: Partial<Display>) {
  now = { ...now, ...patch };
  try { localStorage.setItem(KEY, JSON.stringify(now)); } catch { /* it still works until the page closes */ }
  apply();
}
const step = (by: number) => change({ size: SIZES[Math.min(SIZES.length - 1, Math.max(0, SIZES.indexOf(now.size) + by))] });

export function setUpDisplay() {
  document.querySelectorAll<HTMLElement>("#disp [data-theme-is]").forEach((b) => { b.onclick = () => change({ theme: b.dataset.themeIs as Theme }); });
  document.querySelectorAll<HTMLElement>("#disp [data-wide-is]").forEach((b) => { b.onclick = () => change({ wide: b.dataset.wideIs === "1" }); });
  document.querySelectorAll<HTMLElement>(".aa").forEach((b) => b.addEventListener("click", () => { opener = b; place(); }));
  el("dless").onclick = () => step(-1);
  el("dmore").onclick = () => step(1);
  el("dreset").onclick = () => change({ theme: "auto", size: 100, wide: false });
  dark.addEventListener("change", apply);
  apply();
}
