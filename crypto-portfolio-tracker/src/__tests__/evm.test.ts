import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("alchemy-sdk", () => {
  return {
    Alchemy: vi.fn().mockImplementation(() => ({
      core: {
        getTokenBalances: vi.fn().mockResolvedValue({
          tokenBalances: [
            { contractAddress: "0xdac17f958d2ee523a2206206994597c13d831ec7", tokenBalance: "0x5f5e100" },
            { contractAddress: "0x0000000000000000000000000000000000000000", tokenBalance: "0x0" },
          ],
        }),
        getTokenMetadata: vi.fn().mockResolvedValue({
          name: "Tether USD",
          symbol: "USDT",
          decimals: 6,
          logo: null,
        }),
      },
      nft: {
        getNftsForOwner: vi.fn().mockResolvedValue({
          ownedNfts: [
            {
              contract: {
                address: "0xbc4ca0eda7647a8ab7c2061c2e118a18a936f13d",
                openSeaMetadata: { floorPrice: 12.5 },
              },
              tokenId: "1234",
              name: "Bored Ape #1234",
              collection: { name: "Bored Ape Yacht Club" },
            },
          ],
        }),
      },
    })),
    Network: { ETH_MAINNET: "eth-mainnet" },
  };
});

import { getTokenBalances, getNFTs } from "../chains/evm.js";

describe("EVM adapter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("getTokenBalances", () => {
    it("returns non-empty token list for a valid address", async () => {
      const result = await getTokenBalances("0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045", "test-key");
      expect(result.length).toBeGreaterThan(0);
    });

    it("filters out zero-balance tokens", async () => {
      const result = await getTokenBalances("0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045", "test-key");
      for (const token of result) {
        expect(token.balance).toBeGreaterThan(0);
      }
    });

    it("returns tokens with required shape", async () => {
      const result = await getTokenBalances("0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045", "test-key");
      const token = result[0]!;
      expect(typeof token.contractAddress).toBe("string");
      expect(typeof token.symbol).toBe("string");
      expect(typeof token.name).toBe("string");
      expect(typeof token.balance).toBe("number");
      expect(typeof token.decimals).toBe("number");
      expect(token.chain).toBe("evm");
    });
  });

  describe("getNFTs", () => {
    it("returns NFTs with required shape", async () => {
      const result = await getNFTs("0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045", "test-key");
      expect(result.length).toBeGreaterThan(0);
      const nft = result[0]!;
      expect(typeof nft.tokenId).toBe("string");
      expect(typeof nft.contractAddress).toBe("string");
      expect(typeof nft.name).toBe("string");
      expect(nft.chain).toBe("evm");
    });

    it("includes floor price when available", async () => {
      const result = await getNFTs("0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045", "test-key");
      const nft = result[0]!;
      expect(nft.floorPriceUsd).toBe(12.5);
    });
  });
});
