# Brilworks FDE training

Learners sign in with an email and password. The mentor signs in with the mentor account and reviews their work.

| Part | Where | Folder |
|---|---|---|
| Website (Vite) | Cloudflare | `src`, `public`, `index.html` |
| API (Hono) | Neon Function `api` | `api` |
| Database | Neon Postgres | `db/schema.sql` |
| AI question ideas for the mentor | Neon AI Gateway | `api/ai.ts` |

## Put it online

You need Node.js 22 or later. Run these in this folder.

1. Install: `npm install` and `npm i -g neon@latest`
2. Copy `.env.example` to a new file named `.env`.
3. Sign in to Neon: `neon login`
4. Preview, then deploy: `neon config plan --env .env`, then `npm run deploy:api`.
   This uses the project and branch in the `.neon` file. That file is not in Git: after a fresh clone, run `neon link` first.
   It prints the address of the function `api`. Put it in `.env` as `VITE_API_URL`.
5. Create the tables and the mentor account: `npm run db:setup`
6. Test every service: `npm run check`. It makes two test learners and deletes them again.
7. Put the website online: `npx wrangler login`, then `npm run deploy:web`. It prints the website address.
8. Put that address in `.env` as `APP_ORIGIN` and run `npm run deploy:api` again.
   Now only your website can call the API from a browser.

## Run it on your computer

`npm run dev:api` in one terminal and `npm run dev` in another, with `VITE_API_URL=http://localhost:8787` in `.env`.
Leave `APP_ORIGIN` empty while you do this.

## Lesson videos

`src/video-links.json` holds the address of each module's video, for example a Cloudinary link. Leave an address empty to use `public/videos/01.mp4`, `02.mp4` and so on.
`src/videos.json` lists the finished videos and the start of each topic in seconds.

## Good to know

- Change the mentor password: edit `MENTOR_PASSWORD` in `.env` and run `npm run db:setup` again.
- Emails are not verified, and there is no "forgot password". To reset a learner, delete their row in `users`; this also deletes their work.
- After 10 wrong passwords, an email is locked for 15 minutes.
- The AI button needs AI Gateway credits on your Neon account. Everything else works without them.
- Never put `.env` in Git.
