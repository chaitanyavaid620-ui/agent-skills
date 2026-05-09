export interface FieldDefinition {
  name: string;
  type: string;
  options?: Record<string, unknown>;
}

export interface TableSchema {
  name: string;
  fields: FieldDefinition[];
}

export const TABLE_SCHEMAS: TableSchema[] = [
  {
    name: "Wallets",
    fields: [
      { name: "Address", type: "singleLineText" },
      {
        name: "Chain",
        type: "singleSelect",
        options: { choices: [{ name: "evm" }, { name: "solana" }] },
      },
      { name: "Label", type: "singleLineText" },
      { name: "Last Synced", type: "dateTime", options: { timeZone: "utc", dateFormat: { name: "iso" }, timeFormat: { name: "24hour" } } },
    ],
  },
  {
    name: "Tokens",
    fields: [
      { name: "Symbol", type: "singleLineText" },
      { name: "Name", type: "singleLineText" },
      { name: "Contract Address", type: "singleLineText" },
      {
        name: "Chain",
        type: "singleSelect",
        options: { choices: [{ name: "evm" }, { name: "solana" }] },
      },
      { name: "CoinGecko ID", type: "singleLineText" },
      { name: "Is Scam", type: "checkbox", options: { icon: "check", color: "redBright" } },
      { name: "Scam Reason", type: "multilineText" },
    ],
  },
  {
    name: "Holdings",
    fields: [
      { name: "Wallet", type: "singleLineText" },
      { name: "Token", type: "singleLineText" },
      { name: "Balance", type: "number", options: { precision: 8 } },
      { name: "Price USD", type: "currency", options: { precision: 6, symbol: "$" } },
      { name: "Last Updated", type: "dateTime", options: { timeZone: "utc", dateFormat: { name: "iso" }, timeFormat: { name: "24hour" } } },
    ],
  },
  {
    name: "NFTs",
    fields: [
      { name: "Token ID", type: "singleLineText" },
      { name: "Wallet", type: "singleLineText" },
      { name: "Collection", type: "singleLineText" },
      { name: "Name", type: "singleLineText" },
      {
        name: "Chain",
        type: "singleSelect",
        options: { choices: [{ name: "evm" }, { name: "solana" }] },
      },
      { name: "Floor Price USD", type: "currency", options: { precision: 2, symbol: "$" } },
      { name: "Last Updated", type: "dateTime", options: { timeZone: "utc", dateFormat: { name: "iso" }, timeFormat: { name: "24hour" } } },
    ],
  },
  {
    name: "Transactions",
    fields: [
      { name: "Hash", type: "singleLineText" },
      { name: "Wallet", type: "singleLineText" },
      {
        name: "Type",
        type: "singleSelect",
        options: {
          choices: [
            { name: "swap" },
            { name: "transfer_in" },
            { name: "transfer_out" },
            { name: "nft_buy" },
            { name: "nft_sell" },
          ],
        },
      },
      { name: "From Token", type: "singleLineText" },
      { name: "To Token", type: "singleLineText" },
      { name: "Amount From", type: "number", options: { precision: 8 } },
      { name: "Amount To", type: "number", options: { precision: 8 } },
      { name: "Timestamp", type: "dateTime", options: { timeZone: "utc", dateFormat: { name: "iso" }, timeFormat: { name: "24hour" } } },
    ],
  },
];
