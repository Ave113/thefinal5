/**
 * Entrypoint serverless Vercel — vercel.json rewrite /api/* → /api/index.
 * Dev/prod Node: dùng trực tiếp server.ts (npm run dev | npm start).
 */
import app from "../server";

export default app;
