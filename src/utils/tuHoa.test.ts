import { describe, it, expect } from "vitest";
import { stemIndexByYear, stemNameByYear } from "./tuHoa";

describe("stemIndexByYear / stemNameByYear", () => {
  it("index 0–9 theo năm % 10 (Canh … Kỷ)", () => {
    expect(stemIndexByYear(2000)).toBe(0);
    expect(stemNameByYear(2000)).toBe("Canh");
    expect(stemNameByYear(1995)).toBe("Ất");
    expect(stemNameByYear(2026)).toBe("Bính");
  });

  it("chuẩn hóa năm âm", () => {
    expect(stemIndexByYear(-5)).toBe(5);
    expect(stemNameByYear(-5)).toBe("Ất");
  });
});