// Tests every wired service end to end: npm run check
// It creates a test learner, uses it, and deletes it again.
import { Client } from "pg";
const API = (process.argv[2] ?? process.env.VITE_API_URL ?? "").replace(/\/$/, "");
if (!API) { console.error("Add the API address: npm run check -- https://your-site.vercel.app/api"); process.exit(1); }
const email = `check-${Date.now()}@example.com`, other = `other-${email}`;
let bad = 0;
const test = (name: string, ok: boolean, detail: unknown = "") => {
  if (!ok) bad++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : "  " + JSON.stringify(detail)}`);
};
async function call(method: string, path: string, token?: string, data?: unknown) {
  const res = await fetch(API + path, { method, body: data === undefined ? undefined : JSON.stringify(data),
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) } });
  return { status: res.status, body: (await res.json().catch(() => null)) as any };
}

let r = await call("GET", "/health"); test("Function answers and reaches Postgres", r.body?.ok === true, r);
r = await call("POST", "/login", undefined, { email, password: "test1234" }); test("A new email is offered an account", r.body?.isNew === true, r);
r = await call("POST", "/login", undefined, { email, password: "test1234", name: "Check Learner", create: true }); test("Account is created", !!r.body?.token, r);
const { token, user } = r.body;
r = await call("POST", "/login", undefined, { email, password: "test1234" }); test("The same login works again", r.body?.user?.id === user.id, r);
r = await call("POST", "/login", undefined, { email, password: "test1234", name: "Again", create: true }); test("An email cannot be registered twice", r.status === 409, r);
r = await call("GET", `/doc/${user.id}/work`, token); test("The name is stored with the account", r.body?.data?.name === "Check Learner", r);
r = await call("POST", "/login", undefined, { email, password: "wrong999" }); test("A wrong password is refused", r.status === 401, r);
r = await call("PUT", `/doc/${user.id}/work`, token, { name: "Check", m: { 1: { t: { 0: true } } } }); test("Progress is saved", r.status === 200, r);
r = await call("PATCH", `/doc/${user.id}/work`, token, { m: { 1: { t: { 1: true } } } });
r = await call("GET", `/doc/${user.id}/work`, token); test("Progress is merged and read back", r.body?.data?.m?.[1]?.t?.[0] && r.body.data.m[1].t[1], r);
r = await call("PUT", `/doc/${user.id}/code/m1-e3`, token, { lang: "python", code: "print(1)", out: "1" }); test("Code is saved", r.status === 200, r);
r = await call("PUT", `/doc/${user.id}/review`, token, { m: {} }); test("A learner cannot approve work", r.status === 403, r);
r = await call("GET", "/all/work", token); test("A learner cannot list everyone", r.status === 403, r);
const two = (await call("POST", "/login", undefined, { email: other, password: "test1234", name: "Check Learner", create: true })).body;
r = await call("GET", `/doc/${user.id}/work`, two.token); test("Another learner cannot read it", r.status === 404, r);
r = await call("GET", `/doc/${user.id}/work`); test("Without a login it is refused", r.status === 401, r);
const mentor = (await call("POST", "/login", undefined, { email: process.env.MENTOR_EMAIL, password: process.env.MENTOR_PASSWORD })).body;
test("The mentor can sign in", mentor?.user?.role === "mentor", mentor);
r = await call("GET", "/all/work", mentor?.token); test("The mentor sees the learner's work", !!r.body?.find?.((x: any) => x.id === user.id), r);
r = await call("PUT", `/doc/${user.id}/review`, mentor?.token, { m: { 1: { ok: true, score: 4 } } });
r = await call("GET", `/doc/${user.id}/review`, token); test("The learner sees the review", r.body?.data?.m?.[1]?.ok === true, r);
r = await call("POST", "/questions", mentor?.token, { work: "I used LEFT JOIN so that customers without tickets still appear." });
test("AI Gateway writes questions", Array.isArray(r.body?.questions), r.body); if (r.body?.questions) console.log("      model:", r.body.model, "\n     ", r.body.questions.join("\n      "));

const db = new Client({ connectionString: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL });
await db.connect(); await db.query("DELETE FROM users WHERE email = ANY($1)", [[email, other]]); await db.end();
console.log(bad ? `\n${bad} failed` : "\nAll passed"); process.exit(bad ? 1 : 0);
