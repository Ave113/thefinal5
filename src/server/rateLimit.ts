import rateLimit from "express-rate-limit";
import type { Request, RequestHandler } from "express";

const RATE_LIMIT_MESSAGE = {
  error: "Quá nhiều yêu cầu, vui lòng thử lại sau ít phút.",
};

/** BYOK: quota của người dùng — bỏ qua rate-limit. Key server: siết chặt. */
export const SERVER_KEY_RATE_LIMIT_MAX = 5;
export const SERVER_KEY_RATE_LIMIT_WINDOW_MS = 60_000;

/**
 * Rate-limit AI routes.
 *
 * - Có BYOK trong body → bỏ qua (tiền/quota của họ).
 * - Dùng key server (không BYOK) → tối đa 5 req/phút/IP.
 *
 * Lưu ý Vercel serverless: counter in-memory không chia sẻ giữa instances/cold start
 * → hiệu lực hạn chế. Bật khi tự host (npm start); trên Vercel nên dùng Firewall/Redis.
 * Set RATE_LIMIT_FORCE=1 để ép bật trên Vercel (dev/test).
 */
export function isAiRateLimitActive(
  env: { VERCEL?: string; RATE_LIMIT_FORCE?: string } = process.env,
): boolean {
  if (env.RATE_LIMIT_FORCE === "1") return true;
  return !env.VERCEL;
}

export function shouldBypassAiRateLimit(req: Pick<Request, "body">): boolean {
  const byok = typeof req.body?.customApiKey === "string" ? req.body.customApiKey.trim() : "";
  return byok.length > 0;
}

export function createAiRateLimiter(
  env: { VERCEL?: string; RATE_LIMIT_FORCE?: string } = process.env,
): RequestHandler {
  if (!isAiRateLimitActive(env)) {
    return (_req, _res, next) => next();
  }

  const serverKeyLimiter = rateLimit({
    windowMs: SERVER_KEY_RATE_LIMIT_WINDOW_MS,
    max: SERVER_KEY_RATE_LIMIT_MAX,
    standardHeaders: true,
    legacyHeaders: false,
    message: RATE_LIMIT_MESSAGE,
  });

  return (req, res, next) => {
    if (shouldBypassAiRateLimit(req)) {
      next();
      return;
    }
    serverKeyLimiter(req, res, next);
  };
}

/** Middleware dùng chung cho /api/interpret, /api/chat, /api/compat. */
export const aiRateLimit = createAiRateLimiter();