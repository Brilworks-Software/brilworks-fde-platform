// Creates the tables and the mentor account. Safe to run again: it updates the mentor's password.
import { readFileSync } from "node:fs";
import { Client } from "pg";
import { checkPassword, hashPassword } from "../server/password.js";

const email = process.env.MENTOR_EMAIL?.trim().toLowerCase(), password = process.env.MENTOR_PASSWORD;
const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!url || !email || !password) {
  console.error("Missing settings: DATABASE_URL, MENTOR_EMAIL and MENTOR_PASSWORD are all needed (in .env, or under Environment Variables on Vercel).");
  process.exit(1);
}
const db = new Client({ connectionString: url });
await db.connect();
await db.query(readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8"));
const { rows } = await db.query("SELECT password_hash, role FROM users WHERE email = $1", [email]);
const same = rows[0]?.role === "mentor" && (await checkPassword(password, rows[0].password_hash));
if (!same) await db.query(
  `INSERT INTO users (email, password_hash, role) VALUES ($1, $2, 'mentor')
   ON CONFLICT (email) DO UPDATE SET password_hash = excluded.password_hash, role = 'mentor'`,
  [email, await hashPassword(password)]);
// a new password signs the mentor out everywhere
if (!same) await db.query("DELETE FROM sessions WHERE user_id = (SELECT id FROM users WHERE email = $1)", [email]);
await db.end();
console.log(`Tables ready. Mentor account: ${email}`);
