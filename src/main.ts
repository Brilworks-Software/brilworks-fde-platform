import "./style.css";
import { run } from "./app.js";
import { setUpDisplay } from "./display";
import { ApiError, call, db, session, userService, type Session } from "./api";

setUpDisplay();
const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const button = el<HTMLButtonElement>("lgo"), message = el("lm");

function enter(s: Session) {
  el("login").hidden = true;
  run(
    { db, user: userService(s.user) },
    async (work: string) => (await call<{ questions: string[] }>("POST", "/questions", { work })).questions,
    async () => { await call("POST", "/logout", {}).catch(() => {}); session.set(null); location.hash = ""; location.reload(); },
  );
}

const field = (id: string) => el<HTMLInputElement>(id);
const LAST = "brilworks-last-email";
let creating = false;

function mode(create: boolean, focus = true) {
  creating = create;
  el("tin").setAttribute("aria-pressed", String(!create));
  el("tup").setAttribute("aria-pressed", String(create));
  el("fname").hidden = !create;
  el("pwh").hidden = !create;
  field("password").autocomplete = create ? "new-password" : "current-password";
  el("lt").textContent = create ? "Create your account" : "Welcome back";
  el("lp").textContent = create ? "You only do this once. Your progress is saved to it." : "Sign in to continue where you stopped.";
  button.textContent = create ? "Create account" : "Sign in";
  el("lsw").replaceChildren(create ? "Already have an account?" : "New here?", link(create ? "Sign in" : "Create an account", () => mode(!create)));
  message.textContent = "";
  ["name", "email", "password"].forEach((id) => mark(id, ""));
  if (focus) (create ? field("name") : field("email").value ? field("password") : field("email")).focus();
}

function link(text: string, onclick: () => void) {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = text;
  b.onclick = onclick;
  return b;
}

function mark(id: string, error: string) {
  el(id + "-e").textContent = error;
  error ? field(id).setAttribute("aria-invalid", "true") : field(id).removeAttribute("aria-invalid");
  return error;
}

// one clear message beside each field
const rules: Record<string, () => string> = {
  name: () => (creating && field("name").value.trim().length < 2 ? "Enter your full name." : ""),
  email: () => (/^\S+@\S+\.\S+$/.test(field("email").value.trim()) ? "" : "Enter an email address such as you@example.com."),
  password: () => (field("password").value.length >= 4 ? "" : creating ? "Use at least 4 characters." : "Enter your password."),
};
for (const id of Object.keys(rules)) {
  field(id).onblur = () => { if (field(id).value) mark(id, rules[id]()); };
  field(id).oninput = () => { if (el(id + "-e").textContent) mark(id, rules[id]()); };
}

el("tin").onclick = () => mode(false);
el("tup").onclick = () => mode(true);
el("showpw").onclick = () => {
  const show = field("password").type === "password";
  field("password").type = show ? "text" : "password";
  el("showpw").textContent = show ? "Hide" : "Show";
  el("showpw").setAttribute("aria-pressed", String(show));
  field("password").focus();
};

el<HTMLFormElement>("lf").onsubmit = async (event) => {
  event.preventDefault();
  if (button.disabled) return;
  const wrong = Object.keys(rules).filter((id) => mark(id, rules[id]()));
  if (wrong.length) return field(wrong[0]).focus();
  const email = field("email").value.trim().toLowerCase(), password = field("password").value;
  const name = field("name").value.trim().replace(/\s+/g, " "), label = button.textContent;
  button.disabled = true;
  button.classList.add("busy");
  button.textContent = creating ? "Creating your account" : "Signing in";
  message.textContent = "";
  try {
    const result = await call<Session & { isNew?: boolean }>("POST", "/login", creating ? { email, password, name, create: true } : { email, password });
    if (result.isNew) message.replaceChildren(`We could not find an account for ${email}. Check the email, or `, link("create an account", () => mode(true)), ".");
    else {
      try { localStorage.setItem(LAST, email); } catch { /* only a convenience */ }
      session.set({ token: result.token, user: result.user });
      return enter(result);
    }
  } catch (error) {
    if (error instanceof ApiError && error.status === 409) message.replaceChildren("This email already has an account. ", link("Sign in", () => mode(false)), ".");
    else if (error instanceof ApiError && error.status === 401) { mark("password", error.message); field("password").select(); }
    else message.textContent = error instanceof ApiError ? error.message : "Something went wrong. Try again.";
  } finally {
    button.disabled = false;
    button.classList.remove("busy");
    button.textContent = label;
  }
};

try { field("email").value = localStorage.getItem(LAST) ?? ""; } catch { /* only a convenience */ }
mode(false, matchMedia("(min-width: 861px)").matches);

const saved = session.get();
if (saved) enter(saved);
