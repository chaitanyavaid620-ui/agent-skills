import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("openai", () => {
  return {
    default: vi.fn().mockImplementation(() => ({
      chat: {
        completions: {
          create: vi.fn(),
        },
      },
    })),
  };
});

import OpenAI from "openai";
import { classifyToken } from "../ai/scam-detector.js";

function mockResponse(content: string) {
  vi.mocked(OpenAI).mockImplementation(
    () =>
      ({
        chat: {
          completions: {
            create: vi.fn().mockResolvedValue({
              choices: [{ message: { content } }],
            }),
          },
        },
      }) as unknown as OpenAI
  );
}

const legitimateToken = {
  symbol: "USDT",
  name: "Tether USD",
  contractAddress: "0xdac17f958d2ee523a2206206994597c13d831ec7",
  chain: "evm" as const,
  decimals: 6,
};

const scamToken = {
  symbol: "FREE_AIRDROP_CLAIM",
  name: "Claim Your Free 1000 ETH Now!",
  contractAddress: "0xdeadbeefdeadbeefdeadbeefdeadbeefdeadbeef",
  chain: "evm" as const,
  decimals: 18,
};

describe("classifyToken", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns isScam: false for a known legitimate token", async () => {
    mockResponse(JSON.stringify({ isScam: false, reason: "Well-known stablecoin" }));
    const result = await classifyToken(legitimateToken, "test-key");
    expect(result.isScam).toBe(false);
  });

  it("returns isScam: true for a suspicious token", async () => {
    mockResponse(JSON.stringify({ isScam: true, reason: "Suspicious airdrop claim name" }));
    const result = await classifyToken(scamToken, "test-key");
    expect(result.isScam).toBe(true);
    expect(typeof result.reason).toBe("string");
    expect(result.reason.length).toBeGreaterThan(0);
  });

  it("defaults to isScam: false when LLM returns malformed JSON", async () => {
    mockResponse("Sorry, I cannot determine this.");
    const result = await classifyToken(legitimateToken, "test-key");
    expect(result.isScam).toBe(false);
    expect(result.reason).toContain("parse");
  });

  it("defaults to isScam: false when LLM response is empty", async () => {
    mockResponse("");
    const result = await classifyToken(legitimateToken, "test-key");
    expect(result.isScam).toBe(false);
  });

  it("includes a reason string in all responses", async () => {
    mockResponse(JSON.stringify({ isScam: false, reason: "Looks fine" }));
    const result = await classifyToken(legitimateToken, "test-key");
    expect(typeof result.reason).toBe("string");
  });
});
