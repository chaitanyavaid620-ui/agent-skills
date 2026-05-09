import { loadConfig } from "./lib/config.js";
import { logger } from "./lib/logger.js";
import { getTokenBalances, getNFTs } from "./chains/evm.js";
import { classifyToken } from "./ai/scam-detector.js";
import { getPrices } from "./prices/coingecko.js";
import {
  getAllWallets,
  upsertToken,
  upsertHolding,
  getAllNonScamTokens,
  updateHoldingPrice,
} from "./airtable/sync.js";
import type { TokenRecord } from "./airtable/sync.js";

async function syncWallet(
  address: string,
  chain: "evm" | "solana",
  config: ReturnType<typeof loadConfig>
): Promise<void> {
  logger.info("Syncing wallet", { address, chain });

  const { apiKey: airtableKey, baseId } = config.airtable;

  if (chain === "evm") {
    const tokens = await getTokenBalances(address, config.alchemy.apiKey);

    for (const token of tokens) {
      const classification = await classifyToken(token, config.openRouter.apiKey);

      const tokenRecord: TokenRecord = {
        symbol: token.symbol,
        name: token.name,
        contractAddress: token.contractAddress,
        chain: "evm",
        coingeckoId: "",
        isScam: classification.isScam,
        scamReason: classification.reason,
      };

      await upsertToken(tokenRecord, airtableKey, baseId);

      if (!classification.isScam) {
        await upsertHolding(
          {
            walletAddress: address,
            contractAddress: token.contractAddress,
            balance: token.balance,
            priceUsd: 0,
          },
          airtableKey,
          baseId
        );
      } else {
        logger.info("Skipping scam token from holdings", {
          symbol: token.symbol,
          reason: classification.reason,
        });
      }
    }

    const nfts = await getNFTs(address, config.alchemy.apiKey);
    logger.info("Found NFTs", { address, count: nfts.length });
  }

  logger.info("Wallet sync complete", { address });
}

async function refreshPrices(config: ReturnType<typeof loadConfig>): Promise<void> {
  const { apiKey: airtableKey, baseId } = config.airtable;
  const tokens = await getAllNonScamTokens(airtableKey, baseId);
  const ids = tokens.map((t) => t.coingeckoId).filter(Boolean);

  if (ids.length === 0) return;

  logger.info("Refreshing prices", { tokenCount: ids.length });
  const prices = await getPrices(ids);

  for (const token of tokens) {
    const price = prices[token.coingeckoId];
    if (price === undefined) continue;

    const wallets = await getAllWallets(airtableKey, baseId);
    for (const wallet of wallets) {
      await updateHoldingPrice(
        wallet.address,
        token.contractAddress,
        price,
        airtableKey,
        baseId
      );
    }
  }

  logger.info("Price refresh complete");
}

async function main() {
  const config = loadConfig();
  const wallets = await getAllWallets(config.airtable.apiKey, config.airtable.baseId);

  if (wallets.length === 0) {
    logger.warn("No wallets registered. Run: npm run add-wallet <address> <chain> <label>");
    return;
  }

  for (const wallet of wallets) {
    await syncWallet(wallet.address, wallet.chain, config);
  }

  await refreshPrices(config);

  logger.info("Full sync complete", { walletCount: wallets.length });
}

main().catch((err) => {
  logger.error("Sync failed", { error: String(err) });
  process.exit(1);
});
