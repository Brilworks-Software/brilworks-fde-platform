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

// The second press creates the account, so a typing mistake in the email does not make a new one by accident.
let createFor = "";
el<HTMLInputElement>("email").oninput = () => { createFor = ""; button.textContent = "Continue"; message.textContent = ""; };

el<HTMLFormElement>("lf").onsubmit = async (event) => {
  event.preventDefault();
  const email = el<HTMLInputElement>("email").value.trim().toLowerCase(), password = el<HTMLInputElement>("password").value;
  button.disabled = true;
  message.textContent = "";
  try {
    const result = await call<Session & { isNew?: boolean }>("POST", "/login", { email, password, create: createFor === email });
    if (result.isNew) {
      createFor = email;
      button.textContent = "Create account";
      message.textContent = `There is no account for ${email} yet. Check the email, then press Create account.`;
    } else {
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
