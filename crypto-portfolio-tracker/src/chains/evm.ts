import { Alchemy, Network } from "alchemy-sdk";

export interface TokenBalance {
  contractAddress: string;
  symbol: string;
  name: string;
  balance: number;
  decimals: number;
  chain: "evm" | "solana";
}

export interface NFTAsset {
  tokenId: string;
  contractAddress: string;
  collection: string;
  name: string;
  chain: "evm" | "solana";
  floorPriceUsd: number | null;
}

function makeAlchemy(apiKey: string): Alchemy {
  return new Alchemy({ apiKey, network: Network.ETH_MAINNET });
}

export async function getTokenBalances(
  address: string,
  apiKey: string
): Promise<TokenBalance[]> {
  const alchemy = makeAlchemy(apiKey);
  const { tokenBalances } = await alchemy.core.getTokenBalances(address);

  const results: TokenBalance[] = [];

  for (const tb of tokenBalances) {
    const rawBalance = BigInt(tb.tokenBalance ?? "0x0");
    if (rawBalance === 0n) continue;

    const meta = await alchemy.core.getTokenMetadata(tb.contractAddress);
    const decimals = meta.decimals ?? 18;
    const balance = Number(rawBalance) / Math.pow(10, decimals);

    results.push({
      contractAddress: tb.contractAddress,
      symbol: meta.symbol ?? "UNKNOWN",
      name: meta.name ?? "Unknown Token",
      balance,
      decimals,
      chain: "evm",
    });
  }

  return results;
}

export async function getNFTs(address: string, apiKey: string): Promise<NFTAsset[]> {
  const alchemy = makeAlchemy(apiKey);
  const { ownedNfts } = await alchemy.nft.getNftsForOwner(address);

  return ownedNfts.map((nft) => {
    const floorPrice =
      (nft.contract as unknown as { openSeaMetadata?: { floorPrice?: number } })
        .openSeaMetadata?.floorPrice ?? null;

    return {
      tokenId: `${nft.contract.address}#${nft.tokenId}`,
      contractAddress: nft.contract.address,
      collection: (nft as unknown as { collection?: { name?: string } }).collection?.name ?? nft.contract.address,
      name: nft.name ?? `NFT #${nft.tokenId}`,
      chain: "evm" as const,
      floorPriceUsd: floorPrice !== null ? Number(floorPrice) : null,
    };
  });
}
