// Runs the API on your computer without the Neon CLI.
import { serve } from "@hono/node-server";
import app from "../server/index.js";
const port = Number(process.env.API_PORT ?? 8787);
serve({ fetch: app.fetch, port }, () => console.log(`API on http://localhost:${port}`));
