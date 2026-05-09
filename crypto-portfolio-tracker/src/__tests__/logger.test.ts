import { describe, it, expect, vi, beforeEach } from "vitest";
import { logger } from "../lib/logger.js";

describe("logger", () => {
  beforeEach(() => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("outputs valid JSON for info level", () => {
    logger.info("test message", { key: "value" });
    const raw = vi.mocked(console.log).mock.calls[0]?.[0] as string;
    const parsed = JSON.parse(raw);
    expect(parsed.level).toBe("info");
    expect(parsed.msg).toBe("test message");
    expect(parsed.key).toBe("value");
    expect(typeof parsed.ts).toBe("string");
  });

  it("outputs valid JSON for error level", () => {
    logger.error("something failed", { code: 500 });
    const raw = vi.mocked(console.error).mock.calls[0]?.[0] as string;
    const parsed = JSON.parse(raw);
    expect(parsed.level).toBe("error");
    expect(parsed.msg).toBe("something failed");
    expect(parsed.code).toBe(500);
  });

  it("outputs valid JSON for warn level", () => {
    logger.warn("rate limited");
    const raw = vi.mocked(console.log).mock.calls[0]?.[0] as string;
    const parsed = JSON.parse(raw);
    expect(parsed.level).toBe("warn");
    expect(parsed.msg).toBe("rate limited");
  });
});
