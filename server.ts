import express from "express";
import dotenv from "dotenv";
import { resolveServerPort } from "./src/server/port";
import { attachFrontend, resolveFrontendMode } from "./src/server/attachFrontend";
import { registerRoutes } from "./src/server/routes";
import { isAiRateLimitActive } from "./src/server/rateLimit";
import { jsonBodyErrorHandler } from "./src/server/jsonBodyError";

dotenv.config();
dotenv.config({ path: ".env.local", override: true });

const app = express();
const PORT = resolveServerPort();

registerRoutes(app);
app.use(jsonBodyErrorHandler);

const frontendMode = resolveFrontendMode();
if (frontendMode === "vite-dev") {
  console.log("Starting in development mode with Vite middleware...");
} else if (frontendMode === "static") {
  console.log("Starting in production mode (serving dist/)...");
} else {
  console.log("Vercel serverless API mode — frontend served via vercel.json static.");
  if (!isAiRateLimitActive()) {
    console.warn(
      "AI rate-limit in-memory is disabled on Vercel (per-instance counters). " +
        "Use Vercel Firewall or an external store (e.g. Upstash Redis) for production protection.",
    );
  }
}

void attachFrontend(app, { port: PORT, listen: !process.env.VERCEL }).catch((err) => {
  console.error("Failed to attach frontend layer:", err);
  process.exitCode = 1;
});

export default app;