import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { loadConfig } from "../lib/config.js";

const REQUIRED_VARS = [
  "OPENROUTER_API_KEY",
  "AIRTABLE_API_KEY",
  "AIRTABLE_BASE_ID",
  "ALCHEMY_API_KEY",
  "ALCHEMY_WEBHOOK_SIGNING_KEY",
  "HELIUS_API_KEY",
  "HELIUS_WEBHOOK_SECRET",
  "WEBHOOK_BASE_URL",
];

function setAllVars() {
  for (const key of REQUIRED_VARS) {
    process.env[key] = "test-value";
  }
  process.env["PORT"] = "3000";
}

function clearAllVars() {
  for (const key of [...REQUIRED_VARS, "PORT"]) {
    delete process.env[key];
  }
}

describe("loadConfig", () => {
  beforeEach(clearAllVars);
  afterEach(clearAllVars);

  it("throws with the missing var name when a required var is absent", () => {
    setAllVars();
    delete process.env["AIRTABLE_API_KEY"];
    expect(() => loadConfig()).toThrow("AIRTABLE_API_KEY");
  });

  it("throws for each missing required var", () => {
    for (const key of REQUIRED_VARS) {
      setAllVars();
      delete process.env[key];
      expect(() => loadConfig(), `should throw for missing ${key}`).toThrow(key);
    }
  });

  it("returns structured config when all vars are present", () => {
    setAllVars();
    const config = loadConfig();
    expect(config.airtable.apiKey).toBe("test-value");
    expect(config.airtable.baseId).toBe("test-value");
    expect(config.alchemy.apiKey).toBe("test-value");
    expect(config.alchemy.webhookSigningKey).toBe("test-value");
    expect(config.helius.apiKey).toBe("test-value");
    expect(config.helius.webhookSecret).toBe("test-value");
    expect(config.openRouter.apiKey).toBe("test-value");
    expect(config.server.webhookBaseUrl).toBe("test-value");
    expect(config.server.port).toBe(3000);
  });

  it("defaults PORT to 3000 when not set", () => {
    setAllVars();
    delete process.env["PORT"];
    const config = loadConfig();
    expect(config.server.port).toBe(3000);
  });
});
