import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("axios");

import axios from "axios";
import { getPrices } from "../prices/coingecko.js";

const mockGet = vi.mocked(axios.get);

describe("getPrices", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns USD prices for known token ids", async () => {
    mockGet.mockResolvedValueOnce({
      data: {
        bitcoin: { usd: 60000 },
        ethereum: { usd: 3000 },
        tether: { usd: 1 },
      },
    });

    const result = await getPrices(["bitcoin", "ethereum", "tether"]);
    expect(result["bitcoin"]).toBe(60000);
    expect(result["ethereum"]).toBe(3000);
    expect(result["tether"]).toBe(1);
  });

  it("returns empty entry (not error) for unknown id", async () => {
    mockGet.mockResolvedValueOnce({
      data: { bitcoin: { usd: 60000 } },
    });

    const result = await getPrices(["bitcoin", "unknown-token-xyz"]);
    expect(result["bitcoin"]).toBe(60000);
    expect(result["unknown-token-xyz"]).toBeUndefined();
  });

  it("returns empty object for empty input", async () => {
    const result = await getPrices([]);
    expect(result).toEqual({});
    expect(mockGet).not.toHaveBeenCalled();
  });

  it("retries once on 429 rate limit response", async () => {
    const rateLimitError = Object.assign(new Error("Too Many Requests"), {
      response: { status: 429 },
    });
    mockGet
      .mockRejectedValueOnce(rateLimitError)
      .mockResolvedValueOnce({ data: { bitcoin: { usd: 60000 } } });

    const promise = getPrices(["bitcoin"]);
    await vi.runAllTimersAsync();
    const result = await promise;
    expect(result["bitcoin"]).toBe(60000);
    expect(mockGet).toHaveBeenCalledTimes(2);
  });

  it("batches requests when more than 50 ids provided", async () => {
    const ids = Array.from({ length: 75 }, (_, i) => `token-${i}`);
    const batch1Data: Record<string, { usd: number }> = {};
    const batch2Data: Record<string, { usd: number }> = {};

    ids.slice(0, 50).forEach((id) => (batch1Data[id] = { usd: 1 }));
    ids.slice(50).forEach((id) => (batch2Data[id] = { usd: 1 }));

    mockGet
      .mockResolvedValueOnce({ data: batch1Data })
      .mockResolvedValueOnce({ data: batch2Data });

    const promise = getPrices(ids);
    await vi.runAllTimersAsync();
    const result = await promise;
    expect(mockGet).toHaveBeenCalledTimes(2);
    expect(Object.keys(result).length).toBe(75);
  });
});
