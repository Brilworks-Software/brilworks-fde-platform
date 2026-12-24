# Brilworks FDE training

Learners sign in with an email and password. The mentor signs in with the mentor account and reviews their work.

| Part | Folder |
|---|---|
| Website (Vite) | `src`, `public`, `index.html` |
| API (Hono), at `/api` on the same address | `server`, started by `api/index.ts` |
| Database (Neon Postgres) | `db/schema.sql` |
| AI question ideas for the mentor, optional | `server/ai.ts` |

## Put it online with Vercel

1. Import this repository in Vercel. Keep the settings it suggests: `vercel.json` has the rest.
2. Add these Environment Variables before the first deploy:

| Name | Value |
|---|---|
| `DATABASE_URL` | Neon console > your project > Connect > the pooled connection string |
| `MENTOR_EMAIL` | the mentor's email |
| `MENTOR_PASSWORD` | the mentor's password |

3. Deploy. The build creates the tables and the mentor account by itself. It is safe to repeat.
4. Test it: `npm install`, fill in `.env`, then `npm run check -- https://your-site.vercel.app/api`

Optional, for the button "Suggest questions with AI": `NEON_AI_GATEWAY_BASE_URL`, `NEON_AI_GATEWAY_TOKEN` and, if you want one fixed model, `AI_MODEL`.

To change the mentor password, change `MENTOR_PASSWORD` in Vercel and redeploy.

<details><summary>Other way: website on Cloudflare, API on Neon Functions</summary>

`neon link`, `npm run deploy:api`, put the printed address in `.env` as `VITE_API_URL`, `npm run db:setup`, then `npm run deploy:web`. Last, set `APP_ORIGIN` to the website address and run `npm run deploy:api` again.

</details>

## Run it on your computer

`npm run dev:api` in one terminal and `npm run dev` in another, with `VITE_API_URL=http://localhost:8787` in `.env`.
Leave `APP_ORIGIN` empty while you do this.

## Lesson videos

`src/video-links.json` holds the address of each module's video, for example a Cloudinary link. Leave an address empty to use `public/videos/01.mp4`, `02.mp4` and so on.
`src/videos.json` lists the modules that show a video, and the start of each topic in seconds.

## Mentor overview

The mentor opens on Overview: progress, active time by module, step, weekday and hour, and facts worth asking about.
"Download work" makes three files, for one person or everyone: a text file with checking instructions for an AI, all answers as CSV, and time as CSV.

Active time counts while a module is open in full screen and the person is typing, moving, scrolling or watching the video. It stops after two minutes without activity. Work done before this was added has no recorded time. Times come from the learner's browser, so treat them as a guide.

## Good to know

- Emails are not verified, and there is no "forgot password". To reset a learner, delete their row in `users`; this also deletes their work.
- After 10 wrong passwords, an email is locked for 15 minutes.
- The AI button needs AI Gateway credits on your Neon account. Everything else works without them.
- Never put `.env` in Git.
