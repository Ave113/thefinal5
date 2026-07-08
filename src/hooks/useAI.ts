import React from "react";
import { DEFAULT_GEMINI_MODEL, type GeminiModelSelection } from "../constants/geminiModels";
import { generateTuviAstrolabe } from "../utils/tuvi";
import type { ChatTurn, SavedInterpretation, SavedProfile } from "../types";
import { buildInterpretPayload } from "./buildInterpretPayload";

export function useAI() {
  const [apiKey, setApiKey] = React.useState("");
  const [modelSelection, setModelSelection] = React.useState<GeminiModelSelection>(DEFAULT_GEMINI_MODEL);
  const [retryCountdown, setRetryCountdown] = React.useState(0);

  const [interpretation, setInterpretation] = React.useState<string | null>(null);
  const [aiLoading, setAiLoading] = React.useState(false);
  const [aiError, setAiError] = React.useState<string | null>(null);
  const [modelUsedResult, setModelUsedResult] = React.useState("");
  const [fallbackUsedResult, setFallbackUsedResult] = React.useState(false);

  const [chatTurns, setChatTurns] = React.useState<ChatTurn[]>([]);
  const [lastChartPayload, setLastChartPayload] = React.useState<any | null>(null);
  const [chatLoading, setChatLoading] = React.useState(false);
  const [chatError, setChatError] = React.useState<string | null>(null);

  const [compareTargetId, setCompareTargetId] = React.useState<string | null>(null);
  const [compatResult, setCompatResult] = React.useState<string | null>(null);
  const [compatLoading, setCompatLoading] = React.useState(false);
  const [compatError, setCompatError] = React.useState<string | null>(null);

  React.useEffect(() => {
    const savedKey = localStorage.getItem("tuvi_byok_key");
    if (savedKey) setApiKey(savedKey);
  }, []);

  React.useEffect(() => {
    if (retryCountdown <= 0) return;
    const interval = setInterval(() => setRetryCountdown((prev) => prev - 1), 1000);
    return () => clearInterval(interval);
  }, [retryCountdown]);

  const resetForRecalculation = React.useCallback(() => {
    setInterpretation(null);
    setAiError(null);
  }, []);

  const restoreFromSaved = React.useCallback((saved?: SavedInterpretation) => {
    if (saved?.content) {
      setInterpretation(saved.content);
      setModelUsedResult(saved.modelUsed || "");
      setChatTurns(Array.isArray(saved.chat) ? saved.chat : []);
      setLastChartPayload(saved.chartData ?? null);
    } else {
      setInterpretation(null);
      setChatTurns([]);
      setLastChartPayload(null);
    }
    setChatError(null);
  }, []);

  const resetCompat = React.useCallback(() => {
    setCompatResult(null);
    setCompatError(null);
    setCompareTargetId(null);
  }, []);

  const handleTriggerInterpret = React.useCallback(
    async (
      calculated: any,
      transitYear: number,
      persistInterpretation: (patch: Partial<SavedInterpretation>) => void,
    ) => {
      if (!calculated) return;

      setAiLoading(true);
      setAiError(null);
      setInterpretation(null);
      setModelUsedResult("");
      setFallbackUsedResult(false);

      const formattedPayload = buildInterpretPayload(calculated, transitYear);

      try {
        const response = await fetch("/api/interpret", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chartData: formattedPayload,
            customApiKey: apiKey.trim(),
            modelSelection,
          }),
        });

        const data = await response.json();
        if (!response.ok) {
          if (data.rateLimited && data.retryAfter) setRetryCountdown(data.retryAfter);
          throw new Error(data.error || "Lỗi bất định từ dịch vụ AI.");
        }

        setInterpretation(data.interpretation);
        setModelUsedResult(data.modelUsed || DEFAULT_GEMINI_MODEL);
        setFallbackUsedResult(!!data.fallbackUsed);
        setLastChartPayload(formattedPayload);
        setChatTurns([]);

        persistInterpretation({
          content: data.interpretation,
          modelUsed: data.modelUsed || DEFAULT_GEMINI_MODEL,
          transitYear,
          createdAt: new Date().toISOString(),
          chat: [],
          chartData: formattedPayload,
        });
      } catch (err: any) {
        console.error(err);
        setAiError(err.message || "Không thể kết nối với máy chủ AI luận giải.");
      } finally {
        setAiLoading(false);
      }
    },
    [apiKey, modelSelection],
  );

  const handleAskFollowUp = React.useCallback(
    async (question: string, persistInterpretation: (patch: Partial<SavedInterpretation>) => void) => {
      const q = question.trim();
      if (!q || !interpretation) return;

      setChatLoading(true);
      setChatError(null);
      const history = [...chatTurns];
      const nextTurns: ChatTurn[] = [...chatTurns, { role: "user", content: q }];
      setChatTurns(nextTurns);

      try {
        const response = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            baseInterpretation: interpretation,
            chartData: lastChartPayload,
            history,
            question: q,
            customApiKey: apiKey.trim(),
            modelSelection,
          }),
        });
        const data = await response.json();
        if (!response.ok) {
          if (data.rateLimited && data.retryAfter) setRetryCountdown(data.retryAfter);
          throw new Error(data.error || "Lỗi bất định từ dịch vụ AI.");
        }
        const finalTurns: ChatTurn[] = [...nextTurns, { role: "assistant", content: data.answer }];
        setChatTurns(finalTurns);
        persistInterpretation({ chat: finalTurns });
      } catch (err: any) {
        console.error(err);
        setChatError(err.message || "Không thể kết nối máy chủ hỏi đáp.");
        setChatTurns(history);
      } finally {
        setChatLoading(false);
      }
    },
    [apiKey, modelSelection, interpretation, chatTurns, lastChartPayload],
  );

  const buildCompatChart = React.useCallback((p: SavedProfile) => {
    const r = generateTuviAstrolabe(
      p.solarDate,
      p.solarTime,
      p.birthplace,
      p.gender,
      p.originalTimezoneOffset ?? 7,
    );
    const chart = r.chart;
    return {
      name: p.name,
      gender: chart.gender,
      zodiac: chart.zodiac,
      fiveElementsClass: chart.fiveElementsClass,
      chineseDate: chart.chineseDate,
      palaces: (chart.palaces || []).map((pa: any) => ({
        name: pa.name,
        earthlyBranch: pa.earthlyBranch,
        majorStars: (pa.majorStars || []).map((s: any) => ({ name: s.name })),
        minorStars: (pa.minorStars || []).map((s: any) => ({ name: s.name })),
        adjectiveStars: (pa.adjectiveStars || []).map((s: any) => ({ name: s.name })),
      })),
    };
  }, []);

  const handleCompareProfiles = React.useCallback(
    async (activeProfileId: string | null, savedProfiles: SavedProfile[]) => {
      if (!activeProfileId || !compareTargetId || activeProfileId === compareTargetId) {
        setCompatError("Hãy chọn một hồ sơ KHÁC để so hợp tuổi.");
        return;
      }
      const profA = savedProfiles.find((p) => p.id === activeProfileId);
      const profB = savedProfiles.find((p) => p.id === compareTargetId);
      if (!profA || !profB) {
        setCompatError("Không tìm thấy hồ sơ để so sánh. Vui lòng lưu hồ sơ trước.");
        return;
      }

      setCompatLoading(true);
      setCompatError(null);
      setCompatResult(null);
      try {
        const response = await fetch("/api/compat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chartA: buildCompatChart(profA),
            chartB: buildCompatChart(profB),
            customApiKey: apiKey.trim(),
            modelSelection,
          }),
        });
        const data = await response.json();
        if (!response.ok) {
          if (data.rateLimited && data.retryAfter) setRetryCountdown(data.retryAfter);
          throw new Error(data.error || "Lỗi bất định từ dịch vụ AI.");
        }
        setCompatResult(data.result);
      } catch (err: any) {
        console.error(err);
        setCompatError(err.message || "Không thể kết nối máy chủ so hợp tuổi.");
      } finally {
        setCompatLoading(false);
      }
    },
    [apiKey, modelSelection, compareTargetId, buildCompatChart],
  );

  return {
    apiKey,
    setApiKey,
    modelSelection,
    setModelSelection,
    retryCountdown,
    interpretation,
    aiLoading,
    aiError,
    modelUsedResult,
    fallbackUsedResult,
    chatTurns,
    chatLoading,
    chatError,
    compareTargetId,
    setCompareTargetId,
    compatResult,
    compatLoading,
    compatError,
    resetForRecalculation,
    restoreFromSaved,
    resetCompat,
    handleTriggerInterpret,
    handleAskFollowUp,
    handleCompareProfiles,
  };
}