import OpenAI from "openai";
import { logger } from "../lib/logger.js";

export interface TokenMetadata {
  symbol: string;
  name: string;
  contractAddress: string;
  chain: "evm" | "solana";
  decimals: number;
}

export interface ClassificationResult {
  isScam: boolean;
  reason: string;
}

const SYSTEM_PROMPT = `You are a crypto security analyst. Given token metadata, determine if the token is likely a scam.

Scam indicators: airdrop claim names, honeypot contracts, suspicious symbols with "FREE"/"CLAIM"/"WIN",
tokens impersonating legitimate projects with slight name changes, unusually high decimals or supply.

Respond ONLY with valid JSON in this exact format:
{"isScam": boolean, "reason": "brief explanation"}`;

export async function classifyToken(
  token: TokenMetadata,
  apiKey: string
): Promise<ClassificationResult> {
  const client = new OpenAI({
    baseURL: "https://openrouter.ai/api/v1",
    apiKey,
  });

  const userMessage = `Token: ${token.name} (${token.symbol})
Contract: ${token.contractAddress}
Chain: ${token.chain}
Decimals: ${token.decimals}`;

  try {
    const response = await client.chat.completions.create({
      model: "meta-llama/llama-3.1-8b-instruct:free",
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: userMessage },
      ],
      temperature: 0,
    });

    const content = response.choices[0]?.message?.content ?? "";
    if (!content) return { isScam: false, reason: "Empty LLM response" };

    const parsed = JSON.parse(content) as { isScam: boolean; reason: string };
    return {
      isScam: Boolean(parsed.isScam),
      reason: String(parsed.reason ?? ""),
    };
  } catch (err) {
    const isJsonError = err instanceof SyntaxError;
    logger.warn("scam-detector: failed to parse LLM response", { error: String(err) });
    return {
      isScam: false,
      reason: isJsonError ? "Could not parse LLM response as JSON" : `LLM error: ${String(err)}`,
    };
  }
}
