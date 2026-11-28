/** Server-side configuration. Optional integrations degrade gracefully and say so in the timeline. */
const opt = (k: string) => {
  const v = process.env[k];
  return v && v.trim() !== "" ? v.trim() : undefined;
};
const req = (k: string) => {
  const v = opt(k);
  if (!v) throw new Error(`Missing env var ${k} (see .env.example)`);
  return v;
};

export const env = {
  rpcUrl: () => opt("SOLANA_RPC_URL") ?? "https://api.devnet.solana.com",
  cluster: () => opt("SOLANA_CLUSTER") ?? "devnet",
  programId: () => opt("NAZAR_PROGRAM_ID"),
  usdcMint: () => req("USDC_MINT"),
  treasury: () => req("TREASURY_TOKEN_ACCOUNT"),
  deviceGroup: () => opt("DEVICE_TOKEN_GROUP"),
  agentKey: () => req("AGENT_SECRET_KEY"),
  attestorKey: () => req("ATTESTOR_SECRET_KEY"),
  readerKey: () => opt("READER_SECRET_KEY"),

  // Names set by Supabase's Vercel integration are accepted too (legacy and new API-key names).
  supabaseUrl: () => opt("SUPABASE_URL") ?? opt("NEXT_PUBLIC_SUPABASE_URL") ?? req("SUPABASE_URL"),
  supabaseServiceKey: () => opt("SUPABASE_SERVICE_ROLE_KEY") ?? opt("SUPABASE_SECRET_KEY") ?? req("SUPABASE_SERVICE_ROLE_KEY"),

  firecrawlKey: () => opt("FIRECRAWL_API_KEY"),

  elevenlabsKey: () => opt("ELEVENLABS_API_KEY"),
  elevenlabsAgentId: () => opt("ELEVENLABS_AGENT_ID"),
  elevenlabsPhoneNumberId: () => opt("ELEVENLABS_AGENT_PHONE_NUMBER_ID"),
  elevenlabsWebhookSecret: () => opt("ELEVENLABS_WEBHOOK_SECRET"),
  demoOwnerPhone: () => opt("DEMO_OWNER_PHONE"),

  visionProvider: () => opt("VISION_PROVIDER") as "gemini" | "anthropic" | "openai" | undefined,
  visionKey: () => opt("VISION_API_KEY"),
  visionModel: () => opt("VISION_MODEL"),

  // question economics + timing (devnet defaults; see docs/DECISIONS.md D14)
  bountyMicro: () => Number(opt("BOUNTY_MICRO_USDC") ?? 500_000),
  readPriceMicro: () => Number(opt("READ_PRICE_MICRO_USDC") ?? 50_000),
  commitSecs: () => Number(opt("QUESTION_COMMIT_SECS") ?? 240),
  revealSecs: () => Number(opt("QUESTION_REVEAL_SECS") ?? 300),
  factTtlSecs: () => Number(opt("FACT_TTL_SECS") ?? 7 * 24 * 3600),
  defaultRadiusM: () => Number(opt("QUESTION_RADIUS_M") ?? 150),
  /** Demo mode: the attestor skips the GPS-distance and "real outdoor photo" checks (labelled in the timeline). */
  demoMode: () => opt("DEMO_MODE") === "true",
};

export const explorerTx = (sig: string) => `https://explorer.solana.com/tx/${sig}?cluster=${env.cluster()}`;
export const explorerAddr = (a: string) => `https://explorer.solana.com/address/${a}?cluster=${env.cluster()}`;
