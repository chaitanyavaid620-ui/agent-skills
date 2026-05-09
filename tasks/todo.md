# Task List: Crypto Portfolio Tracker

## Phase 1 — Foundation
- [ ] **Task 1:** Project scaffold, config, and logger
- [ ] **Task 2:** Airtable client, schema, and setup CLI (`npm run setup`)

## Phase 2 — Core building blocks
- [ ] **Task 3:** EVM adapter — Alchemy token balances + NFT fetch
- [ ] **Task 4:** Scam detector — OpenRouter free LLM classification
- [ ] **Task 5:** CoinGecko price fetcher
- [ ] **Task 6:** Airtable upsert helpers (all five tables)

## Checkpoint A
- [ ] **Task 7 (sync.ts):** Wire tasks 2–6 → `npm run sync` populates Airtable from EVM wallet

## Phase 3 — Second chain + server
- [ ] **Task 8:** Solana adapter — Helius SPL balances + Magic Eden floor prices
- [ ] **Task 9:** Webhook server — Express + Alchemy/Helius signature verification

## Phase 4 — Real-time updates
- [ ] **Task 10:** Alchemy webhook handler (EVM swaps/transfers → Airtable)
- [ ] **Task 11:** Helius webhook handler (Solana transfers → Airtable)
- [ ] **Task 12:** Wallet CLI — `npm run add-wallet` / `npm run remove-wallet` + webhook subscription

## Checkpoint B
- [ ] Manual integration test — make a live swap/transfer, verify Airtable updates within 30s

## Phase 5 — Polish
- [ ] **Task 13:** Price cron — 5-minute periodic refresh inside server process
- [ ] **Task 14:** NFT support — sync + webhook handlers write to NFTs table

## Checkpoint C — Ship
- [ ] Full system checklist (see plan.md)
