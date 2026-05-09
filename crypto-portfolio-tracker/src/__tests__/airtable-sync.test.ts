import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockSelect, mockCreate, mockUpdate } = vi.hoisted(() => ({
  mockSelect: vi.fn(),
  mockCreate: vi.fn(),
  mockUpdate: vi.fn(),
}));

vi.mock("airtable", () => {
  return {
    default: {
      configure: vi.fn(),
      base: vi.fn().mockReturnValue(
        vi.fn().mockReturnValue({
          select: mockSelect,
          create: mockCreate,
          update: mockUpdate,
        })
      ),
    },
  };
});

import { upsertWallet, upsertToken, upsertHolding, insertTransaction } from "../airtable/sync.js";

const wallet = {
  address: "0xabc123",
  chain: "evm" as const,
  label: "My Wallet",
};

const token = {
  symbol: "USDT",
  name: "Tether USD",
  contractAddress: "0xdac17f958d2ee523a2206206994597c13d831ec7",
  chain: "evm" as const,
  coingeckoId: "tether",
  isScam: false,
  scamReason: "",
};

const holding = {
  walletAddress: "0xabc123",
  contractAddress: "0xdac17f958d2ee523a2206206994597c13d831ec7",
  balance: 100,
  priceUsd: 1.0,
};

const tx = {
  hash: "0xdeadbeef",
  walletAddress: "0xabc123",
  type: "swap" as const,
  fromToken: "ETH",
  toToken: "USDT",
  amountFrom: 0.1,
  amountTo: 300,
  timestamp: new Date().toISOString(),
};

function mockTableEmpty() {
  mockSelect.mockReturnValue({
    firstPage: vi.fn().mockResolvedValue([]),
  });
}

function mockTableHasRecord(id: string, fields: Record<string, unknown>) {
  mockSelect.mockReturnValue({
    firstPage: vi.fn().mockResolvedValue([{ id, fields }]),
  });
}

describe("Airtable sync helpers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCreate.mockResolvedValue({});
    mockUpdate.mockResolvedValue({});
  });

  describe("upsertWallet", () => {
    it("creates a new record when wallet does not exist", async () => {
      mockTableEmpty();
      await upsertWallet(wallet, "key", "base");
      expect(mockCreate).toHaveBeenCalledOnce();
      expect(mockUpdate).not.toHaveBeenCalled();
    });

    it("updates existing record without duplicating", async () => {
      mockTableHasRecord("rec123", { Address: wallet.address });
      await upsertWallet({ ...wallet, label: "Updated Label" }, "key", "base");
      expect(mockUpdate).toHaveBeenCalledOnce();
      expect(mockCreate).not.toHaveBeenCalled();
    });
  });

  describe("upsertToken", () => {
    it("creates a new token record when not present", async () => {
      mockTableEmpty();
      await upsertToken(token, "key", "base");
      expect(mockCreate).toHaveBeenCalledOnce();
    });

    it("updates existing token record", async () => {
      mockTableHasRecord("recTok1", { "Contract Address": token.contractAddress });
      await upsertToken({ ...token, isScam: true }, "key", "base");
      expect(mockUpdate).toHaveBeenCalledOnce();
      expect(mockCreate).not.toHaveBeenCalled();
    });
  });

  describe("upsertHolding", () => {
    it("creates holding when not present", async () => {
      mockTableEmpty();
      await upsertHolding(holding, "key", "base");
      expect(mockCreate).toHaveBeenCalledOnce();
    });

    it("updates balance without creating a duplicate", async () => {
      mockTableHasRecord("recHold1", {
        Wallet: holding.walletAddress,
        Token: holding.contractAddress,
      });
      await upsertHolding({ ...holding, balance: 200 }, "key", "base");
      expect(mockUpdate).toHaveBeenCalledOnce();
      expect(mockCreate).not.toHaveBeenCalled();
    });
  });

  describe("insertTransaction", () => {
    it("inserts when hash not already present", async () => {
      mockTableEmpty();
      await insertTransaction(tx, "key", "base");
      expect(mockCreate).toHaveBeenCalledOnce();
    });

    it("skips silently when hash already exists", async () => {
      mockTableHasRecord("recTx1", { Hash: tx.hash });
      await insertTransaction(tx, "key", "base");
      expect(mockCreate).not.toHaveBeenCalled();
      expect(mockUpdate).not.toHaveBeenCalled();
    });
  });
});
