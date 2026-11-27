import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import * as anchor from "@coral-xyz/anchor";
import { Connection, Keypair, PublicKey } from "@solana/web3.js";
import idl from "../../target/idl/nazar.json";
import type { Nazar } from "../../target/types/nazar";

export const ROOT = path.resolve(__dirname, "../..");
export const KEYS_DIR = path.join(ROOT, ".keys");
export const STATE_FILE = path.join(KEYS_DIR, "devnet-state.json");

export const RPC_URL = process.env.SOLANA_RPC_URL ?? "https://api.devnet.solana.com";
export const CLUSTER = RPC_URL.includes("devnet") ? "devnet" : RPC_URL.includes("mainnet") ? "mainnet-beta" : "custom";

export function loadKeypair(file: string): Keypair {
  const p = file.startsWith("~") ? path.join(os.homedir(), file.slice(1)) : file;
  return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(p, "utf8"))));
}

/** Loads .keys/<name>.json, creating it if missing. */
export function namedKeypair(name: string): Keypair {
  fs.mkdirSync(KEYS_DIR, { recursive: true });
  const file = path.join(KEYS_DIR, `${name}.json`);
  if (fs.existsSync(file)) return loadKeypair(file);
  const kp = Keypair.generate();
  fs.writeFileSync(file, JSON.stringify(Array.from(kp.secretKey)), { mode: 0o600 });
  return kp;
}

export interface DevnetState {
  programId?: string;
  usdcMint?: string;
  treasury?: string;
  deviceGroup?: string;
  attestor?: string;
  agent?: string;
  verifiers?: Record<string, { deviceMint: string; deviceTokenAccount: string }>;
}

export const readState = (): DevnetState =>
  fs.existsSync(STATE_FILE) ? JSON.parse(fs.readFileSync(STATE_FILE, "utf8")) : {};
export const writeState = (s: DevnetState) => {
  fs.mkdirSync(KEYS_DIR, { recursive: true });
  fs.writeFileSync(STATE_FILE, JSON.stringify(s, null, 2));
};

export function connect() {
  const connection = new Connection(RPC_URL, "confirmed");
  const admin = loadKeypair(process.env.ANCHOR_WALLET ?? "~/.config/solana/id.json");
  const provider = new anchor.AnchorProvider(connection, new anchor.Wallet(admin), {
    commitment: "confirmed",
    preflightCommitment: "confirmed",
  });
  anchor.setProvider(provider);
  const program = new anchor.Program<Nazar>(idl as Nazar, provider);
  return { connection, admin, provider, program, programId: new PublicKey((idl as any).address) };
}
