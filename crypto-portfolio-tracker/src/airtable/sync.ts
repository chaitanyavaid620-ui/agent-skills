import { getBase } from "./client.js";

export interface WalletRecord {
  address: string;
  chain: "evm" | "solana";
  label: string;
}

export interface TokenRecord {
  symbol: string;
  name: string;
  contractAddress: string;
  chain: "evm" | "solana";
  coingeckoId: string;
  isScam: boolean;
  scamReason: string;
}

export interface HoldingRecord {
  walletAddress: string;
  contractAddress: string;
  balance: number;
  priceUsd: number;
}

export interface TransactionRecord {
  hash: string;
  walletAddress: string;
  type: "swap" | "transfer_in" | "transfer_out" | "nft_buy" | "nft_sell";
  fromToken: string;
  toToken: string;
  amountFrom: number;
  amountTo: number;
  timestamp: string;
}

type AirtableRecord = { id: string; fields: Record<string, unknown> };

async function findOne(
  table: ReturnType<ReturnType<typeof getBase>>,
  filterFormula: string
): Promise<AirtableRecord | null> {
  const records = await table
    .select({ filterByFormula: filterFormula, maxRecords: 1 })
    .firstPage();
  return (records[0] as AirtableRecord | undefined) ?? null;
}

export async function upsertWallet(
  wallet: WalletRecord,
  apiKey: string,
  baseId: string
): Promise<void> {
  const base = getBase(apiKey, baseId);
  const table = base("Wallets");
  const existing = await findOne(table, `{Address} = "${wallet.address}"`);

  const fields = {
    Address: wallet.address,
    Chain: wallet.chain,
    Label: wallet.label,
  };

  if (existing) {
    await table.update(existing.id, fields);
  } else {
    await table.create(fields);
  }
}

export async function upsertToken(
  token: TokenRecord,
  apiKey: string,
  baseId: string
): Promise<void> {
  const base = getBase(apiKey, baseId);
  const table = base("Tokens");
  const existing = await findOne(
    table,
    `AND({Contract Address} = "${token.contractAddress}", {Chain} = "${token.chain}")`
  );

  const fields = {
    Symbol: token.symbol,
    Name: token.name,
    "Contract Address": token.contractAddress,
    Chain: token.chain,
    "CoinGecko ID": token.coingeckoId,
    "Is Scam": token.isScam,
    "Scam Reason": token.scamReason,
  };

  if (existing) {
    await table.update(existing.id, fields);
  } else {
    await table.create(fields);
  }
}

export async function upsertHolding(
  holding: HoldingRecord,
  apiKey: string,
  baseId: string
): Promise<void> {
  const base = getBase(apiKey, baseId);
  const table = base("Holdings");
  const existing = await findOne(
    table,
    `AND({Wallet} = "${holding.walletAddress}", {Token} = "${holding.contractAddress}")`
  );

  const fields = {
    Wallet: holding.walletAddress,
    Token: holding.contractAddress,
    Balance: holding.balance,
    "Price USD": holding.priceUsd,
    "Last Updated": new Date().toISOString(),
  };

  if (existing) {
    await table.update(existing.id, fields);
  } else {
    await table.create(fields);
  }
}

export async function insertTransaction(
  tx: TransactionRecord,
  apiKey: string,
  baseId: string
): Promise<void> {
  const base = getBase(apiKey, baseId);
  const table = base("Transactions");
  const existing = await findOne(table, `{Hash} = "${tx.hash}"`);
  if (existing) return;

  await table.create({
    Hash: tx.hash,
    Wallet: tx.walletAddress,
    Type: tx.type,
    "From Token": tx.fromToken,
    "To Token": tx.toToken,
    "Amount From": tx.amountFrom,
    "Amount To": tx.amountTo,
    Timestamp: tx.timestamp,
  });
}

export async function getAllWallets(apiKey: string, baseId: string): Promise<WalletRecord[]> {
  const base = getBase(apiKey, baseId);
  const records = await base("Wallets").select().all();
  return records.map((r) => ({
    address: r.get("Address") as string,
    chain: r.get("Chain") as "evm" | "solana",
    label: (r.get("Label") as string) ?? "",
  }));
}

export async function getAllNonScamTokens(
  apiKey: string,
  baseId: string
): Promise<{ contractAddress: string; coingeckoId: string; chain: "evm" | "solana" }[]> {
  const base = getBase(apiKey, baseId);
  const records = await base("Tokens")
    .select({ filterByFormula: `{Is Scam} = FALSE()` })
    .all();
  return records.map((r) => ({
    contractAddress: r.get("Contract Address") as string,
    coingeckoId: (r.get("CoinGecko ID") as string) ?? "",
    chain: r.get("Chain") as "evm" | "solana",
  }));
}

export async function updateHoldingPrice(
  walletAddress: string,
  contractAddress: string,
  priceUsd: number,
  apiKey: string,
  baseId: string
): Promise<void> {
  const base = getBase(apiKey, baseId);
  const table = base("Holdings");
  const existing = await findOne(
    table,
    `AND({Wallet} = "${walletAddress}", {Token} = "${contractAddress}")`
  );
  if (!existing) return;
  await table.update(existing.id, {
    "Price USD": priceUsd,
    "Last Updated": new Date().toISOString(),
  });
}
