import "./style.css";
import { run } from "./app.js";
import { ApiError, call, db, session, userService, type Session } from "./api";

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

let creating = false;
function mode(create: boolean) {
  creating = create;
  el("tin").setAttribute("aria-pressed", String(!create));
  el("tup").setAttribute("aria-pressed", String(create));
  el("fname").hidden = !create;
  el<HTMLInputElement>("name").required = create;
  el<HTMLInputElement>("password").autocomplete = create ? "new-password" : "current-password";
  el("lp").textContent = create
    ? "New here? Create your account once. Use a password with at least 4 characters."
    : "Welcome back. Sign in to continue your work.";
  button.textContent = create ? "Create account" : "Sign in";
  message.textContent = "";
}
el("tin").onclick = () => mode(false);
el("tup").onclick = () => mode(true);
el<HTMLInputElement>("showpw").onchange = (event) => {
  el<HTMLInputElement>("password").type = (event.target as HTMLInputElement).checked ? "text" : "password";
};
mode(false);

el<HTMLFormElement>("lf").onsubmit = async (event) => {
  event.preventDefault();
  const email = el<HTMLInputElement>("email").value.trim().toLowerCase(), password = el<HTMLInputElement>("password").value;
  const name = el<HTMLInputElement>("name").value.trim().replace(/\s+/g, " ");
  button.disabled = true;
  message.textContent = "";
  try {
    const result = await call<Session & { isNew?: boolean }>("POST", "/login", creating ? { email, password, name, create: true } : { email, password });
    if (result.isNew) message.textContent = `There is no account for ${email}. Check the email, or choose Create account above.`;
    else {
      session.set({ token: result.token, user: result.user });
      enter(result);
    }
  } catch (error) {
    message.textContent = error instanceof ApiError ? error.message : "Something went wrong. Try again.";
  }
  button.disabled = false;
};

const saved = session.get();
if (saved) enter(saved);
