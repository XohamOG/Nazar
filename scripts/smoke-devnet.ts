/**
 * Full question lifecycle with two script-controlled verifiers. Prints an Explorer
 * link for every step: paste the output into README "On-chain proof".
 *
 *   npx tsx scripts/smoke-devnet.ts
 *
 * Requires scripts/setup-devnet.ts to have run first.
 */
import { BN } from "@coral-xyz/anchor";
import { Keypair, LAMPORTS_PER_SOL, PublicKey, SystemProgram, Transaction, sendAndConfirmTransaction } from "@solana/web3.js";
import { getOrCreateAssociatedTokenAccount, mintTo } from "@solana/spl-token";
import * as anchor from "@coral-xyz/anchor";
import idl from "../target/idl/nazar.json";
import type { Nazar } from "../target/types/nazar";
import { connect, namedKeypair, readState, writeState, CLUSTER } from "./lib/env";
import {
  ANSWER,
  Pdas,
  TEMPLATE,
  computeCommitment,
  evidenceHash,
  explorerTx,
  factKey,
  mintDeviceToken,
  newSalt,
  resolveRemainingAccounts,
  sha256,
} from "./lib/nazar";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Wait until the cluster's clock passes `unixTs` (the validator clock can lag wall time). */
async function waitForChainTime(connection: import("@solana/web3.js").Connection, unixTs: number) {
  for (;;) {
    const t = await connection.getBlockTime(await connection.getSlot("confirmed"));
    if (t !== null && t > unixTs) return;
    await sleep(1500);
  }
}
const COMMIT_SECS = Number(process.env.SMOKE_COMMIT_SECS ?? 25);

async function main() {
  const { connection, admin, program, programId } = connect();
  const pdas = new Pdas(programId);
  const state = readState();
  if (!state.usdcMint || !state.deviceGroup) throw new Error("Run scripts/setup-devnet.ts first");
  const usdcMint = new PublicKey(state.usdcMint);
  const treasury = new PublicKey(state.treasury!);
  const group = new PublicKey(state.deviceGroup);
  const agent = namedKeypair("agent");
  const attestor = namedKeypair("attestor");
  const verifiers = [namedKeypair("smoke-verifier-1"), namedKeypair("smoke-verifier-2")];
  const links: string[] = [];
  const log = (label: string, sig: string) => {
    const line = `- ${label}: ${explorerTx(sig, CLUSTER)}`;
    links.push(line);
    console.log(line);
  };
  const as = (kp: Keypair) =>
    new anchor.Program<Nazar>(idl as Nazar, new anchor.AnchorProvider(connection, new anchor.Wallet(kp), { commitment: "confirmed" }));

  // fund + register the two script verifiers (once)
  state.verifiers ??= {};
  for (const v of verifiers) {
    const key = v.publicKey.toBase58();
    if ((await connection.getBalance(v.publicKey)) < 0.03 * LAMPORTS_PER_SOL) {
      await sendAndConfirmTransaction(
        connection,
        new Transaction().add(SystemProgram.transfer({ fromPubkey: admin.publicKey, toPubkey: v.publicKey, lamports: 0.05 * LAMPORTS_PER_SOL })),
        [admin],
      );
    }
    const ata = await getOrCreateAssociatedTokenAccount(connection, admin, usdcMint, v.publicKey);
    await mintTo(connection, admin, usdcMint, ata.address, admin, 10 * 1_000_000);
    if (!(await connection.getAccountInfo(pdas.verifier(v.publicKey)))) {
      const d = state.verifiers[key] ?? (await (async () => {
        const t = await mintDeviceToken(connection, admin, group, v.publicKey);
        return { deviceMint: t.mint.toBase58(), deviceTokenAccount: t.tokenAccount.toBase58() };
      })());
      state.verifiers[key] = d;
      writeState(state);
      const sig = await as(v).methods
        .registerVerifier()
        .accounts({
          deviceMint: new PublicKey(d.deviceMint),
          deviceTokenAccount: new PublicKey(d.deviceTokenAccount),
          authorityToken: ata.address,
          usdcMint,
          authority: v.publicKey,
        } as any)
        .rpc();
      log(`register_verifier (${key.slice(0, 4)}…, device-token group check)`, sig);
    }
  }

  // 1. agent posts a question
  const id = new BN(Date.now());
  const subject = `https://nazar.demo/listing/shanti-niwas-302?run=${id.toString()}`;
  const question = pdas.question(agent.publicKey, id);
  const agentAta = await getOrCreateAssociatedTokenAccount(connection, admin, usdcMint, agent.publicKey);
  let sig = await as(agent).methods
    .postQuestion({
      id,
      template: TEMPLATE.LISTING_BUILDING_MATCHES,
      contentHash: [...sha256(Buffer.from(subject))],
      factKey: [...factKey(TEMPLATE.LISTING_BUILDING_MATCHES, subject)],
      latE6: 19_076_000,
      lonE6: 72_877_700,
      radiusM: 150,
      bountyPerVerifier: new BN(500_000),
      readPrice: new BN(50_000),
      factTtlSecs: new BN(7 * 24 * 3600),
      commitSecs: new BN(COMMIT_SECS),
      revealSecs: new BN(300),
    })
    .accounts({ requesterToken: agentAta.address, treasury, usdcMint, requester: agent.publicKey } as any)
    .rpc();
  log("post_question (1.5 tUSDC escrowed)", sig);

  // 2. both verifiers commit
  const secrets = verifiers.map((v, i) => {
    const ev = {
      photo_sha256: sha256(Buffer.from(`nameplate-photo-${i}-${id}`)).toString("hex"),
      lat_e6: 19_076_010 + i,
      lon_e6: 72_877_690 + i,
      accuracy_m: 8,
      captured_at: Math.floor(Date.now() / 1000),
      app_version: "smoke",
    };
    return { v, answer: ANSWER.YES, evidence: evidenceHash(ev), salt: newSalt() };
  });
  for (const s of secrets) {
    sig = await as(s.v).methods
      .commitAnswer([...computeCommitment(question, s.v.publicKey, s.answer, s.evidence, s.salt)])
      .accounts({ question, authority: s.v.publicKey } as any)
      .rpc();
    log(`commit_answer (${s.v.publicKey.toBase58().slice(0, 4)}…)`, sig);
  }

  // 3. wait for the commit phase to end, then reveal
  const q = await program.account.question.fetch(question);
  console.log("waiting for the commit phase to end (chain clock)…");
  await waitForChainTime(connection, q.commitDeadline.toNumber() + 1);
  for (const s of secrets) {
    sig = await as(s.v).methods
      .revealAnswer(s.answer, [...s.evidence], [...s.salt])
      .accounts({ question, authority: s.v.publicKey } as any)
      .rpc();
    log(`reveal_answer (${s.v.publicKey.toBase58().slice(0, 4)}…)`, sig);
  }

  // 4. attestor
  for (const s of secrets) {
    sig = await as(attestor).methods
      .attestEvidence(true)
      .accounts({ question, commitment: pdas.commitment(question, s.v.publicKey), attestor: attestor.publicKey } as any)
      .rpc();
    log(`attest_evidence (${s.v.publicKey.toBase58().slice(0, 4)}…)`, sig);
  }

  // 5. crank
  sig = await program.methods
    .resolveQuestion()
    .accounts({ question, requesterToken: agentAta.address, treasury, cranker: admin.publicKey } as any)
    .remainingAccounts(resolveRemainingAccounts(pdas, question, verifiers.map((v) => v.publicKey), usdcMint))
    .rpc();
  log("resolve_question (2 paid, leftover refunded)", sig);

  sig = await program.methods.recordFact().accounts({ question, payer: admin.publicKey } as any).rpc();
  log("record_fact (7-day Fact)", sig);

  // 6. a second agent reads the fact
  const fact = pdas.fact(factKey(TEMPLATE.LISTING_BUILDING_MATCHES, subject));
  const f = await program.account.fact.fetch(fact);
  const reader = namedKeypair("smoke-reader");
  if ((await connection.getBalance(reader.publicKey)) < 0.01 * LAMPORTS_PER_SOL) {
    await sendAndConfirmTransaction(
      connection,
      new Transaction().add(SystemProgram.transfer({ fromPubkey: admin.publicKey, toPubkey: reader.publicKey, lamports: 0.02 * LAMPORTS_PER_SOL })),
      [admin],
    );
  }
  const readerAta = await getOrCreateAssociatedTokenAccount(connection, admin, usdcMint, reader.publicKey);
  await mintTo(connection, admin, usdcMint, readerAta.address, admin, 1_000_000);
  const vAtas = await Promise.all(f.verifiers.map((k) => getOrCreateAssociatedTokenAccount(connection, admin, usdcMint, k)));
  sig = await as(reader).methods
    .readFact()
    .accounts({
      fact,
      readerToken: readerAta.address,
      verifierAToken: vAtas[0].address,
      verifierBToken: vAtas[1].address,
      treasury,
      reader: reader.publicKey,
    } as any)
    .rpc();
  log("read_fact (80% royalty to verifiers)", sig);

  console.log(`\nquestion ${question.toBase58()}\nfact ${fact.toBase58()}\n\n## On-chain proof (paste into README)\n${links.join("\n")}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
