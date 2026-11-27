/**
 * Shared helpers for tests and devnet scripts: PDAs, the commitment hash,
 * evidence hashing, the mock device-token group, and resolve's remaining accounts.
 */
import { createHash, randomBytes } from "crypto";
import * as anchor from "@coral-xyz/anchor";
import {
  Connection,
  Keypair,
  PublicKey,
  SystemProgram,
  Transaction,
  sendAndConfirmTransaction,
} from "@solana/web3.js";
import {
  ExtensionType,
  TOKEN_2022_PROGRAM_ID,
  createAssociatedTokenAccountIdempotentInstruction,
  createInitializeGroupMemberPointerInstruction,
  createInitializeGroupPointerInstruction,
  createInitializeMintInstruction,
  createMintToInstruction,
  getAssociatedTokenAddressSync,
  getMintLen,
  tokenGroupInitializeGroupWithRentTransfer,
  tokenGroupMemberInitializeWithRentTransfer,
} from "@solana/spl-token";

export const SEED = {
  config: Buffer.from("config"),
  verifier: Buffer.from("verifier"),
  sgt: Buffer.from("sgt"),
  stake: Buffer.from("stake"),
  question: Buffer.from("question"),
  escrow: Buffer.from("escrow"),
  commit: Buffer.from("commit"),
  fact: Buffer.from("fact"),
};

export const ANSWER = { NO: 0, YES: 1, CANT_TELL: 2 } as const;
export const TEMPLATE = { LISTING_BUILDING_MATCHES: 1, SHOP_OPEN_NOW: 2, ITEM_IN_STOCK: 3 } as const;

/** Seeker Genesis Token group on mainnet (docs.solanamobile.com). */
export const SEEKER_GENESIS_TOKEN_GROUP = new PublicKey(
  "GT22s89nU4iWFkNXj1Bw6uYhJJWDRPpShHt4Bk8f99Te",
);

export const sha256 = (...parts: (Buffer | Uint8Array)[]): Buffer => {
  const h = createHash("sha256");
  parts.forEach((p) => h.update(p));
  return h.digest();
};

export const u64le = (n: number | bigint | anchor.BN): Buffer => {
  const b = Buffer.alloc(8);
  b.writeBigUInt64LE(BigInt(n.toString()));
  return b;
};

export class Pdas {
  constructor(public programId: PublicKey) {}
  private find(seeds: (Buffer | Uint8Array)[]) {
    return PublicKey.findProgramAddressSync(seeds, this.programId)[0];
  }
  config() { return this.find([SEED.config]); }
  verifier(authority: PublicKey) { return this.find([SEED.verifier, authority.toBuffer()]); }
  sgtClaim(deviceMint: PublicKey) { return this.find([SEED.sgt, deviceMint.toBuffer()]); }
  stakeVault(authority: PublicKey) { return this.find([SEED.stake, authority.toBuffer()]); }
  question(requester: PublicKey, id: number | bigint | anchor.BN) {
    return this.find([SEED.question, requester.toBuffer(), u64le(id)]);
  }
  escrow(question: PublicKey) { return this.find([SEED.escrow, question.toBuffer()]); }
  commitment(question: PublicKey, verifier: PublicKey) {
    return this.find([SEED.commit, question.toBuffer(), verifier.toBuffer()]);
  }
  fact(factKey: Buffer | Uint8Array) { return this.find([SEED.fact, Buffer.from(factKey)]); }
}

/** commitment = sha256(question ‖ verifier ‖ answer ‖ evidence_hash ‖ salt) — must match the program. */
export const computeCommitment = (
  question: PublicKey,
  verifier: PublicKey,
  answer: number,
  evidenceHash: Buffer,
  salt: Buffer,
): Buffer => sha256(question.toBuffer(), verifier.toBuffer(), Buffer.from([answer]), evidenceHash, salt);

export interface Evidence {
  photo_sha256: string;
  lat_e6: number;
  lon_e6: number;
  accuracy_m: number;
  captured_at: number;
  app_version: string;
}

/** Canonical JSON (sorted keys) so app, server and attestor hash identically. */
export const canonicalJson = (obj: Record<string, unknown>): string =>
  JSON.stringify(Object.keys(obj).sort().reduce((acc, k) => ({ ...acc, [k]: obj[k] }), {}));

export const evidenceHash = (e: Evidence): Buffer => sha256(Buffer.from(canonicalJson(e as any)));

/** fact_key = sha256(template ‖ canonical subject id) */
export const factKey = (template: number, subjectId: string): Buffer =>
  sha256(Buffer.from([template]), Buffer.from(subjectId.trim().toLowerCase()));

export const newSalt = (): Buffer => randomBytes(32);

/**
 * Resolve's remaining accounts: for every commitment on the question, in any order,
 * [commitment, verifier PDA, verifier payment token account, stake vault], all writable.
 */
export const resolveRemainingAccounts = (
  pdas: Pdas,
  question: PublicKey,
  verifierAuthorities: PublicKey[],
  usdcMint: PublicKey,
) =>
  verifierAuthorities.flatMap((v) => [
    { pubkey: pdas.commitment(question, v), isSigner: false, isWritable: true },
    { pubkey: pdas.verifier(v), isSigner: false, isWritable: true },
    { pubkey: getAssociatedTokenAddressSync(usdcMint, v), isSigner: false, isWritable: true },
    { pubkey: pdas.stakeVault(v), isSigner: false, isWritable: true },
  ]);

/** Creates a Token-2022 group mint, used on devnet as a stand-in for the Seeker Genesis Token group. */
export async function createDeviceGroup(connection: Connection, payer: Keypair): Promise<PublicKey> {
  const mint = Keypair.generate();
  const space = getMintLen([ExtensionType.GroupPointer]);
  const lamports = await connection.getMinimumBalanceForRentExemption(space);
  const tx = new Transaction().add(
    SystemProgram.createAccount({
      fromPubkey: payer.publicKey,
      newAccountPubkey: mint.publicKey,
      space,
      lamports,
      programId: TOKEN_2022_PROGRAM_ID,
    }),
    createInitializeGroupPointerInstruction(mint.publicKey, payer.publicKey, mint.publicKey, TOKEN_2022_PROGRAM_ID),
    createInitializeMintInstruction(mint.publicKey, 0, payer.publicKey, null, TOKEN_2022_PROGRAM_ID),
  );
  await sendAndConfirmTransaction(connection, tx, [payer, mint], { commitment: "confirmed" });
  await tokenGroupInitializeGroupWithRentTransfer(
    connection, payer, mint.publicKey, payer, payer.publicKey, BigInt(1_000_000),
    [], { commitment: "confirmed" }, TOKEN_2022_PROGRAM_ID,
  );
  return mint.publicKey;
}

/**
 * Mints one device token (a Token-2022 group member, like an SGT) to `owner`.
 * Returns the member mint and the owner's Token-2022 token account.
 */
export async function mintDeviceToken(
  connection: Connection,
  payer: Keypair,
  group: PublicKey | null,
  owner: PublicKey,
): Promise<{ mint: PublicKey; tokenAccount: PublicKey }> {
  const mint = Keypair.generate();
  const extensions = group ? [ExtensionType.GroupMemberPointer] : [];
  const space = getMintLen(extensions);
  const lamports = await connection.getMinimumBalanceForRentExemption(space);
  const tx = new Transaction().add(
    SystemProgram.createAccount({
      fromPubkey: payer.publicKey,
      newAccountPubkey: mint.publicKey,
      space,
      lamports,
      programId: TOKEN_2022_PROGRAM_ID,
    }),
  );
  if (group) {
    tx.add(createInitializeGroupMemberPointerInstruction(mint.publicKey, payer.publicKey, mint.publicKey, TOKEN_2022_PROGRAM_ID));
  }
  tx.add(createInitializeMintInstruction(mint.publicKey, 0, payer.publicKey, null, TOKEN_2022_PROGRAM_ID));
  await sendAndConfirmTransaction(connection, tx, [payer, mint], { commitment: "confirmed" });
  if (group) {
    await tokenGroupMemberInitializeWithRentTransfer(
      connection, payer, mint.publicKey, payer, group, payer.publicKey,
      [], { commitment: "confirmed" }, TOKEN_2022_PROGRAM_ID,
    );
  }
  const tokenAccount = getAssociatedTokenAddressSync(mint.publicKey, owner, false, TOKEN_2022_PROGRAM_ID);
  await sendAndConfirmTransaction(
    connection,
    new Transaction().add(
      createAssociatedTokenAccountIdempotentInstruction(payer.publicKey, tokenAccount, owner, mint.publicKey, TOKEN_2022_PROGRAM_ID),
      createMintToInstruction(mint.publicKey, tokenAccount, payer.publicKey, 1, [], TOKEN_2022_PROGRAM_ID),
    ),
    [payer],
    { commitment: "confirmed" },
  );
  return { mint: mint.publicKey, tokenAccount };
}

export const explorerTx = (sig: string, cluster = "devnet") =>
  `https://explorer.solana.com/tx/${sig}?cluster=${cluster}`;
export const explorerAddr = (addr: PublicKey | string, cluster = "devnet") =>
  `https://explorer.solana.com/address/${addr.toString()}?cluster=${cluster}`;
