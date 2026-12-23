import { defineConfig } from "@neon/config/v1";

// Postgres is on every branch. Login is the app's own simple email and password.
export default defineConfig({
  aiGateway: true,
  functions: {
    api: {
      name: "Brilworks training API",
      source: "./server/index.ts",
      env: {
        MENTOR_EMAIL: { value: process.env.MENTOR_EMAIL, required: true },
        // Optional: allow only your site to call the API, for example https://training.example.com
        APP_ORIGIN: { value: process.env.APP_ORIGIN, required: false },
        // Optional: a model id from the AI Gateway. Empty = the cheapest one your account can use.
        AI_MODEL: { value: process.env.AI_MODEL, required: false },
      },
    },
  },
  branch: (branch) => (!branch.isDefault && !branch.exists ? { ttl: "7d" } : {}),
});
