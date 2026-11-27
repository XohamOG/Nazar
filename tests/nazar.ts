import * as anchor from "@coral-xyz/anchor";
import { BN, Program } from "@coral-xyz/anchor";
import { Keypair, LAMPORTS_PER_SOL, PublicKey } from "@solana/web3.js";
import {
  createMint,
  getAccount,
  getOrCreateAssociatedTokenAccount,
  mintTo,
} from "@solana/spl-token";
import { expect } from "chai";
import { Nazar } from "../target/types/nazar";
import {
  ANSWER,
  Pdas,
  TEMPLATE,
  computeCommitment,
  createDeviceGroup,
  factKey,
  mintDeviceToken,
  newSalt,
  resolveRemainingAccounts,
  sha256,
} from "../scripts/lib/nazar";

const USDC = (n: number) => new BN(Math.round(n * 1_000_000));
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function expectError(p: Promise<unknown>, code: string) {
  try {
    await p;
  } catch (e: any) {
    const got = e?.error?.errorCode?.code ?? e?.message ?? String(e);
    expect(String(got)).to.contain(code);
    return;
  }
  expect.fail(`expected error ${code}`);
}

describe("nazar", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);
  const program = anchor.workspace.Nazar as Program<Nazar>;
  const conn = provider.connection;
  const admin = (provider.wallet as anchor.Wallet).payer;
  const pdas = new Pdas(program.programId);

  const attestor = Keypair.generate();
  const requester = Keypair.generate();
  const reader = Keypair.generate();
  const verifiers = Array.from({ length: 8 }, () => Keypair.generate());
  const [v1, v2, v3, v4, v5, v6, v7, v8] = verifiers;

  let usdcMint: PublicKey;
  let treasury: PublicKey;
  const ata: Record<string, PublicKey> = {};
  const bal = async (owner: Keypair | PublicKey) => {
    const key = owner instanceof Keypair ? owner.publicKey : owner;
    return Number((await getAccount(conn, ata[key.toBase58()] ?? key)).amount);
  };

  const BOUNTY = 0.5;
  const MIN_STAKE = 1;
  const READ_PRICE = 0.05;

  const configParams = (over: Partial<Record<string, unknown>> = {}) => ({
    attestor: attestor.publicKey,
    sgtGroup: PublicKey.default,
    requireSgt: false,
    minStake: USDC(MIN_STAKE),
    slashBps: 5000,
    feeBps: 0,
    royaltyBps: 8000,
    maxVerifiers: 3,
    quorum: 2,
    attestGraceSecs: new BN(0),
    ...over,
  });

  // ---------- helpers ----------
  let nextId = 1;
  async function postQuestion(opts: { commitSecs?: number; revealSecs?: number; subject?: string } = {}) {
    const id = new BN(nextId++);
    const question = pdas.question(requester.publicKey, id);
    const subject = opts.subject ?? `https://example.com/listing/${id.toString()}`;
    await program.methods
      .postQuestion({
        id,
        template: TEMPLATE.LISTING_BUILDING_MATCHES,
        contentHash: [...sha256(Buffer.from(subject))],
        factKey: [...factKey(TEMPLATE.LISTING_BUILDING_MATCHES, subject)],
        latE6: 19_076_000,
        lonE6: 72_877_700,
        radiusM: 150,
        bountyPerVerifier: USDC(BOUNTY),
        readPrice: USDC(READ_PRICE),
        factTtlSecs: new BN(7 * 24 * 3600),
        commitSecs: new BN(opts.commitSecs ?? 4),
        revealSecs: new BN(opts.revealSecs ?? 60),
      })
      .accounts({
        requesterToken: ata[requester.publicKey.toBase58()],
        treasury,
        usdcMint,
        requester: requester.publicKey,
      } as any)
      .signers([requester])
      .rpc();
    return { question, id, subject };
  }

  const vote = new Map<string, { answer: number; evidence: Buffer; salt: Buffer }>();
  const key = (q: PublicKey, v: Keypair) => `${q.toBase58()}:${v.publicKey.toBase58()}`;

  async function commit(q: PublicKey, v: Keypair, answer: number, override?: Buffer) {
    const evidence = sha256(Buffer.from(`photo-${v.publicKey.toBase58()}-${q.toBase58()}`));
    const salt = newSalt();
    vote.set(key(q, v), { answer, evidence, salt });
    const hash = override ?? computeCommitment(q, v.publicKey, answer, evidence, salt);
    await program.methods
      .commitAnswer([...hash])
      .accounts({ question: q, authority: v.publicKey } as any)
      .signers([v])
      .rpc();
  }

  async function reveal(q: PublicKey, v: Keypair, as?: { answer: number; evidence: Buffer; salt: Buffer }) {
    const s = as ?? vote.get(key(q, v))!;
    await program.methods
      .revealAnswer(s.answer, [...s.evidence], [...s.salt])
      .accounts({ question: q, authority: v.publicKey } as any)
      .signers([v])
      .rpc();
  }

  async function attest(q: PublicKey, v: Keypair, passed: boolean, signer = attestor) {
    await program.methods
      .attestEvidence(passed)
      .accounts({
        question: q,
        commitment: pdas.commitment(q, v.publicKey),
        attestor: signer.publicKey,
      } as any)
      .signers([signer])
      .rpc();
  }

  async function resolve(q: PublicKey, committers: Keypair[]) {
    await program.methods
      .resolveQuestion()
      .accounts({
        question: q,
        requesterToken: ata[requester.publicKey.toBase58()],
        treasury,
        cranker: admin.publicKey,
      } as any)
      .remainingAccounts(resolveRemainingAccounts(pdas, q, committers.map((c) => c.publicKey), usdcMint))
      .rpc();
  }

  async function register(v: Keypair, device?: { mint: PublicKey; tokenAccount: PublicKey }) {
    const d = device ?? { mint: Keypair.generate().publicKey, tokenAccount: Keypair.generate().publicKey };
    await program.methods
      .registerVerifier()
      .accounts({
        deviceMint: d.mint,
        deviceTokenAccount: d.tokenAccount,
        authorityToken: ata[v.publicKey.toBase58()],
        usdcMint,
        authority: v.publicKey,
      } as any)
      .signers([v])
      .rpc();
    return d;
  }

  // ---------- setup ----------
  before(async () => {
    const people = [attestor, requester, reader, ...verifiers];
    await Promise.all(
      people.map(async (k) => {
        const sig = await conn.requestAirdrop(k.publicKey, 10 * LAMPORTS_PER_SOL);
        await conn.confirmTransaction(sig, "confirmed");
      }),
    );
    usdcMint = await createMint(conn, admin, admin.publicKey, null, 6);
    treasury = (await getOrCreateAssociatedTokenAccount(conn, admin, usdcMint, admin.publicKey)).address;
    ata[admin.publicKey.toBase58()] = treasury;
    for (const k of [requester, reader, ...verifiers]) {
      const a = await getOrCreateAssociatedTokenAccount(conn, admin, usdcMint, k.publicKey);
      ata[k.publicKey.toBase58()] = a.address;
      await mintTo(conn, admin, usdcMint, a.address, admin, 100_000_000);
    }
    await program.methods
      .initializeConfig(configParams() as any)
      .accounts({ usdcMint, treasury, admin: admin.publicKey } as any)
      .rpc();
    for (const v of [v1, v2, v3, v4, v5, v6]) await register(v);
  });

  // ---------- tests ----------
  it("registers verifiers with stake", async () => {
    const v = await program.account.verifier.fetch(pdas.verifier(v1.publicKey));
    expect(v.stake.toNumber()).to.eq(USDC(MIN_STAKE).toNumber());
    expect(await bal(pdas.stakeVault(v1.publicKey))).to.eq(USDC(MIN_STAKE).toNumber());
  });

  let q1: PublicKey;
  let q1Subject: string;
  it("1. happy path: two agreeing verifiers are paid, leftover refunded, fact recorded", async () => {
    const { question, subject } = await postQuestion({ commitSecs: 3 });
    q1 = question;
    q1Subject = subject;
    const before = { r: await bal(requester), a: await bal(v1), b: await bal(v2) };
    expect(await bal(pdas.escrow(q1))).to.eq(USDC(BOUNTY * 3).toNumber());

    await commit(q1, v1, ANSWER.YES);
    await commit(q1, v2, ANSWER.YES);
    await sleep(4500); // commit phase ends (only 2 of 3 slots used)
    await reveal(q1, v1);
    await reveal(q1, v2);
    await attest(q1, v1, true);
    await attest(q1, v2, true);
    await resolve(q1, [v1, v2]);

    const q = await program.account.question.fetch(q1);
    expect(q.status).to.have.property("resolved");
    expect(q.answer).to.eq(ANSWER.YES);
    expect((await bal(v1)) - before.a).to.eq(USDC(BOUNTY).toNumber());
    expect((await bal(v2)) - before.b).to.eq(USDC(BOUNTY).toNumber());
    expect((await bal(requester)) - before.r).to.eq(USDC(BOUNTY).toNumber()); // 3 escrowed − 2 paid
    expect(await bal(pdas.escrow(q1))).to.eq(0);
    const ver = await program.account.verifier.fetch(pdas.verifier(v1.publicKey));
    expect(ver.activeCommits).to.eq(0);
    expect(ver.reputation).to.eq(1);

    await program.methods.recordFact().accounts({ question: q1, payer: admin.publicKey } as any).rpc();
    const f = await program.account.fact.fetch(pdas.fact(factKey(TEMPLATE.LISTING_BUILDING_MATCHES, subject)));
    expect(f.answer).to.eq(ANSWER.YES);
    expect(f.verifiers.map((k) => k.toBase58()).sort()).to.deep.eq([v1, v2].map((k) => k.publicKey.toBase58()).sort());
  });

  it("12. read_fact splits the royalty 80% between verifiers, 20% to treasury", async () => {
    const fact = pdas.fact(factKey(TEMPLATE.LISTING_BUILDING_MATCHES, q1Subject));
    const f = await program.account.fact.fetch(fact);
    const before = { a: await bal(f.verifiers[0]), b: await bal(f.verifiers[1]), t: await bal(treasury) };
    ata[reader.publicKey.toBase58()] ??= (await getOrCreateAssociatedTokenAccount(conn, admin, usdcMint, reader.publicKey)).address;
    await mintTo(conn, admin, usdcMint, ata[reader.publicKey.toBase58()], admin, 1_000_000);
    await program.methods
      .readFact()
      .accounts({
        fact,
        readerToken: ata[reader.publicKey.toBase58()],
        verifierAToken: ata[f.verifiers[0].toBase58()],
        verifierBToken: ata[f.verifiers[1].toBase58()],
        treasury,
        reader: reader.publicKey,
      } as any)
      .signers([reader])
      .rpc();
    const price = USDC(READ_PRICE).toNumber();
    expect((await bal(f.verifiers[0])) - before.a).to.eq(price * 0.4);
    expect((await bal(f.verifiers[1])) - before.b).to.eq(price * 0.4);
    expect((await bal(treasury)) - before.t).to.eq(price * 0.2);
    expect((await program.account.fact.fetch(fact)).reads).to.eq(1);
  });

  it("13a. a question cannot be resolved twice", async () => {
    await expectError(resolve(q1, [v1, v2]), "NotResolvable");
  });

  it("2–4. copy attack, wrong salt and late commits are rejected", async () => {
    const { question: q2 } = await postQuestion({ commitSecs: 4 });
    await commit(q2, v1, ANSWER.YES);
    const copied = computeCommitment(q2, v1.publicKey, vote.get(key(q2, v1))!.answer, vote.get(key(q2, v1))!.evidence, vote.get(key(q2, v1))!.salt);
    await commit(q2, v2, ANSWER.YES, copied); // v2 copies v1's hash
    await commit(q2, v3, ANSWER.NO);
    // max_verifiers reached → reveal phase; a 4th commit is refused
    await expectError(commit(q2, v4, ANSWER.YES), "QuestionNotOpen");
    await reveal(q2, v1);
    // 2. v2 tries to reveal using v1's values → bound to v1's key → mismatch
    await expectError(reveal(q2, v2, vote.get(key(q2, v1))), "CommitmentMismatch");
    // 3. v3 reveals with the wrong salt → mismatch
    const s3 = vote.get(key(q2, v3))!;
    await expectError(reveal(q2, v3, { ...s3, salt: newSalt() }), "CommitmentMismatch");
    // double reveal
    await expectError(reveal(q2, v1), "AlreadyRevealed");

    // 4. late commit on a fresh question
    const { question: q2b } = await postQuestion({ commitSecs: 1 });
    await sleep(2500);
    await expectError(commit(q2b, v1, ANSWER.YES), "CommitPhaseClosed");
  });

  it("6. 2 YES vs 1 NO: YES resolves, the NO verifier is slashed", async () => {
    const { question: q3 } = await postQuestion({ commitSecs: 30 });
    await commit(q3, v1, ANSWER.YES);
    await commit(q3, v2, ANSWER.YES);
    await commit(q3, v4, ANSWER.NO); // 3rd commit closes the commit phase immediately
    const t0 = await bal(treasury);
    for (const v of [v1, v2, v4]) await reveal(q3, v);
    for (const v of [v1, v2, v4]) await attest(q3, v, true);
    await resolve(q3, [v1, v2, v4]);
    const q = await program.account.question.fetch(q3);
    expect(q.status).to.have.property("resolved");
    expect(q.answer).to.eq(ANSWER.YES);
    const slashed = USDC(MIN_STAKE * 0.5).toNumber();
    expect((await bal(treasury)) - t0).to.eq(slashed);
    expect((await program.account.verifier.fetch(pdas.verifier(v4.publicKey))).stake.toNumber()).to.eq(
      USDC(MIN_STAKE).toNumber() - slashed,
    );
    // a slashed verifier below min stake can no longer commit
    const { question: q3b } = await postQuestion({ commitSecs: 30 });
    await expectError(commit(q3b, v4, ANSWER.YES), "InsufficientStake");
  });

  it("5. YES vs NO with only two verifiers: unresolved, full refund, no slashing", async () => {
    const { question: q4 } = await postQuestion({ commitSecs: 3 });
    const r0 = await bal(requester);
    await commit(q4, v1, ANSWER.YES);
    await commit(q4, v2, ANSWER.NO);
    await sleep(4000);
    await reveal(q4, v1);
    await reveal(q4, v2);
    await attest(q4, v1, true);
    await attest(q4, v2, true);
    await resolve(q4, [v1, v2]);
    const q = await program.account.question.fetch(q4);
    expect(q.status).to.have.property("unresolved");
    expect((await bal(requester)) - r0).to.eq(USDC(BOUNTY * 3).toNumber());
    expect((await program.account.verifier.fetch(pdas.verifier(v2.publicKey))).stake.toNumber()).to.eq(USDC(MIN_STAKE).toNumber());
  });

  it("7. a verifier who commits but never reveals is slashed", async () => {
    const { question: q5 } = await postQuestion({ commitSecs: 2, revealSecs: 4 });
    await commit(q5, v1, ANSWER.YES);
    await commit(q5, v2, ANSWER.YES);
    await commit(q5, v5, ANSWER.YES);
    await reveal(q5, v1);
    await reveal(q5, v2);
    await attest(q5, v1, true);
    await attest(q5, v2, true);
    // not resolvable until the reveal deadline (+ grace) passes
    await expectError(resolve(q5, [v1, v2, v5]), "NotResolvable");
    await sleep(7000);
    await resolve(q5, [v1, v2, v5]);
    expect((await program.account.verifier.fetch(pdas.verifier(v5.publicKey))).stake.toNumber()).to.eq(USDC(MIN_STAKE * 0.5).toNumber());
  });

  it("8. failed attestation does not count and is slashed", async () => {
    const { question: q6 } = await postQuestion({ commitSecs: 30 });
    await commit(q6, v1, ANSWER.YES);
    await commit(q6, v2, ANSWER.YES);
    await commit(q6, v6, ANSWER.YES);
    for (const v of [v1, v2, v6]) await reveal(q6, v);
    await attest(q6, v1, true);
    await attest(q6, v2, true);
    await attest(q6, v6, false);
    const v6Before = await bal(v6);
    await resolve(q6, [v1, v2, v6]);
    expect(await bal(v6)).to.eq(v6Before); // not paid
    expect((await program.account.verifier.fetch(pdas.verifier(v6.publicKey))).stake.toNumber()).to.eq(USDC(MIN_STAKE * 0.5).toNumber());
  });

  it("13b. only the attestor can attest; the requester cannot verify their own question; resolve needs every commitment", async () => {
    const { question: q } = await postQuestion({ commitSecs: 30 });
    await commit(q, v1, ANSWER.YES);
    await commit(q, v2, ANSWER.YES);
    await commit(q, v3, ANSWER.YES);
    for (const v of [v1, v2, v3]) await reveal(q, v);
    await expectError(attest(q, v1, true, v1), "Unauthorized");
    for (const v of [v1, v2, v3]) await attest(q, v, true);
    // leaving out one commitment (to dodge a slash, say) is rejected
    await expectError(resolve(q, [v1, v2]), "InvalidRemainingAccounts");
    await resolve(q, [v1, v2, v3]);

    // requester registers as a verifier and tries to answer their own question
    await register(requester);
    const { question: own } = await postQuestion({ commitSecs: 30 });
    await expectError(commit(own, requester, ANSWER.YES), "RequesterCannotVerify");
  });

  it("11. cancel only works before any commitment", async () => {
    const { question: qa } = await postQuestion();
    const r0 = await bal(requester);
    await program.methods
      .cancelQuestion()
      .accounts({ question: qa, requesterToken: ata[requester.publicKey.toBase58()], requester: requester.publicKey } as any)
      .signers([requester])
      .rpc();
    expect((await bal(requester)) - r0).to.eq(USDC(BOUNTY * 3).toNumber());

    const { question: qb } = await postQuestion({ commitSecs: 30 });
    await commit(qb, v1, ANSWER.YES);
    await expectError(
      program.methods
        .cancelQuestion()
        .accounts({ question: qb, requesterToken: ata[requester.publicKey.toBase58()], requester: requester.publicKey } as any)
        .signers([requester])
        .rpc(),
      "CannotCancel",
    );
  });

  it("9–10. device tokens: group member accepted, non-member rejected, one registration per device", async () => {
    const group = await createDeviceGroup(conn, admin);
    await program.methods
      .updateConfig(configParams({ requireSgt: true, sgtGroup: group }) as any)
      .accounts({ treasury, admin: admin.publicKey } as any)
      .rpc();

    // 10. a Token-2022 mint that isn't in the group is rejected
    const outsider = await mintDeviceToken(conn, admin, null, v8.publicKey);
    await expectError(register(v8, outsider), "DeviceTokenInvalid");

    // a real group member is accepted
    const device = await mintDeviceToken(conn, admin, group, v7.publicKey);
    await register(v7, device);
    const ver = await program.account.verifier.fetch(pdas.verifier(v7.publicKey));
    expect(ver.deviceMint.toBase58()).to.eq(device.mint.toBase58());

    // 9. the same device mint can't register a second wallet (SgtClaim already exists)
    await expectError(register(v8, device), "already in use");

    await program.methods
      .updateConfig(configParams() as any)
      .accounts({ treasury, admin: admin.publicKey } as any)
      .rpc();
  });

  it("withdraw_stake is blocked while a verifier has active commitments", async () => {
    const { question: q } = await postQuestion({ commitSecs: 30 });
    await commit(q, v3, ANSWER.YES);
    await expectError(
      program.methods
        .withdrawStake(USDC(0.1))
        .accounts({ authorityToken: ata[v3.publicKey.toBase58()], authority: v3.publicKey } as any)
        .signers([v3])
        .rpc(),
      "ActiveCommitments",
    );
    // v7 has none
    const b0 = await bal(v7);
    await program.methods
      .withdrawStake(USDC(0.25))
      .accounts({ authorityToken: ata[v7.publicKey.toBase58()], authority: v7.publicKey } as any)
      .signers([v7])
      .rpc();
    expect((await bal(v7)) - b0).to.eq(USDC(0.25).toNumber());
  });
});
