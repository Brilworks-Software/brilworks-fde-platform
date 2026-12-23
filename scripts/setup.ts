// Creates the tables and the mentor account. Safe to run again: it updates the mentor's password.
import { readFileSync } from "node:fs";
import { Client } from "pg";
import { hashPassword } from "../api/password";

const email = process.env.MENTOR_EMAIL?.trim().toLowerCase(), password = process.env.MENTOR_PASSWORD;
const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!url || !email || !password) {
  console.error("Set DATABASE_URL, MENTOR_EMAIL and MENTOR_PASSWORD in .env first.");
  process.exit(1);
}
const db = new Client({ connectionString: url });
await db.connect();
await db.query(readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8"));
await db.query(
  `INSERT INTO users (email, password_hash, role) VALUES ($1, $2, 'mentor')
   ON CONFLICT (email) DO UPDATE SET password_hash = excluded.password_hash, role = 'mentor'`,
  [email, await hashPassword(password)]);
await db.query("DELETE FROM sessions WHERE user_id = (SELECT id FROM users WHERE email = $1)", [email]);
await db.end();
console.log(`Tables ready. Mentor account: ${email}`);
