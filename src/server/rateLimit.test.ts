import { describe, it, expect } from "vitest";
import {
  isAiRateLimitActive,
  shouldBypassAiRateLimit,
  SERVER_KEY_RATE_LIMIT_MAX,
} from "./rateLimit";

describe("isAiRateLimitActive", () => {
  it("tắt trên Vercel serverless (in-memory không đủ)", () => {
    expect(isAiRateLimitActive({ VERCEL: "1" })).toBe(false);
  });

  it("bật khi tự host Node (npm start)", () => {
    expect(isAiRateLimitActive({})).toBe(true);
    expect(isAiRateLimitActive({ VERCEL: undefined })).toBe(true);
  });

  it("RATE_LIMIT_FORCE=1 ép bật cả trên Vercel", () => {
    expect(isAiRateLimitActive({ VERCEL: "1", RATE_LIMIT_FORCE: "1" })).toBe(true);
  });
});

describe("shouldBypassAiRateLimit", () => {
  it("bỏ qua khi có BYOK trong body", () => {
    expect(shouldBypassAiRateLimit({ body: { customApiKey: "  my-key " } })).toBe(true);
  });

  it("không bỏ qua khi dùng key server (không BYOK)", () => {
    expect(shouldBypassAiRateLimit({ body: { customApiKey: "" } })).toBe(false);
    expect(shouldBypassAiRateLimit({ body: {} })).toBe(false);
  });

  it("key server siết 5 req/phút", () => {
    expect(SERVER_KEY_RATE_LIMIT_MAX).toBe(5);
  });
});