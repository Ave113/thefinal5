import { describe, it, expect } from "vitest";
import { resolveApiKey } from "./chartGuards";

describe("resolveApiKey", () => {
  it("ưu tiên BYOK trước key server", () => {
    const r = resolveApiKey("  user-key  ", { GEMINI_API_KEY: "server-key" });
    expect(r).toEqual({ apiKey: "user-key", source: "byok" });
  });

  it("fallback GEMINI_API_KEY khi không có BYOK", () => {
    const r = resolveApiKey("", { GEMINI_API_KEY: "  server-key  " });
    expect(r).toEqual({ apiKey: "server-key", source: "server" });
  });

  it("null khi không có key nào", () => {
    expect(resolveApiKey(undefined, {})).toBeNull();
    expect(resolveApiKey("  ", { GEMINI_API_KEY: "" })).toBeNull();
  });

  it("ALLOW_SERVER_KEY=0 tắt fallback server (ép BYOK ở production)", () => {
    expect(resolveApiKey("", { GEMINI_API_KEY: "server-key", ALLOW_SERVER_KEY: "0" })).toBeNull();
    expect(resolveApiKey("byok", { GEMINI_API_KEY: "server-key", ALLOW_SERVER_KEY: "0" })).toEqual({
      apiKey: "byok",
      source: "byok",
    });
  });
});