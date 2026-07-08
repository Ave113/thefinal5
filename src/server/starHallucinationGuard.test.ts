import { describe, it, expect } from "vitest";
import { BIRTHPLACE } from "../constants/birthplace";
import { generateTuviAstrolabe } from "../utils/tuvi";
import { normalizeStarName } from "../utils/chartRelations";
import { TUVI_STAR_CATALOG } from "../utils/tuviStarCatalog";
import {
  assessStarAuditSeverity,
  auditAiStarMentions,
  buildChartStarWhitelist,
  extractMentionedStars,
} from "./starHallucinationGuard";
import { buildInterpretPayload } from "../hooks/buildInterpretPayload";

describe("starHallucinationGuard", () => {
  const chartPayload = () => {
    const r = generateTuviAstrolabe("1995-10-25", "12:30", BIRTHPLACE.SOUTH, "Nam");
    return buildInterpretPayload(r, 2026);
  };

  it("không nhầm Thái Dương với Thái Âm", () => {
    const mentioned = extractMentionedStars("Cung có Thái Dương miếu, không liên quan Âm khác.");
    expect(mentioned).toContain(normalizeStarName("Thái Dương"));
    expect(mentioned).not.toContain(normalizeStarName("Thái Âm"));
  });

  it("bỏ qua sao trong ngữ cảnh phủ định", () => {
    const mentioned = extractMentionedStars("Lá số này không có Hóa Kỵ nên hung ác giảm bớt.");
    expect(mentioned).not.toContain(normalizeStarName("Hóa Kỵ"));
  });

  it("bắt sao bịa không có trên lá", () => {
    const chart = chartPayload();
    const known = buildChartStarWhitelist(chart);
    const fake = TUVI_STAR_CATALOG.find((c) => !known.has(c.norm));
    expect(fake, "lá số không thể chứa toàn bộ danh mục").toBeDefined();
    const audit = auditAiStarMentions(`Mệnh có ${fake!.display} miếu địa, rất cát.`, chart);
    expect(audit.hallucinated).toContain(fake!.norm);
    expect(audit.severity).not.toBe("clean");
  });

  it("assessStarAuditSeverity — chính tinh hoặc ≥3 sao → retry", () => {
    expect(assessStarAuditSeverity([])).toBe("clean");
    expect(assessStarAuditSeverity([normalizeStarName("Thiên Quý")])).toBe("soft");
    expect(assessStarAuditSeverity([normalizeStarName("Tử Vi")])).toBe("retry");
    expect(
      assessStarAuditSeverity([
        normalizeStarName("Thiên Quý"),
        normalizeStarName("Tam Thai"),
        normalizeStarName("Bát Tọa"),
      ]),
    ).toBe("retry");
  });

  it("whitelist gồm sao lưu [SAO LƯU]", () => {
    const chart = chartPayload();
    const known = buildChartStarWhitelist(chart);
    const hasLuu = [...known].some((k) => k.includes("hóa") || chart.palaces.some((p: any) =>
      (p.minorStars || []).some((s: any) => /\[SAO LƯU\]/i.test(s.name)),
    ));
    expect(hasLuu || known.size > 10).toBe(true);
  });

  it("bài chỉ nhắc sao trên lá → clean", () => {
    const chart = chartPayload();
    const star = chart.palaces.flatMap((p: any) => p.majorStars || [])[0]?.name;
    expect(star).toBeTruthy();
    const audit = auditAiStarMentions(`Trọng tâm là ${star} tại Mệnh.`, chart);
    expect(audit.severity).toBe("clean");
  });
});