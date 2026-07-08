import type { Response } from "express";

export const assertChart12Palaces = (chartData: any, res: Response, contextMsg: string): boolean => {
  if (!Array.isArray(chartData?.palaces) || chartData.palaces.length < 12) {
    res.status(400).json({ error: contextMsg });
    return false;
  }
  return true;
};

export type KeySource = "byok" | "server";

export interface ResolvedKey {
  apiKey: string;
  source: KeySource;
}

export const API_KEY_MISSING_MESSAGE =
  "Chưa có API key: nhập Gemini API Key cá nhân (BYOK), hoặc cấu hình GEMINI_API_KEY phía máy chủ.";

/** Ưu tiên key người dùng (BYOK); fallback key server nếu được phép. */
export const resolveApiKey = (
  customApiKey: unknown,
  env: { GEMINI_API_KEY?: string; ALLOW_SERVER_KEY?: string } = process.env,
): ResolvedKey | null => {
  const byok = typeof customApiKey === "string" ? customApiKey.trim() : "";
  if (byok) return { apiKey: byok, source: "byok" };

  const serverKey = env.GEMINI_API_KEY?.trim();
  if (serverKey && env.ALLOW_SERVER_KEY !== "0") {
    return { apiKey: serverKey, source: "server" };
  }
  return null;
};

export const requireApiKey = (
  customApiKey: unknown,
  res: Response,
  env: { GEMINI_API_KEY?: string; ALLOW_SERVER_KEY?: string } = process.env,
): ResolvedKey | null => {
  const resolved = resolveApiKey(customApiKey, env);
  if (!resolved) {
    res.status(400).json({ error: API_KEY_MISSING_MESSAGE });
    return null;
  }
  return resolved;
};