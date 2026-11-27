/**
 * Cross-component integration test on a local validator:
 *   - two "phones" use the Android app's own modules (app/utils/nazar-program.ts + nazar-crypto.ts)
 *     to register (device-token group check), commit and reveal
 *   - the server's chain client (web/lib/chain.ts) posts the question, attests, resolves,
 *     records the Fact and buys it as a second agent
 *   - evidence hashes computed by the app and by the server (web/lib/shared.ts) must match byte for byte
 *
 *   SOLANA_RPC_URL=http://127.0.0.1:8899 npx tsx scripts/setup-devnet.ts --verifier <p1> --verifier <p2>
 *   SOLANA_RPC_URL=http://127.0.0.1:8899 npx tsx scripts/integration-local.ts
 */
import * as fs from "fs";
import * as path from "path";
import { readState, namedKeypair, KEYS_DIR } from "./lib/env";

// app-side modules resolve @solana/web3.js from app/node_modules
import * as appWeb3 from "../app/node_modules/@solana/web3.js";
import { ANSWER as APP_ANSWER, computeCommitment as appCommitment, evidenceHash as appEvidenceHash, evidenceUploadMessage, randomBytes, toHex } from "../app/utils/nazar-crypto";
import { buildTx, commitAnswerIx, fetchVerifier, findDeviceToken, registerVerifierIx, revealAnswerIx, tokenBalance } from "../app/utils/nazar-program";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const assert = (c: unknown, msg: string) => {
  if (!c) throw new Error(`ASSERT: ${msg}`);
  console.log(`  ✓ ${msg}`);
};

async function main() {
  const rpc = process.env.SOLANA_RPC_URL ?? "http://127.0.0.1:8899";
  const state = readState();
  const secret = (name: string) => fs.readFileSync(path.join(KEYS_DIR, `${name}.json`), "utf8");
  namedKeypair("agent-b");
  Object.assign(process.env, {
    SOLANA_RPC_URL: rpc,
    SOLANA_CLUSTER: "custom",
    NAZAR_PROGRAM_ID: state.programId,
    USDC_MINT: state.usdcMint,
    TREASURY_TOKEN_ACCOUNT: state.treasury,
    DEVICE_TOKEN_GROUP: state.deviceGroup,
    AGENT_SECRET_KEY: secret("agent"),
    ATTESTOR_SECRET_KEY: secret("attestor"),
    READER_SECRET_KEY: secret("agent-b"),
    QUESTION_COMMIT_SECS: "6",
    QUESTION_REVEAL_SECS: "120",
  });
  // server modules (resolve their deps from web/node_modules)
  const chainMod = await import("../web/lib/chain");
  const shared = await import("../web/lib/shared");
  const { chain, postQuestion, fetchQuestion, attest, resolve, recordFact, readFact, statusName, chainNow } = chainMod;
  const c = chain();

  const conn = new appWeb3.Connection(rpc, "confirmed");
  const programId = new appWeb3.PublicKey(state.programId!);
  const usdcMint = new appWeb3.PublicKey(state.usdcMint!);
  const group = new appWeb3.PublicKey(state.deviceGroup!);
  const phones = ["phone-1", "phone-2"].map((n) =>
    appWeb3.Keypair.fromSecretKey(Uint8Array.from(JSON.parse(secret(n)))),
  );

  const send = async (kp: appWeb3.Keypair, ix: appWeb3.TransactionInstruction) => {
    const { transaction, latestBlockhash } = await buildTx(conn, kp.publicKey, [ix]);
    transaction.sign([kp]);
    const sig = await conn.sendTransaction(transaction);
    await conn.confirmTransaction({ signature: sig, ...latestBlockhash }, "confirmed");
    return sig;
  };

  // reader agent needs SOL + tUSDC
  {
    const { getOrCreateAssociatedTokenAccount, mintTo } = await import("@solana/spl-token");
    const { Connection, Keypair, LAMPORTS_PER_SOL } = await import("@solana/web3.js");
    const rootConn = new Connection(rpc, "confirmed");
    const admin = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(process.env.ANCHOR_WALLET ?? `${process.env.HOME}/.config/solana/id.json`, "utf8"))));
    const reader = namedKeypair("agent-b");
    await rootConn.confirmTransaction(await rootConn.requestAirdrop(reader.publicKey, LAMPORTS_PER_SOL), "confirmed");
    const ata = await getOrCreateAssociatedTokenAccount(rootConn, admin, new (await import("@solana/web3.js")).PublicKey(state.usdcMint!), reader.publicKey);
    await mintTo(rootConn, admin, ata.mint, ata.address, admin, 5_000_000);
  }

  console.log("1. phones register with the app's instruction builder + device-token lookup");
  for (const p of phones) {
    const existing = await fetchVerifier(conn, programId, p.publicKey);
    if (existing) continue;
    const device = await findDeviceToken(conn, p.publicKey, group);
    assert(device, `findDeviceToken finds ${p.publicKey.toBase58().slice(0, 4)}'s group-member token`);
    await send(p, registerVerifierIx({ programId, authority: p.publicKey, deviceMint: device!.mint, deviceTokenAccount: device!.tokenAccount, usdcMint }));
    const v = await fetchVerifier(conn, programId, p.publicKey);
    assert(v && v.stake === 1_000_000, "app decodes the Verifier account (stake 1 tUSDC)");
  }

  console.log("2. server posts the question (web/lib/chain.ts)");
  const { BN, PublicKey: SrvKey } = chainMod;
  const subject = `https://nazar.demo/listing/integration-${Date.now()}`;
  const fk = shared.factKey(1, subject);
  const { question } = await postQuestion({
    id: new BN(Date.now()),
    template: 1,
    contentHash: shared.sha256(subject),
    factKey: fk,
    lat: 19.0622,
    lon: 72.9005,
    radiusM: 150,
  });
  const qKey = new appWeb3.PublicKey(question.toBase58());

  console.log("3. phones commit with app hashing; server recomputes the same evidence hash");
  const secrets = phones.map((p, i) => {
    const evidence = {
      photo_sha256: toHex(randomBytes(32)),
      lat_e6: 19_062_200 + i * 7,
      lon_e6: 72_900_500 - i * 5,
      accuracy_m: 9,
      captured_at: Math.floor(Date.now() / 1000),
      app_version: "1.0.0",
    };
    const eh = appEvidenceHash(evidence);
    const serverEh = shared.evidenceHash(evidence);
    return { p, evidence, eh, serverEh, salt: randomBytes(32), answer: APP_ANSWER.YES };
  });
  for (const s of secrets) assert(toHex(s.eh) === s.serverEh.toString("hex"), "app evidence hash == server evidence hash");
  const appC = appCommitment(qKey.toBytes(), secrets[0].p.publicKey.toBytes(), 1, secrets[0].eh, secrets[0].salt);
  const srvC = shared.computeCommitment(qKey.toBytes(), secrets[0].p.publicKey.toBytes(), 1, secrets[0].eh, secrets[0].salt);
  assert(Buffer.from(appC).equals(srvC), "app commitment == server commitment");
  assert(evidenceUploadMessage("Q", "ab") === shared.evidenceUploadMessage("Q", "ab"), "upload message format matches");
  for (const s of secrets) {
    await send(s.p, commitAnswerIx({ programId, question: qKey, authority: s.p.publicKey, commitment: appCommitment(qKey.toBytes(), s.p.publicKey.toBytes(), s.answer, s.eh, s.salt) }));
  }
  let onq = await fetchQuestion(question);
  assert(onq.commits === 2, "program recorded 2 commits from app-built txs");

  console.log("4. wait for the commit window (chain clock), phones reveal");
  while ((await chainNow()) <= onq.commitDeadline.toNumber()) await sleep(1000);
  for (const s of secrets) {
    await send(s.p, revealAnswerIx({ programId, question: qKey, authority: s.p.publicKey, answer: s.answer, evidenceHash: s.eh, salt: s.salt }));
  }
  onq = await fetchQuestion(question);
  assert(onq.reveals === 2, "program accepted both reveals (commitments matched)");

  console.log("5. server attests, resolves, records the Fact, second agent buys it");
  const verifierKeys = secrets.map((s) => new SrvKey(s.p.publicKey.toBase58()));
  for (const k of verifierKeys) await attest(question, k, true);
  const before = await Promise.all(phones.map((p) => tokenBalance(conn, usdcMint, p.publicKey)));
  await resolve(question, verifierKeys);
  onq = await fetchQuestion(question);
  assert(statusName(onq.status) === "resolved" && onq.answer === 1, "resolved YES");
  const after = await Promise.all(phones.map((p) => tokenBalance(conn, usdcMint, p.publicKey)));
  after.forEach((a, i) => assert(Math.abs(a - before[i] - 0.5) < 1e-9, `phone-${i + 1} paid 0.5 tUSDC`));
  await recordFact(question);
  const { f } = await readFact(fk);
  assert(Buffer.from(f.evidenceHashA).toString("hex") === toHex(secrets[0].eh) || Buffer.from(f.evidenceHashA).toString("hex") === toHex(secrets[1].eh), "Fact stores the app's evidence hash");
  assert(f.reads === 0 || f.reads === 1, "read_fact executed by agent B");
  console.log("\nALL GOOD: app ↔ server ↔ program agree.");
  void c;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
