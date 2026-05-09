import axios from "axios";
import { logger } from "../lib/logger.js";

const BASE_URL = "https://api.coingecko.com/api/v3";
const BATCH_SIZE = 50;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchBatch(ids: string[]): Promise<Record<string, number>> {
  const url = `${BASE_URL}/simple/price`;
  const params = { ids: ids.join(","), vs_currencies: "usd" };

  try {
    const res = await axios.get<Record<string, { usd: number }>>(url, { params });
    const result: Record<string, number> = {};
    for (const [id, data] of Object.entries(res.data)) {
      if (data.usd !== undefined) result[id] = data.usd;
    }
    return result;
  } catch (err) {
    const status = (err as { response?: { status?: number } }).response?.status;
    if (status === 429) {
      logger.warn("CoinGecko rate limited, retrying after 5s...");
      await sleep(5000);
      const retry = await axios.get<Record<string, { usd: number }>>(url, { params });
      const result: Record<string, number> = {};
      for (const [id, data] of Object.entries(retry.data)) {
        if (data.usd !== undefined) result[id] = data.usd;
      }
      return result;
    }
    logger.warn("CoinGecko fetch failed", { error: String(err) });
    return {};
  }
}

export async function getPrices(ids: string[]): Promise<Record<string, number>> {
  if (ids.length === 0) return {};

  const result: Record<string, number> = {};
  const batches: string[][] = [];

  for (let i = 0; i < ids.length; i += BATCH_SIZE) {
    batches.push(ids.slice(i, i + BATCH_SIZE));
  }

  for (let i = 0; i < batches.length; i++) {
    const batch = batches[i]!;
    const prices = await fetchBatch(batch);
    Object.assign(result, prices);
    if (i < batches.length - 1) await sleep(200);
  }

  return result;
}
