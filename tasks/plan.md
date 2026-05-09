# Implementation Plan: Crypto Portfolio Tracker

## Spec changes from review session
- **Scam detection:** Use OpenRouter (free models: Llama 3.1, Qwen) instead of Claude API — simpler classification task, no cost
- **NFT floor prices:** Best-effort via Alchemy `getFloorPrice` (EVM) and Magic Eden API (Solana) — left blank when unavailable
- **Deployment:** Server needs a public URL; plan includes Railway/Render deployment step
- **SPEC.md update needed:** Reflect OpenRouter change before building

---

## Dependency Graph

```
[1] Scaffold + config + logger
        │
        ▼
[2] Airtable client + schema + setup CLI
        │
        ├──────────────────────┐
        ▼                      ▼
[3] EVM adapter (Alchemy)   [4] Scam detector (OpenRouter)
        │                      │
        └──────────┬───────────┘
                   ▼
[5] CoinGecko price fetcher
                   │
                   ▼
[6] Airtable upsert helpers
                   │
                   ▼
[7] Full sync script ◄── CHECKPOINT A: EVM wallet → Airtable end-to-end
                   │
        ┌──────────┼──────────┐
        ▼          ▼          ▼
[8] Solana    [9] Webhook  [12] Wallet
   adapter       server        CLI
        │          │
        │    ┌─────┴─────┐
        │    ▼           ▼
        │  [10] Alchemy [11] Helius
        │   webhook     webhook
        │    handler    handler
        └────────┬───────┘
                 ▼
        CHECKPOINT B: real-time updates working
                 │
                 ▼
[13] Price cron (5-min refresh)
                 │
                 ▼
[14] NFT support (EVM + Solana floor prices)
                 │
                 ▼
        CHECKPOINT C: full system end-to-end
```

---

## Tasks

### Task 1 — Project scaffold, config, and logger
**What:** Bootstrap the TypeScript project. No business logic — just the foundation everything else imports.

Files created:
- `package.json` — scripts, dependencies (express, airtable, alchemy-sdk, @helius-labs/helius-sdk, openai, node-cron, vitest)
- `tsconfig.json` — strict mode, `noUncheckedIndexedAccess`, `outDir: dist`
- `.env.example` — all required vars documented
- `src/lib/config.ts` — reads and validates all env vars at import time; throws if any required key is missing
- `src/lib/logger.ts` — single-line JSON logger with timestamp, level, and context

**Acceptance criteria:**
- `npm run dev` starts without crashing (even with placeholder env vars)
- `config.ts` throws a clear error message per missing var
- Logger outputs `{"ts":"...","level":"info","msg":"..."}` format

**Verification:** `npx ts-node src/lib/config.ts` with a missing var prints a readable error.

---

### Task 2 — Airtable client, schema, and setup CLI
**What:** Define the five tables in code and create them in a real Airtable base via the Metadata API.

Files created:
- `src/airtable/client.ts` — singleton Airtable client using `AIRTABLE_API_KEY`
- `src/airtable/schema.ts` — field definitions for Wallets, Tokens, Holdings, NFTs, Transactions
- `src/cli/setup.ts` — creates all tables; idempotent (skips tables that already exist)

**Acceptance criteria:**
- `npm run setup` creates all five tables in the target base
- Running it a second time does not throw or duplicate tables
- Each table has the exact fields from the spec

**Verification:** Open Airtable — all five tables visible with correct fields.

---

### Task 3 — EVM adapter (Alchemy)
**What:** Wrap the Alchemy SDK to fetch token balances and NFTs for an EVM wallet address.

Files created:
- `src/chains/evm.ts`
  - `getTokenBalances(address)` → `TokenBalance[]`
  - `getNFTs(address)` → `NFTAsset[]`
  - `getFloorPrice(contractAddress)` → `number | null`

**Acceptance criteria:**
- Given a real EVM address, returns a non-empty list of tokens
- Returns known NFTs for a wallet that holds them
- Returns `null` for floor price when Alchemy has no data (not an error)
- No private key required

**Verification:** Manual test script against a known public wallet (e.g. `vitalik.eth`).

---

### Task 4 — Scam detector (OpenRouter)
**What:** Call a free OpenRouter LLM to classify whether a token is a scam, returning a structured result.

Files created:
- `src/ai/scam-detector.ts`
  - `classifyToken(token: TokenMetadata)` → `{ isScam: boolean, reason: string }`
  - Uses `meta-llama/llama-3.1-8b-instruct:free` or equivalent free model
  - Prompt asks for JSON output; parses and validates response

**Acceptance criteria:**
- Returns `{ isScam: false }` for `USDT` / `ETH` / `SOL`
- Returns `{ isScam: true, reason: "..." }` for a known scam token name like `FREE_AIRDROP_CLAIM`
- Handles malformed LLM response gracefully (defaults to `isScam: false` with a warning log)
- No call made if token already has `isScam` set in the `Tokens` table

**Verification:** Unit tests with fixture inputs covering both cases.

---

### Task 5 — CoinGecko price fetcher
**What:** Fetch USD prices for a batch of tokens from the CoinGecko free API.

Files created:
- `src/prices/coingecko.ts`
  - `getPrices(coingeckoIds: string[])` → `Record<string, number>`
  - Batches into requests of ≤50 IDs (CoinGecko limit)
  - Respects rate limit with a 200ms delay between batches

**Acceptance criteria:**
- Returns correct prices for `bitcoin`, `ethereum`, `tether`
- Returns an empty entry (not an error) for an unknown ID
- Handles rate limit response (429) by waiting and retrying once

**Verification:** Unit tests with mocked HTTP responses; manual smoke test.

---

### Task 6 — Airtable upsert helpers
**What:** Write helpers that upsert records into each Airtable table without duplicating or deleting.

Files created:
- `src/airtable/sync.ts`
  - `upsertWallet(wallet)` — upsert by Address
  - `upsertToken(token)` — upsert by Contract Address + Chain
  - `upsertHolding(holding)` — upsert by Wallet + Token link
  - `upsertNFT(nft)` — upsert by Token ID
  - `insertTransaction(tx)` — insert only if Hash not already present
  - `getAllNonScamTokens()` — returns tokens where Is Scam = false
  - `getAllWallets()` — returns all wallet records

**Acceptance criteria:**
- Calling `upsertHolding` twice with the same wallet+token updates the balance, not duplicates
- `insertTransaction` silently skips duplicate hashes
- No record is ever deleted

**Verification:** Integration test against a sandbox Airtable base.

---

### CHECKPOINT A — Full sync script (EVM end-to-end)
**What:** Wire tasks 2–6 together into a working `npm run sync` for EVM wallets.

Files created:
- `src/sync.ts` — orchestrates: load wallets → fetch balances → classify new tokens → upsert holdings → refresh prices

**Acceptance criteria:**
- `npm run sync` with one registered EVM wallet populates Holdings and Tokens in Airtable
- New unknown tokens are classified by OpenRouter before being written
- Scam tokens appear in Tokens table with Is Scam = true but do not appear in Holdings
- `Last Synced` updated on the Wallet record

**Verification:** Run against a real wallet; check Airtable visually.

---

### Task 8 — Solana adapter (Helius)
**What:** Wrap the Helius SDK to fetch SPL token balances and NFTs for a Solana wallet.

Files created:
- `src/chains/solana.ts`
  - `getTokenBalances(address)` → `TokenBalance[]`
  - `getNFTs(address)` → `NFTAsset[]`
  - `getFloorPrice(mintAddress)` → `number | null` (via Magic Eden free API)

**Acceptance criteria:**
- Returns SPL token balances for a known Solana address
- Returns `null` gracefully when Magic Eden has no floor data
- Same `TokenBalance` and `NFTAsset` interfaces as the EVM adapter

**Verification:** Manual test against a known public Solana address.

---

### Task 9 — Webhook server (Express + signature verification)
**What:** Minimal Express server that receives POST webhooks and routes them by provider.

Files created:
- `src/server.ts`
  - `POST /webhooks/alchemy` — verifies Alchemy HMAC signature; 401 if invalid
  - `POST /webhooks/helius` — verifies Helius secret header; 401 if invalid
  - Both handlers catch all errors and always return 200 to prevent retry storms
  - Cron job registered at startup for 5-min price refresh

**Acceptance criteria:**
- Server starts on `PORT` and logs the listening URL
- Sending a request without a valid signature returns 401
- Sending a request with a valid signature returns 200 even if processing fails
- `npm run dev` reloads on file change

**Verification:** `curl` with and without correct signature headers.

---

### Task 10 — Alchemy webhook handler
**What:** Parse Alchemy `ADDRESS_ACTIVITY` payloads and update Airtable.

Files created:
- `src/webhooks/alchemy.ts`
  - `handleAlchemyWebhook(payload)` → void
  - Extracts: wallet address, token transfers (in/out), amounts, tx hash
  - Classifies new tokens → upserts Token → upserts Holdings → inserts Transaction → refreshes price

**Acceptance criteria:**
- A recorded Alchemy swap payload correctly reduces one holding and increases another
- A transfer-in payload increases the relevant holding
- Duplicate tx hash (replayed webhook) does not create a duplicate Transaction row
- Scam tokens from the payload are stored in Tokens but not added to Holdings

**Verification:** Unit tests using a fixture payload captured from Alchemy docs/webhooks.

---

### Task 11 — Helius webhook handler
**What:** Parse Helius enhanced transaction webhook payloads and update Airtable.

Files created:
- `src/webhooks/helius.ts`
  - `handleHeliusWebhook(payload)` → void
  - Same output logic as Alchemy handler; adapts Helius payload format to shared types

**Acceptance criteria:**
- A recorded Helius SPL transfer payload updates Holdings correctly
- NFT transfer updates the NFTs table wallet link
- Same deduplication and scam-filter behaviour as Alchemy handler

**Verification:** Unit tests using a fixture payload from Helius docs.

---

### Task 12 — Wallet CLI (add / remove)
**What:** Register and de-register wallets, including creating/deleting webhook subscriptions with Alchemy/Helius.

Files created:
- `src/cli/add-wallet.ts` — upserts wallet in Airtable; creates address-activity webhook at Alchemy or Helius pointing to `WEBHOOK_BASE_URL`
- `src/cli/remove-wallet.ts` — deletes webhook subscription; marks wallet as inactive in Airtable (does not delete the row)

**Acceptance criteria:**
- `npm run add-wallet 0xABC... evm "My ETH Wallet"` registers the webhook and adds the row
- `npm run add-wallet` on an already-registered address updates the label, does not duplicate
- `npm run remove-wallet 0xABC...` removes the Alchemy webhook
- Running `npm run sync` after removal does not process removed wallets

**Verification:** Add a wallet, check Alchemy dashboard for the webhook; remove it, confirm it's gone.

---

### CHECKPOINT B — Real-time updates working
**What:** Manual integration test of the full webhook flow.

Steps:
1. Deploy or tunnel the server to a public URL
2. `npm run add-wallet <address> evm`
3. Make a small on-chain swap or transfer from that wallet
4. Verify Airtable updates within ~30 seconds

**Pass criteria:** Holdings, Transactions, and Prices all update automatically without running any command.

---

### Task 13 — Price cron (5-minute periodic refresh)
**What:** Cron job inside the server process that refreshes prices for all non-scam holdings every 5 minutes.

Changes to:
- `src/server.ts` — register `node-cron` job at startup

**Acceptance criteria:**
- Prices in Airtable update approximately every 5 minutes while server is running
- If CoinGecko returns a 429, the job logs a warning and skips that cycle (does not crash)
- Cron does not run a second instance if the previous run is still in progress

**Verification:** Watch Airtable `Last Updated` field update on Holdings over 10 minutes.

---

### Task 14 — NFT support
**What:** Fetch NFTs during sync and on webhook events; store in the NFTs table with best-effort floor prices.

Changes to:
- `src/sync.ts` — call `getNFTs` for each wallet; upsert NFTs table
- `src/webhooks/alchemy.ts` — detect NFT transfer events; update NFTs wallet link
- `src/webhooks/helius.ts` — detect NFT transfer events

**Acceptance criteria:**
- `npm run sync` populates the NFTs table for wallets that hold NFTs
- Floor Price USD is populated for collections Alchemy/Magic Eden knows about
- Floor Price USD is left blank (not zero) for unknown collections
- NFT transfer event moves the NFT row to the new wallet

**Verification:** Run sync against a wallet with known NFTs; check NFTs table.

---

### CHECKPOINT C — Full system end-to-end
**What:** Final verification that all parts work together.

Checklist:
- [ ] `npm run setup` creates all tables from scratch on a fresh base
- [ ] `npm run add-wallet` registers EVM and Solana wallets
- [ ] `npm run sync` populates all tables for both chains
- [ ] Webhook server receives events and updates Airtable in real time
- [ ] Prices refresh every 5 minutes automatically
- [ ] Scam tokens visible in Tokens table but absent from Holdings
- [ ] NFTs visible with best-effort floor prices
- [ ] No private keys anywhere in the codebase or env file

---

## Phases Summary

| Phase | Tasks | Delivers |
|---|---|---|
| Foundation | 1, 2 | Scaffold + Airtable ready |
| Core EVM path | 3, 4, 5, 6 | All building blocks |
| Checkpoint A | sync.ts | Full EVM sync works |
| Solana + server | 8, 9 | Both chains + webhook server |
| Real-time | 10, 11, 12 | Live updates in Airtable |
| Checkpoint B | — | End-to-end real-time verified |
| Polish | 13, 14 | Price cron + NFTs |
| Checkpoint C | — | Fully shippable |

**Estimated tasks:** 14 + 3 checkpoints
**Build order is strict** — do not start a task until all its dependencies are complete.
