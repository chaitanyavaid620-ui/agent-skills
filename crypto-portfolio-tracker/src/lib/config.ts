function require_env(key: string): string {
  const val = process.env[key];
  if (!val) throw new Error(`Missing required environment variable: ${key}`);
  return val;
}

export interface Config {
  openRouter: { apiKey: string };
  airtable: { apiKey: string; baseId: string };
  alchemy: { apiKey: string; webhookSigningKey: string };
  helius: { apiKey: string; webhookSecret: string };
  server: { port: number; webhookBaseUrl: string };
}

export function loadConfig(): Config {
  return {
    openRouter: {
      apiKey: require_env("OPENROUTER_API_KEY"),
    },
    airtable: {
      apiKey: require_env("AIRTABLE_API_KEY"),
      baseId: require_env("AIRTABLE_BASE_ID"),
    },
    alchemy: {
      apiKey: require_env("ALCHEMY_API_KEY"),
      webhookSigningKey: require_env("ALCHEMY_WEBHOOK_SIGNING_KEY"),
    },
    helius: {
      apiKey: require_env("HELIUS_API_KEY"),
      webhookSecret: require_env("HELIUS_WEBHOOK_SECRET"),
    },
    server: {
      port: parseInt(process.env["PORT"] ?? "3000", 10),
      webhookBaseUrl: require_env("WEBHOOK_BASE_URL"),
    },
  };
}

