const summarizeChart = (c: any, label: string): string => {
  const palaces = Array.isArray(c?.palaces) ? c.palaces : [];
  const findPalace = (kw: string) => palaces.find((p: any) => String(p?.name || "").includes(kw));
  const menh = findPalace("Mệnh");
  const phu = findPalace("Phu Thê");
  const phuc = findPalace("Phúc");
  const tai = findPalace("Tài Bạch") || findPalace("Tài");
  const quan = findPalace("Quan Lộc") || findPalace("Quan") || findPalace("Sự Nghiệp");
  const di = findPalace("Thiên Di") || findPalace("Di");
  const starsOf = (p: any) => {
    if (!p) return "?";
    const major = (p.majorStars || []).map((s: any) => s.name).join(", ") || "Vô Chính Diệu";
    const minor = (p.minorStars || []).map((s: any) => s.name).join(", ");
    const adj = (p.adjectiveStars || []).map((s: any) => s.name).join(", ");
    const extras = [minor, adj].filter(Boolean).join(", ");
    const branch = p.earthlyBranch ? ` @${p.earthlyBranch}` : "";
    return `${major}${extras ? ` | phụ/sát: ${extras}` : ""}${branch}`;
  };
  return [
    `# LÁ SỐ ${label}: ${c?.name || "(không tên)"}`,
    `- Giới tính: ${c?.gender || "?"} | Cầm tinh: ${c?.zodiac || "?"} | Cục: ${c?.fiveElementsClass || "?"}`,
    `- Can chi năm sinh: ${c?.chineseDate || "?"} | Thiên can năm sinh: ${c?.birthHeavenlyStem || "?"}`,
    `- Mệnh: ${starsOf(menh)}`,
    `- Phu Thê: ${starsOf(phu)}`,
    `- Phúc Đức: ${starsOf(phuc)}`,
    `- Tài Bạch: ${starsOf(tai)}`,
    `- Quan Lộc: ${starsOf(quan)}`,
    `- Thiên Di: ${starsOf(di)}`,
  ].join("\n");
};

/** Build compat user prompt from two chart payloads. */
export const buildCompatUserPrompt = (chartA: any, chartB: any): string =>
  `${summarizeChart(chartA, "A")}\n\n${summarizeChart(chartB, "B")}\n\nHãy luận sự tương hợp giữa hai lá số trên.`;