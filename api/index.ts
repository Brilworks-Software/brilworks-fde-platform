// Vercel runs the API from here, on the same address as the website: /api/...
import { Hono } from "hono";
import server from "../server/index.js";

const app = new Hono();
app.route("/api", server);

const handler = (request: Request) => app.fetch(request);
export const GET = handler, POST = handler, PUT = handler, PATCH = handler, DELETE = handler, OPTIONS = handler;
