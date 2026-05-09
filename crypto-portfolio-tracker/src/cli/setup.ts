import axios from "axios";
import { loadConfig } from "../lib/config.js";
import { logger } from "../lib/logger.js";
import { TABLE_SCHEMAS } from "../airtable/schema.js";

async function listExistingTables(baseId: string, apiKey: string): Promise<string[]> {
  const res = await axios.get(`https://api.airtable.com/v0/meta/bases/${baseId}/tables`, {
    headers: { Authorization: `Bearer ${apiKey}` },
  });
  return (res.data.tables as Array<{ name: string }>).map((t) => t.name);
}

async function createTable(
  baseId: string,
  apiKey: string,
  name: string,
  fields: unknown[]
): Promise<void> {
  await axios.post(
    `https://api.airtable.com/v0/meta/bases/${baseId}/tables`,
    { name, fields },
    { headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" } }
  );
}

async function main() {
  const config = loadConfig();
  const { apiKey, baseId } = config.airtable;

  logger.info("Checking existing tables...");
  const existing = await listExistingTables(baseId, apiKey);
  logger.info("Found existing tables", { tables: existing });

  for (const table of TABLE_SCHEMAS) {
    if (existing.includes(table.name)) {
      logger.info(`Skipping table (already exists)`, { table: table.name });
      continue;
    }
    logger.info(`Creating table`, { table: table.name });
    await createTable(baseId, apiKey, table.name, table.fields);
    logger.info(`Created table`, { table: table.name });
  }

  logger.info("Setup complete.");
}

main().catch((err) => {
  logger.error("Setup failed", { error: String(err) });
  process.exit(1);
});
