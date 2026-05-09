import { describe, it, expect } from "vitest";
import { TABLE_SCHEMAS } from "../airtable/schema.js";

describe("TABLE_SCHEMAS", () => {
  const tableNames = TABLE_SCHEMAS.map((t) => t.name);

  it("defines all five required tables", () => {
    expect(tableNames).toContain("Wallets");
    expect(tableNames).toContain("Tokens");
    expect(tableNames).toContain("Holdings");
    expect(tableNames).toContain("NFTs");
    expect(tableNames).toContain("Transactions");
  });

  it("Wallets table has required fields", () => {
    const table = TABLE_SCHEMAS.find((t) => t.name === "Wallets")!;
    const fields = table.fields.map((f) => f.name);
    expect(fields).toContain("Address");
    expect(fields).toContain("Chain");
    expect(fields).toContain("Label");
    expect(fields).toContain("Last Synced");
  });

  it("Tokens table has required fields including scam detection fields", () => {
    const table = TABLE_SCHEMAS.find((t) => t.name === "Tokens")!;
    const fields = table.fields.map((f) => f.name);
    expect(fields).toContain("Symbol");
    expect(fields).toContain("Name");
    expect(fields).toContain("Contract Address");
    expect(fields).toContain("Chain");
    expect(fields).toContain("CoinGecko ID");
    expect(fields).toContain("Is Scam");
    expect(fields).toContain("Scam Reason");
  });

  it("Holdings table has required fields", () => {
    const table = TABLE_SCHEMAS.find((t) => t.name === "Holdings")!;
    const fields = table.fields.map((f) => f.name);
    expect(fields).toContain("Balance");
    expect(fields).toContain("Price USD");
    expect(fields).toContain("Last Updated");
  });

  it("NFTs table has required fields", () => {
    const table = TABLE_SCHEMAS.find((t) => t.name === "NFTs")!;
    const fields = table.fields.map((f) => f.name);
    expect(fields).toContain("Token ID");
    expect(fields).toContain("Collection");
    expect(fields).toContain("Name");
    expect(fields).toContain("Chain");
    expect(fields).toContain("Floor Price USD");
  });

  it("Transactions table has required fields", () => {
    const table = TABLE_SCHEMAS.find((t) => t.name === "Transactions")!;
    const fields = table.fields.map((f) => f.name);
    expect(fields).toContain("Hash");
    expect(fields).toContain("Type");
    expect(fields).toContain("From Token");
    expect(fields).toContain("To Token");
    expect(fields).toContain("Amount From");
    expect(fields).toContain("Amount To");
    expect(fields).toContain("Timestamp");
  });

  it("each table has at least one field", () => {
    for (const table of TABLE_SCHEMAS) {
      expect(table.fields.length, `${table.name} has no fields`).toBeGreaterThan(0);
    }
  });
});
