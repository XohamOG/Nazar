/**
 * Nazar program client for the server: the agent wallet (posts questions, cranks),
 * the attestor, and a second "reader" agent that buys Facts.
 */
import * as anchor from "@coral-xyz/anchor";
import { BN, Program } from "@coral-xyz/anchor";
import { Connection, Keypair, PublicKey } from "@solana/web3.js";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import bs58 from "bs58";
import idlJson from "./idl/nazar.json";
import type { Nazar } from "./idl/nazar";
import { env } from "./env";

export { BN, PublicKey };

export const SEED = {
  config: Buffer.from("config"),
  verifier: Buffer.from("verifier"),
  stake: Buffer.from("stake"),
  question: Buffer.from("question"),
  escrow: Buffer.from("escrow"),
  commit: Buffer.from("commit"),
  fact: Buffer.from("fact"),
};

export function parseSecretKey(v: string): Keypair {
  const s = v.trim();
  if (s.startsWith("[")) return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(s)));
  return Keypair.fromSecretKey(bs58.decode(s));
}

let cached: ReturnType<typeof build> | null = null;
function build() {
  const connection = new Connection(env.rpcUrl(), "confirmed");
  const programId = new PublicKey(env.programId() ?? (idlJson as { address: string }).address);
  const idl = { ...(idlJson as object), address: programId.toBase58() } as Nazar;
  const agent = parseSecretKey(env.agentKey());
  const attestor = parseSecretKey(env.attestorKey());
  const reader = env.readerKey() ? parseSecretKey(env.readerKey()!) : agent;
  const programFor = (kp: Keypair) =>
    new Program<Nazar>(
      idl,
      new anchor.AnchorProvider(connection, new anchor.Wallet(kp), {
        commitment: "confirmed",
        preflightCommitment: "confirmed",
      }),
    );
  return {
    connection,
    programId,
    agent,
    attestor,
    reader,
    asAgent: programFor(agent),
    asAttestor: programFor(attestor),
    asReader: programFor(reader),
    usdcMint: new PublicKey(env.usdcMint()),
    treasury: new PublicKey(env.treasury()),
  };
}
export const chain = () => (cached ??= build());

const pda = (seeds: (Buffer | Uint8Array)[]) => PublicKey.findProgramAddressSync(seeds, chain().programId)[0];
export const pdas = {
  config: () => pda([SEED.config]),
  verifier: (a: PublicKey) => pda([SEED.verifier, a.toBuffer()]),
  stakeVault: (a: PublicKey) => pda([SEED.stake, a.toBuffer()]),
  question: (requester: PublicKey, id: BN) => pda([SEED.question, requester.toBuffer(), id.toArrayLike(Buffer, "le", 8)]),
  commitment: (q: PublicKey, v: PublicKey) => pda([SEED.commit, q.toBuffer(), v.toBuffer()]),
  fact: (key: Uint8Array) => pda([SEED.fact, Buffer.from(key)]),
};

export interface PostQuestionInput {
  id: BN;
  template: number;
  contentHash: Buffer;
  factKey: Buffer;
  lat: number;
  lon: number;
  radiusM: number;
}

export async function postQuestion(input: PostQuestionInput) {
  const c = chain();
  const question = pdas.question(c.agent.publicKey, input.id);
  const sig = await c.asAgent.methods
    .postQuestion({
      id: input.id,
      template: input.template,
      contentHash: [...input.contentHash],
      factKey: [...input.factKey],
      latE6: Math.round(input.lat * 1e6),
      lonE6: Math.round(input.lon * 1e6),
      radiusM: input.radiusM,
      bountyPerVerifier: new BN(env.bountyMicro()),
      readPrice: new BN(env.readPriceMicro()),
      factTtlSecs: new BN(env.factTtlSecs()),
      commitSecs: new BN(env.commitSecs()),
      revealSecs: new BN(env.revealSecs()),
    })
    .accounts({
      requesterToken: getAssociatedTokenAddressSync(c.usdcMint, c.agent.publicKey),
      treasury: c.treasury,
      usdcMint: c.usdcMint,
      requester: c.agent.publicKey,
    } as never)
    .rpc();
  return { question, sig };
}

export const fetchQuestion = (q: PublicKey) => chain().asAgent.account.question.fetch(q);

/** All commitments for a question (memcmp on the `question` field right after the discriminator). */
export async function fetchCommitments(q: PublicKey) {
  const all = await chain().asAgent.account.commitment.all([{ memcmp: { offset: 8, bytes: q.toBase58() } }]);
  return all.map((a) => ({ pubkey: a.publicKey, ...a.account }));
}

export async function attest(q: PublicKey, verifier: PublicKey, passed: boolean) {
  return chain()
    .asAttestor.methods.attestEvidence(passed)
    .accounts({ question: q, commitment: pdas.commitment(q, verifier), attestor: chain().attestor.publicKey } as never)
    .rpc();
}

export async function resolve(q: PublicKey, verifiers: PublicKey[]) {
  const c = chain();
  const remaining = verifiers.flatMap((v) => [
    { pubkey: pdas.commitment(q, v), isSigner: false, isWritable: true },
    { pubkey: pdas.verifier(v), isSigner: false, isWritable: true },
    { pubkey: getAssociatedTokenAddressSync(c.usdcMint, v), isSigner: false, isWritable: true },
    { pubkey: pdas.stakeVault(v), isSigner: false, isWritable: true },
  ]);
  return c.asAgent.methods
    .resolveQuestion()
    .accounts({
      question: q,
      requesterToken: getAssociatedTokenAddressSync(c.usdcMint, c.agent.publicKey),
      treasury: c.treasury,
      cranker: c.agent.publicKey,
    } as never)
    .remainingAccounts(remaining)
    .rpc();
}

export async function recordFact(q: PublicKey) {
  return chain().asAgent.methods.recordFact().accounts({ question: q, payer: chain().agent.publicKey } as never).rpc();
}

export const fetchFact = (fact: PublicKey) => chain().asAgent.account.fact.fetchNullable(fact);

/** The reader agent pays for a Fact: 80% royalty split between the two verifiers on-chain. */
export async function readFact(factKey: Buffer) {
  const c = chain();
  const fact = pdas.fact(factKey);
  const f = await c.asReader.account.fact.fetch(fact);
  const sig = await c.asReader.methods
    .readFact()
    .accounts({
      fact,
      readerToken: getAssociatedTokenAddressSync(c.usdcMint, c.reader.publicKey),
      verifierAToken: getAssociatedTokenAddressSync(c.usdcMint, f.verifiers[0]),
      verifierBToken: getAssociatedTokenAddressSync(c.usdcMint, f.verifiers[1]),
      treasury: c.treasury,
      reader: c.reader.publicKey,
    } as never)
    .rpc();
  return { sig, fact, f };
}

/** Current cluster time (validator clocks can differ from the server clock). */
export async function chainNow(): Promise<number> {
  const c = chain();
  const t = await c.connection.getBlockTime(await c.connection.getSlot("confirmed"));
  return t ?? Math.floor(Date.now() / 1000);
}

export const statusName = (s: object) => Object.keys(s)[0] as "open" | "revealing" | "resolved" | "unresolved" | "cancelled";
export const attestationName = (s: object) => Object.keys(s)[0] as "pending" | "passed" | "failed";
