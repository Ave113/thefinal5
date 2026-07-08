import { GEMINI_FALLBACK_MODEL } from "../constants/geminiModels";

/** Cố định độ ngẫu nhiên khi sinh token — giảm lệch giữa các lần luận cùng lá số. */
export const AI_TEMPERATURE = 0.5;

/** Model dự phòng khi primary báo 503 / quá tải. */
export const FALLBACK_MODEL_ON_BUSY = GEMINI_FALLBACK_MODEL;

export const AI_MAX_OUTPUT_TOKENS = 13690;

export const buildAiConfig = (systemInstruction: string) => ({
  systemInstruction,
  temperature: AI_TEMPERATURE,
  maxOutputTokens: AI_MAX_OUTPUT_TOKENS,
});