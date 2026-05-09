# Spec: Crypto Portfolio Tracker with Airtable + Claude

## 1. Objective

Build an automated crypto portfolio tracker that monitors EVM (Ethereum, Polygon, Arbitrum, Base, etc.) and Solana wallets in real time, filters scam tokens using Claude AI, and keeps an Airtable base up to date — reflecting swaps, transfers, price movements, and NFT holdings — without any manual intervention.

**Target user:** A single crypto holder managing multiple self-custody wallets who wants an always-current view of their portfolio in Airtable.

---

## 2. Commands

| Command | Purpose |
|---|---|
| `npm run setup` | Initialize Airtable tables and verify API keys |
| `npm run start` | Start the webhook server (receives on-chain events) |
| `npm run sync` | Force a full re-sync of all wallets (balances + prices) |
| `npm run add-wallet <address> <chain>` | Register a new wallet and subscribe to its events |
| `npm run remove-wallet <address>` | Unregister a wallet and remove its webhook subscriptions |
| `npm run prices` | One-off price refresh for all held tokens |
| `npm run dev` | Start server in watch mode (nodemon) |

---

## 3. Project Structure

```
crypto-portfolio-tracker/
├── src/
│   ├── server.ts              # Express webhook server entry point
│   ├── sync.ts                # Full wallet sync script
│   ├── cli/
│   │   ├── setup.ts           # Airtable schema initialization
│   │   ├── add-wallet.ts      # Wallet registration + webhook subscription
│   │   └── remove-wallet.ts   # Wallet removal
│   ├── chains/
│   │   ├── evm.ts             # Alchemy SDK: fetch balances, parse events
│   │   └── solana.ts          # Helius SDK: fetch balances, parse events
│   ├── webhooks/
│   │   ├── alchemy.ts         # Parse and handle Alchemy webhook payloads
│   │   └── helius.ts          # Parse and handle Helius webhook payloads
│   ├── prices/
│   │   └── coingecko.ts       # CoinGecko free API: token price lookups
│   ├── ai/
│   │   └── scam-detector.ts   # Claude API: classify tokens as scam/legit
│   ├── airtable/
│   │   ├── client.ts          # Airtable SDK client singleton
│   │   ├── schema.ts          # Table field definitions (source of truth)
│   │   └── sync.ts            # Upsert helpers for each table
│   └── lib/
│       ├── config.ts          # Load and validate env vars
│       └── logger.ts          # Structured console logger
├── .env.example
├── package.json
├── tsconfig.json
└── SPEC.md
```

---

## 4. Airtable Schema

### `Wallets` table
| Field | Type | Notes |
|---|---|---|
| Address | Single line text (primary) | Wallet address |
| Chain | Single select | `evm`, `solana` |
| Label | Single line text | Human-readable name |
| Last Synced | Date/time | Timestamp of last full sync |

### `Tokens` table
| Field | Type | Notes |
|---|---|---|
| Symbol | Single line text (primary) | e.g. `USDT` |
| Name | Single line text | Full token name |
| Contract Address | Single line text | Token contract / mint address |
| Chain | Single select | `evm`, `solana` |
| CoinGecko ID | Single line text | For price lookups |
| Is Scam | Checkbox | Claude-flagged scam token |
| Scam Reason | Long text | Claude's reasoning |

### `Holdings` table
| Field | Type | Notes |
|---|---|---|
| ID | Formula (primary) | `{Wallet} - {Token}` |
| Wallet | Link to `Wallets` | |
| Token | Link to `Tokens` | |
| Balance | Number | Raw token balance |
| Price USD | Currency | Latest price |
| Value USD | Formula | `{Balance} * {Price USD}` |
| Last Updated | Date/time | |

### `NFTs` table
| Field | Type | Notes |
|---|---|---|
| Token ID | Single line text (primary) | Contract + `#` + tokenId |
| Wallet | Link to `Wallets` | |
| Collection | Single line text | |
| Name | Single line text | |
| Chain | Single select | |
| Floor Price USD | Currency | Best-effort floor estimate |
| Last Updated | Date/time | |

### `Transactions` table
| Field | Type | Notes |
|---|---|---|
| Hash | Single line text (primary) | Tx hash |
| Wallet | Link to `Wallets` | |
| Type | Single select | `swap`, `transfer_in`, `transfer_out`, `nft_buy`, `nft_sell` |
| From Token | Single line text | |
| To Token | Single line text | |
| Amount From | Number | |
| Amount To | Number | |
| Timestamp | Date/time | |

---

## 5. Data Sources & APIs (Free Tier)

| Purpose | Service | Why |
|---|---|---|
| EVM wallet data + webhooks | **Alchemy** (free tier) | Address activity webhooks, token balances, NFTs |
| Solana wallet data + webhooks | **Helius** (free tier) | Enhanced transactions, SPL token balances, NFT metadata |
| Token prices | **CoinGecko** (free, no key) | `/simple/price` endpoint, rate-limited at 10–30 req/min |
| Scam detection | **Anthropic Claude API** | Classifies unknown tokens by symbol, name, and contract metadata |

No paid APIs are required to run the system.

---

## 6. Core Flows

### 6a. Webhook → Airtable update (real-time)
1. Alchemy or Helius fires a webhook to the running server when a watched address has activity.
2. The server parses the event to extract: affected tokens, direction (in/out), amounts, tx hash.
3. For any token not yet in the `Tokens` table, Claude is called to classify it as scam or legit.
4. Scam tokens are recorded but excluded from `Holdings`.
5. Affected holdings are upserted in Airtable with new balances.
6. A price refresh is triggered for the affected tokens.
7. A row is inserted in `Transactions`.

### 6b. Periodic price refresh
1. Every 5 minutes a cron job fetches CoinGecko prices for all non-scam tokens in `Holdings`.
2. `Price USD` is updated; `Value USD` recalculates automatically via Airtable formula.

### 6c. Scam detection (Claude API)
1. Input: token symbol, name, contract address, chain, and any available metadata (decimals, total supply, verified flag from Alchemy/Helius).
2. Claude returns `{ isScam: boolean, reason: string }`.
3. Result is cached in the `Tokens` table — Claude is only called once per unique token.

### 6d. Full sync (`npm run sync`)
1. For each wallet in the `Wallets` table, fetch current token balances and NFTs.
2. Classify any new tokens via Claude.
3. Upsert all `Holdings` and `NFTs` rows.
4. Refresh all prices.

---

## 7. Code Style

- **Language:** TypeScript (strict mode, `noUncheckedIndexedAccess`)
- **Runtime:** Node.js 20+
- **Package manager:** npm
- **Formatting:** Prettier (default config)
- **HTTP server:** Express (minimal — only webhook receiver routes)
- **Env vars:** Validated at startup via a single `config.ts` — server refuses to start if any required key is missing
- **Logging:** Structured single-line logs with timestamp, level, and context object
- **Error handling:** Webhook handlers must never throw — catch, log, and return HTTP 200 to prevent provider retries flooding the server
- **No comments** unless the why is non-obvious

---

## 8. Environment Variables

```env
# Anthropic
ANTHROPIC_API_KEY=

# Airtable
AIRTABLE_API_KEY=
AIRTABLE_BASE_ID=

# Alchemy (EVM)
ALCHEMY_API_KEY=
ALCHEMY_WEBHOOK_SIGNING_KEY=

# Helius (Solana)
HELIUS_API_KEY=
HELIUS_WEBHOOK_SECRET=

# Server
PORT=3000
WEBHOOK_BASE_URL=   # Public URL where webhooks are delivered (e.g. via ngrok locally)
```

---

## 9. Testing Strategy

- **Unit tests** for scam detection prompt formatting and response parsing (`src/ai/scam-detector.ts`)
- **Unit tests** for webhook payload parsers (Alchemy and Helius) — use recorded real payloads as fixtures
- **Unit tests** for CoinGecko price mapping
- **Integration tests** (optional, against Airtable sandbox base) for upsert helpers
- **No end-to-end tests** against live chains — use fixture payloads

Test runner: **Vitest**

---

## 10. Boundaries

### Always
- Validate webhook signatures (Alchemy HMAC, Helius secret header) before processing any payload
- Mark tokens as scam in Airtable rather than deleting them — data is never destroyed
- Use prompt caching on the Claude API call for the scam-detection system prompt (saves cost)
- Deduplicate by tx hash before writing to `Transactions`

### Ask first
- Adding support for a new blockchain (requires new SDK + webhook provider integration)
- Changing the Airtable schema after initial setup (destructive to existing data)
- Increasing CoinGecko polling frequency (risks hitting free-tier rate limits)

### Never
- Store private keys or seed phrases anywhere in this codebase
- Call Claude for tokens already classified in the `Tokens` table
- Delete any Airtable rows — only upsert and flag
- Expose the webhook server without signature verification
