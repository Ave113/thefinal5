import type { Express, Request, Response } from "express";
import { retrieveTuBinh, tuBinhToPromptText } from "../../knowledge/tuBinhKnowledge";
import { buildChartPromptContext } from "../../prompt/buildChartPromptContext";
import { buildChatChartContext } from "../../prompt/formatChatChartContext";
import { CHAT_SYSTEM_INSTRUCTION } from "../../prompt/systemInstructions";
import { jsonChatPayload } from "../bodyLimits";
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

const MAX_CHAT_HISTORY_TURNS = 5;

export const registerChatRoute = (app: Express) => {
  app.post("/api/chat", jsonChatPayload, aiRateLimit, async (req: Request, res: Response) => {
    try {
      const { baseInterpretation, chartData, history, question, customApiKey, modelSelection } = req.body;
      if (!question || !String(question).trim()) return res.status(400).json({ error: "Thiếu câu hỏi." });

      if (!assertChart12Palaces(
        chartData,
        res,
        "Dữ liệu lá số không hợp lệ: thiếu thông tin 12 cung. Vui lòng an lại lá số đầy đủ trước khi hỏi đáp.",
      )) {
        return;
      }

      const resolved = requireApiKey(customApiKey, res);
      if (!resolved) return;

      const { apiKey } = resolved;
      const modelName = resolveModelName(modelSelection);
      const ai = createGeminiClient(apiKey);
      const ctx = buildChartPromptContext(chartData);
      const chartContext = buildChatChartContext(ctx, chartData);

      let tuBinhKnowledgeStr = "";
      if (chartData?.baZi) {
        tuBinhKnowledgeStr = tuBinhToPromptText(
          retrieveTuBinh(
            { shiShen: ctx.shiShenList, elements: ctx.dominantElements, query: String(question) },
            7,
          ),
        );
      }

      const historyArr = (Array.isArray(history) ? history : []).slice(-MAX_CHAT_HISTORY_TURNS);
      const historyStr = historyArr
        .map((t: any) => `${t.role === "user" ? "Đương số" : "Minh Sư"}: ${String(t.content || "").trim()}`)
        .join("\n\n");

      const prompt = `--- DỮ LIỆU LÁ SỐ (sao THỰC CÓ — tra cứu trực tiếp ở đây) ---\n${chartContext}\n\n${tuBinhKnowledgeStr ? `--- KHO TRI THỨC TỬ BÌNH (BÁT TỰ) SÂU — truy hồi theo câu hỏi (dùng làm "sách" để luận Bát Tự CÓ CĂN CỨ, KHÔNG bịa; trình tự Vượng–Nhược → Dụng thần → Hỷ–Kỵ) ---\n${tuBinhKnowledgeStr}\n\n` : ""}--- BẢN LUẬN GIẢI LÁ SỐ GỐC (diễn giải đã có) ---\n${String(baseInterpretation || "(chưa có bản luận giải gốc — hãy luận dựa trên dữ liệu lá số ở trên)").trim()}\n\n${historyStr ? `--- CÁC LƯỢT HỎI ĐÁP TRƯỚC ĐÓ ---\n${historyStr}\n\n` : ""}--- CÂU HỎI MỚI CỦA ĐƯƠNG SỐ ---\n${String(question).trim()}\n\nHãy tra đúng cung/sao liên quan rồi trả lời trực diện, bám đúng lá số.`;

      const { response, finalModelName, fallbackUsed } = await generateWithFallback(
        ai,
        modelName,
        prompt,
        CHAT_SYSTEM_INSTRUCTION,
      );
      const { text: rawAnswer, truncated } = interpretResponse(response);
      if (rawAnswer.length < 10 && !truncated) {
        return res.status(502).json({
          error: "Phản hồi trống bất thường. Vui lòng thử lại.",
          rateLimited: false,
        });
      }

      const guarded = await applyStarHallucinationGuard({
        ai,
        modelName: finalModelName,
        prompt,
        systemInstruction: CHAT_SYSTEM_INSTRUCTION,
        chartData,
        text: rawAnswer,
      });

      res.json({
        answer: guarded.text,
        modelUsed: finalModelName,
        fallbackUsed,
        ...(truncated ? { truncated: true } : {}),
        ...(guarded.audit.warning ? { starAuditWarning: guarded.audit.warning } : {}),
        ...(guarded.retried ? { starAuditRetried: true } : {}),
      });
    } catch (error: any) {
      console.error("Lỗi hỏi đáp follow-up:", error);
      sendAiError(res, error);
    }
  });
};