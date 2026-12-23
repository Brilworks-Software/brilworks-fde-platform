import { createHash, randomBytes } from "node:crypto";
import { Hono, type Context } from "hono";
import { cors } from "hono/cors";
import { bodyLimit } from "hono/body-limit";
import { HTTPException } from "hono/http-exception";
import { Pool } from "pg";
import { liveQuestions } from "./ai.js";
import { checkPassword, hashPassword } from "./password.js";

type User = { id: string; email: string; role: "learner" | "mentor" };
type Json = Record<string, unknown>;

const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
// an idle connection that closes must not stop the server
pool.on("error", (error) => console.error("Database connection closed:", error.message));

const MENTOR = (process.env.MENTOR_EMAIL ?? "").trim().toLowerCase();
const MAX_FAILURES = 10;
const sha = (text: string) => createHash("sha256").update(text).digest("hex");
const fail = (status: 400 | 401 | 403 | 404 | 409 | 429, message: string): never => {
  throw new HTTPException(status, { message });
};

const app = new Hono<{ Variables: { user: User } }>();
// Requests carry a bearer token, never cookies, so "*" is safe until APP_ORIGIN is set.
app.use("*", cors({
  origin: process.env.APP_ORIGIN || "*",
  allowHeaders: ["Authorization", "Content-Type"],
  allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
}));
app.use("*", bodyLimit({ maxSize: 300 * 1024 }));
app.onError((error, c) => {
  if (error instanceof HTTPException) return c.json({ error: error.message }, error.status);
  console.error(error);
  return c.json({ error: "Something went wrong on the server." }, 500);
});

async function body(c: Context): Promise<Json> {
  const data = await c.req.json().catch(() => null);
  if (!data || typeof data !== "object" || Array.isArray(data)) fail(400, "Send a JSON object.");
  return data as Json;
}

app.get("/health", async (c) => {
  await pool.query("SELECT 1");
  return c.json({ ok: true });
});

// Signs in, or creates an account when "create" is set. Emails are not verified.
app.post("/login", async (c) => {
  const input = await body(c);
  const email = String(input.email ?? "").trim().toLowerCase();
  const password = String(input.password ?? "");
  if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 200) fail(400, "Enter a valid email address.");
  if (password.length < 4 || password.length > 200) fail(400, "Use a password with at least 4 characters.");

  const failures = await pool.query(
    "SELECT count(*)::int AS n FROM login_failures WHERE email = $1 AND at > now() - interval '15 minutes'", [email]);
  if (failures.rows[0].n >= MAX_FAILURES) fail(429, "Too many wrong passwords. Wait 15 minutes and try again.");

  const found = await pool.query("SELECT id, email, role, password_hash FROM users WHERE email = $1", [email]);
  let user = found.rows[0];
  if (user && input.create) fail(409, "This email already has an account. Choose Sign in.");
  if (user) {
    if (!(await checkPassword(password, user.password_hash))) {
      await pool.query("INSERT INTO login_failures (email) VALUES ($1)", [email]);
      fail(401, "The password is not correct.");
    }
    await pool.query("DELETE FROM login_failures WHERE email = $1 OR at < now() - interval '1 day'", [email]);
  } else {
    if (email === MENTOR) fail(403, "The mentor account is not set up yet. Run npm run db:setup.");
    if (!input.create) return c.json({ isNew: true });
    const name = String(input.name ?? "").trim().replace(/\s+/g, " ").slice(0, 60);
    if (name.length < 2) fail(400, "Enter your full name.");
    // the account and the first progress record, which holds the name, are created together
    const made = await pool.query(
      `WITH person AS (INSERT INTO users (email, password_hash) VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING id, email, role),
            progress AS (INSERT INTO documents (owner_id, kind, data) SELECT id, 'work', jsonb_build_object('name', $3::text) FROM person)
       SELECT * FROM person`,
      [email, await hashPassword(password), name]);
    user = made.rows[0] ?? fail(409, "This email already has an account. Choose Sign in.");
  }

  const token = randomBytes(32).toString("base64url");
  await pool.query("DELETE FROM sessions WHERE expires_at < now()");
  await pool.query("INSERT INTO sessions VALUES ($1, $2, now() + interval '30 days')", [sha(token), user.id]);
  return c.json({ token, user: { id: user.id, email: user.email, role: user.role } });
});

// Everything below needs a signed-in user.
app.use("*", async (c, next) => {
  const token = c.req.header("authorization")?.replace(/^bearer /i, "");
  const { rows } = token
    ? await pool.query(
        `SELECT u.id, u.email, u.role FROM sessions s JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = $1 AND s.expires_at > now()`, [sha(token)])
    : { rows: [] };
  if (!rows[0]) fail(401, "Please sign in again.");
  c.set("user", rows[0]);
  await next();
});

app.get("/me", (c) => c.json(c.get("user")));

app.post("/logout", async (c) => {
  await pool.query("DELETE FROM sessions WHERE token_hash = $1", [sha(c.req.header("authorization")!.replace(/^bearer /i, ""))]);
  return c.json({ ok: true });
});

function mentorOnly(c: Context) {
  if (c.get("user").role !== "mentor") fail(403, "Only the mentor can do this.");
}

app.get("/people", async (c) => {
  mentorOnly(c);
  return c.json((await pool.query("SELECT id, email FROM users")).rows);
});

const KINDS = new Set(["work", "code", "review"]);
function target(c: Context, write: boolean) {
  const user: User = c.get("user");
  const { owner, kind } = c.req.param() as { owner: string; kind: string };
  const item = c.req.param("item") ?? "";
  if (!KINDS.has(kind) || !/^[0-9a-f-]{36}$/.test(owner)) fail(404, "Not found.");
  if (kind === "code" ? !/^m\d{1,2}-(s|e\d)$/.test(item) : item !== "") fail(404, "Not found.");
  const mentor = user.role === "mentor";
  if (!mentor && owner !== user.id) fail(404, "Not found.");
  if (write && kind === "review" && !mentor) fail(403, "Only the mentor can write a review.");
  return [owner, kind, item];
}

// The mentor's overview: every document of one kind.
app.get("/all/:kind", async (c) => {
  mentorOnly(c);
  const kind = c.req.param("kind");
  if (kind !== "work" && kind !== "review") fail(404, "Not found.");
  return c.json((await pool.query("SELECT owner_id AS id, data FROM documents WHERE kind = $1", [kind])).rows);
});

app.get("/code/:owner", async (c) => {
  const user = c.get("user"), owner = c.req.param("owner");
  if (!/^[0-9a-f-]{36}$/.test(owner) || (user.role !== "mentor" && owner !== user.id)) fail(404, "Not found.");
  return c.json((await pool.query("SELECT item AS id, data FROM documents WHERE owner_id = $1 AND kind = 'code'", [owner])).rows);
});

const DOC = "/doc/:owner/:kind/:item?";
app.get(DOC, async (c) => {
  const { rows } = await pool.query("SELECT data FROM documents WHERE owner_id = $1 AND kind = $2 AND item = $3", target(c, false));
  return c.json({ data: rows[0]?.data ?? null });
});

app.put(DOC, async (c) => {
  await pool.query(
    `INSERT INTO documents (owner_id, kind, item, data) VALUES ($1, $2, $3, $4)
     ON CONFLICT (owner_id, kind, item) DO UPDATE SET data = excluded.data, updated_at = now()`,
    [...target(c, true), JSON.stringify(await body(c))]);
  return c.json({ ok: true });
});

const isObject = (x: unknown): x is Json => !!x && typeof x === "object" && !Array.isArray(x);
function merge(old: Json, patch: Json): Json {
  const out = { ...old };
  for (const [key, value] of Object.entries(patch)) {
    if (key === "__proto__") continue;
    out[key] = isObject(value) ? merge(isObject(out[key]) ? (out[key] as Json) : {}, value) : value;
  }
  return out;
}

app.patch(DOC, async (c) => {
  const key = target(c, true), patch = await body(c);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query(
      "SELECT data FROM documents WHERE owner_id = $1 AND kind = $2 AND item = $3 FOR UPDATE", key);
    if (!rows[0]) fail(404, "Not found.");
    const data = JSON.stringify(merge(rows[0].data, patch));
    if (data.length > 1_000_000) fail(400, "This record is too large to save.");
    await client.query(
      "UPDATE documents SET data = $4, updated_at = now() WHERE owner_id = $1 AND kind = $2 AND item = $3", [...key, data]);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
  return c.json({ ok: true });
});

app.delete(DOC, async (c) => {
  await pool.query("DELETE FROM documents WHERE owner_id = $1 AND kind = $2 AND item = $3", target(c, true));
  return c.json({ ok: true });
});

// The mentor asks for live questions about one submission.
app.post("/questions", async (c) => {
  mentorOnly(c);
  const input = await body(c);
  const text = String(input.work ?? "").slice(0, 12_000);
  if (!text) fail(400, "There is no work to ask about.");
  const result = await liveQuestions(text);
  return "error" in result ? c.json(result, 503) : c.json(result);
});

export default app;
