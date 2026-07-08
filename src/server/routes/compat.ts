import type { Express, Request, Response } from "express";
import { buildCompatUserPrompt } from "../../prompt/formatCompatPrompt";
import { COMPAT_SYSTEM_INSTRUCTION } from "../../prompt/systemInstructions";
import { jsonChartPayload } from "../bodyLimits";
import { assertChart12Palaces, requireApiKey } from "../chartGuards";
import { applyStarHallucinationGuard } from "../applyStarHallucinationGuard";
import {
  createGeminiClient,
  generateWithFallback,
  interpretResponse,
  resolveModelName,
  sendAiError,
} from "../gemini";
import { aiRateLimit } from "../rateLimit";

export const registerCompatRoute = (app: Express) => {
  app.post("/api/compat", jsonChartPayload, aiRateLimit, async (req: Request, res: Response) => {
    try {
      const { chartA, chartB, customApiKey, modelSelection } = req.body;
      if (!chartA || !chartB) return res.status(400).json({ error: "Cần đủ dữ liệu hai lá số để so hợp tuổi." });

      const compatGuardMsg = "Dữ liệu lá số không hợp lệ: một trong hai lá số thiếu thông tin 12 cung. Vui lòng an lại lá số đầy đủ trước khi so hợp tuổi.";
      if (!assertChart12Palaces(chartA, res, compatGuardMsg) ||
          !assertChart12Palaces(chartB, res, compatGuardMsg)) {
        return;
      }

      const resolved = requireApiKey(customApiKey, res);
      if (!resolved) return;

      const { apiKey } = resolved;
      const modelName = resolveModelName(modelSelection);
      const ai = createGeminiClient(apiKey);
      const prompt = buildCompatUserPrompt(chartA, chartB);

      const { response, finalModelName, fallbackUsed } = await generateWithFallback(
        ai,
        modelName,
        prompt,
        COMPAT_SYSTEM_INSTRUCTION,
      );
      const { text: rawResult, truncated } = interpretResponse(response);
      if (rawResult.length < 50 && !truncated) {
        return res.status(502).json({
          error: "Phản hồi trống bất thường. Vui lòng thử lại.",
          rateLimited: false,
        });
      }

      const guarded = await applyStarHallucinationGuard({
        ai,
        modelName: finalModelName,
        prompt,
        systemInstruction: COMPAT_SYSTEM_INSTRUCTION,
        chartData: { palaces: [...(chartA.palaces || []), ...(chartB.palaces || [])] },
        text: rawResult,
      });

      res.json({
        result: guarded.text,
        modelUsed: finalModelName,
        fallbackUsed,
        ...(truncated ? { truncated: true } : {}),
        ...(guarded.audit.warning ? { starAuditWarning: guarded.audit.warning } : {}),
        ...(guarded.retried ? { starAuditRetried: true } : {}),
      });
    } catch (error: any) {
      console.error("Lỗi so hợp tuổi:", error);
      sendAiError(res, error);
    }
  });
};