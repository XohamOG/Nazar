/**
 * The cost ladder: Fact reuse → web (Firecrawl) → call (ElevenLabs) → humans (Solana).
 * `ask()` runs the cheap rungs immediately; `tick()` is idempotent and advances a question
 * (call polling, attestation, resolve, fact recording). The console calls tick every few
 * seconds while a question is live, so no cron is needed.
 */
import { BN } from "@coral-xyz/anchor";
import { PublicKey } from "@solana/web3.js";
import { env } from "./env";
import { db, ladderEvent, EVIDENCE_BUCKET } from "./supabase";
import { scrapeListing, ListingFields } from "./firecrawl";
import { callsConfigured, getConversation, startCall, CallOutcome } from "./elevenlabs";
import { readNameplate, visionConfigured } from "./vision";
import {
  ANSWER,
  ANSWER_LABEL,
  TEMPLATE,
  canonicalJson,
  evidenceHash,
  factKey,
  haversineM,
  nameSimilarity,
  sha256,
  Evidence,
} from "./shared";
import {
  attest,
  attestationName,
  chain,
  chainNow,
  fetchCommitments,
  fetchFact,
  fetchQuestion,
  pdas,
  postQuestion,
  readFact,
  recordFact,
  resolve,
  statusName,
} from "./chain";

export interface QuestionRow {
  id: string;
  created_at: string;
  stage: string;
  template: number;
  subject_url: string;
  fact_key: string;
  question_text: string;
  building_name: string | null;
  extracted: ListingFields | null;
  call_result: CallOutcome | null;
  answer: number | null;
  answered_by: string | null;
  lat: number | null;
  lon: number | null;
  radius_m: number;
  bounty: number | null;
  onchain_id: string | null;
  onchain_pubkey: string | null;
  onchain_status: string | null;
  commit_deadline: string | null;
  reveal_deadline: string | null;
  commits: number;
  reveals: number;
  attested: number;
  fact_pubkey: string | null;
}

const short = (k: string | PublicKey) => {
  const s = k.toString();
  return `${s.slice(0, 4)}…${s.slice(-4)}`;
};
const usdc = (micro: number) => (micro / 1_000_000).toFixed(2);
const iso = (unix: number) => new Date(unix * 1000).toISOString();

async function load(id: string): Promise<QuestionRow> {
  const { data, error } = await db().from("questions").select("*").eq("id", id).single();
  if (error || !data) throw new Error(`question ${id} not found`);
  return data as QuestionRow;
}
async function update(id: string, patch: Partial<QuestionRow>) {
  const { error } = await db().from("questions").update(patch).eq("id", id);
  if (error) throw new Error(`update failed: ${error.message}`);
}

export function normalizeSubject(url: string) {
  const u = new URL(url.trim());
  u.hash = "";
  return u.toString().replace(/\/$/, "");
}

// ------------------------------------------------------------------ ask

export interface AskInput {
  url: string;
  question?: string;
  lat?: number;
  lon?: number;
  phone?: string;
}

export async function ask(input: AskInput): Promise<string> {
  const subject = normalizeSubject(input.url);
  const template = TEMPLATE.LISTING_BUILDING_MATCHES;
  const fk = factKey(template, subject).toString("hex");
  const questionText = input.question?.trim() || "Is this flat still available, and is the building real?";

  const { data, error } = await db()
    .from("questions")
    .insert({
      stage: "web",
      template,
      subject_url: subject,
      fact_key: fk,
      question_text: questionText,
      lat: input.lat ?? null,
      lon: input.lon ?? null,
      radius_m: env.defaultRadiusM(),
    })
    .select()
    .single();
  if (error || !data) throw new Error(`could not create question: ${error?.message}`);
  const q = data as QuestionRow;
  if (input.phone) await db().from("question_private").upsert({ question_id: q.id, contact_phone: input.phone });

  // Rung 0: someone already verified this subject and the Fact hasn't expired.
  const { data: fact } = await db()
    .from("facts")
    .select("*")
    .eq("fact_key", fk)
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();
  if (fact) {
    await ladderEvent(q.id, "fact", "info", "Already verified on-chain: buying the Fact instead of a new bounty", {
      verified_at: fact.verified_at,
      expires_at: fact.expires_at,
      price: fact.read_price,
    });
    const res = await buyFact(fk, q.id);
    await update(q.id, { stage: "answered", answer: res.answer, answered_by: "fact" });
    return q.id;
  }

  // Rung 1: web
  await ladderEvent(q.id, "web", "started", "Reading the listing with Firecrawl");
  let fields: ListingFields = {};
  try {
    const r = await scrapeListing(subject);
    fields = r.fields ?? {};
    await ladderEvent(
      q.id,
      "web",
      "done",
      r.source === "firecrawl" ? "Firecrawl extracted the listing" : "Read the listing's JSON-LD (Firecrawl key not set)",
      { fields, source: r.source },
    );
  } catch (e) {
    await ladderEvent(q.id, "web", "failed", "Could not read the listing", { error: String(e) });
  }
  const lat = input.lat ?? fields.latitude ?? null;
  const lon = input.lon ?? fields.longitude ?? null;
  await update(q.id, { extracted: fields, building_name: fields.building_name ?? null, lat, lon });

  if (fields.availability_status === "rented") {
    await ladderEvent(q.id, "web", "done", `Answered by the web for ≈ ₹0: the listing says "${fields.availability_text ?? "rented"}"`);
    await update(q.id, { stage: "answered", answer: ANSWER.NO, answered_by: "web" });
    return q.id;
  }
  if (lat == null || lon == null) {
    await ladderEvent(q.id, "web", "failed", "No location on the listing: add a map pin to send humans");
    await update(q.id, { stage: "failed" });
    return q.id;
  }

  // Rung 2: call. Only numbers the requester supplied, or the demo owner number; never auto-dial scraped numbers
  // unless ALLOW_LISTING_CALLS=true (see docs/THREAT_MODEL.md #11).
  const phone =
    input.phone ??
    env.demoOwnerPhone() ??
    (process.env.ALLOW_LISTING_CALLS === "true" ? fields.contact_phone : undefined);
  if (callsConfigured() && phone) {
    try {
      const { conversationId } = await startCall(phone, {
        building_name: fields.building_name ?? "the building",
        locality: fields.locality ?? "",
        listing_title: fields.title ?? "your flat listing",
        rent: fields.rent ?? "",
      });
      await db().from("question_private").upsert({ question_id: q.id, contact_phone: phone, call_id: conversationId });
      await ladderEvent(q.id, "call", "started", "ElevenLabs agent is calling the owner (Hindi)", {
        conversation_id: conversationId,
        to: `…${phone.slice(-4)}`,
      });
      await update(q.id, { stage: "calling" });
      return q.id;
    } catch (e) {
      await ladderEvent(q.id, "call", "failed", "Call could not start", { error: String(e) });
    }
  } else {
    await ladderEvent(q.id, "call", "skipped", callsConfigured() ? "Phone call skipped: no owner number to call" : "Phone call skipped: ElevenLabs isn't connected on this deployment");
  }
  await goHuman(await load(q.id));
  return q.id;
}

// ------------------------------------------------------------------ call outcome

export async function applyCallOutcome(q: QuestionRow, outcome: CallOutcome) {
  if (q.stage !== "calling") return;
  await update(q.id, { call_result: outcome });
  if (outcome.status === "failed") {
    await ladderEvent(q.id, "call", "failed", "Call failed or wasn't answered: sending humans", { summary: outcome.summary });
    return goHuman(await load(q.id));
  }
  const said =
    outcome.available === true ? "still available" : outcome.available === false ? "already rented" : "unclear";
  await ladderEvent(q.id, "call", "done", `Owner says: ${said}`, {
    available: outcome.available,
    building_name: outcome.buildingName,
    notes: outcome.notes,
    summary: outcome.summary,
    transcript: outcome.transcript?.slice(0, 12),
  });
  if (outcome.available === false) {
    await update(q.id, { stage: "answered", answer: ANSWER.NO, answered_by: "call" });
    await ladderEvent(q.id, "call", "info", "Answered by the call: no humans needed");
    return;
  }
  if (!q.building_name && outcome.buildingName) await update(q.id, { building_name: outcome.buildingName });
  await ladderEvent(q.id, "call", "info", "Trust, but verify: sending two humans to check the building");
  return goHuman(await load(q.id));
}

// ------------------------------------------------------------------ humans

async function goHuman(q: QuestionRow) {
  const id = new BN(Date.now());
  const contentHash = sha256(
    canonicalJson({
      template: q.template,
      subject_url: q.subject_url,
      question_text: q.question_text,
      building_name: q.building_name,
      lat: q.lat,
      lon: q.lon,
    }),
  );
  try {
    const { question, sig } = await postQuestion({
      id,
      template: q.template,
      contentHash,
      factKey: Buffer.from(q.fact_key, "hex"),
      lat: q.lat!,
      lon: q.lon!,
      radiusM: q.radius_m,
    });
    const onq = await fetchQuestion(question);
    await update(q.id, {
      stage: "human",
      onchain_id: id.toString(),
      onchain_pubkey: question.toBase58(),
      onchain_status: "open",
      bounty: env.bountyMicro() / 1_000_000,
      commit_deadline: iso(onq.commitDeadline.toNumber()),
      reveal_deadline: iso(onq.revealDeadline.toNumber()),
    });
    await ladderEvent(
      q.id,
      "human",
      "started",
      `Posted on Solana: ${onq.maxVerifiers} × ${usdc(env.bountyMicro())} tUSDC escrowed. Waiting for verifiers within ${q.radius_m} m`,
      { question: question.toBase58(), commit_deadline: onq.commitDeadline.toNumber(), reveal_deadline: onq.revealDeadline.toNumber() },
      sig,
    );
  } catch (e) {
    await ladderEvent(q.id, "human", "failed", "Could not post the question on-chain", { error: String(e) });
    await update(q.id, { stage: "failed" });
  }
}

interface CommitmentRow {
  id: number;
  question_id: string;
  verifier: string;
  evidence: Evidence;
  evidence_hash: string;
  photo_sha256: string;
  photo_path: string;
  attestation: string;
}

async function runAttestation(
  q: QuestionRow,
  onq: Awaited<ReturnType<typeof fetchQuestion>>,
  c: Awaited<ReturnType<typeof fetchCommitments>>[number],
  row: CommitmentRow | undefined,
) {
  const qpk = new PublicKey(q.onchain_pubkey!);
  const checks: Record<string, unknown> = {};
  const fail = async (reason: string) => {
    const sig = await attest(qpk, c.verifier, false);
    await db()
      .from("commitments")
      .update({ attestation: "failed", attest_reason: reason, attest_detail: checks, attest_tx: sig })
      .eq("question_id", q.id)
      .eq("verifier", c.verifier.toBase58());
    await ladderEvent(q.id, "attest", "failed", `Evidence from ${short(c.verifier)} failed: ${reason}`, checks, sig);
  };

  if (!row) return fail("no evidence was uploaded");
  const onchainHash = Buffer.from(c.evidenceHash).toString("hex");
  checks.hash_matches_reveal = onchainHash === row.evidence_hash && evidenceHash(row.evidence).toString("hex") === row.evidence_hash;
  if (!checks.hash_matches_reveal) return fail("evidence doesn't match the revealed hash");

  const { data: blob, error } = await db().storage.from(EVIDENCE_BUCKET).download(row.photo_path);
  if (error || !blob) return fail("photo missing from storage");
  const photo = Buffer.from(await blob.arrayBuffer());
  checks.photo_hash_ok = sha256(photo).toString("hex") === row.evidence.photo_sha256;
  if (!checks.photo_hash_ok) return fail("photo doesn't match its hash");

  const demo = env.demoMode();
  const dist = haversineM(row.evidence.lat_e6 / 1e6, row.evidence.lon_e6 / 1e6, q.lat!, q.lon!);
  const margin = Math.min(Math.max(row.evidence.accuracy_m ?? 0, 0), 50);
  checks.distance_m = Math.round(dist);
  checks.gps_ok = dist <= q.radius_m + margin;
  if (demo) checks.gps_check = "skipped (demo mode)";
  else if (!checks.gps_ok) return fail(`photo taken ${Math.round(dist)} m away (limit ${q.radius_m} m)`);

  const created = onq.createdAt.toNumber();
  const commitEnd = onq.commitDeadline.toNumber();
  checks.time_ok = row.evidence.captured_at >= created - 120 && row.evidence.captured_at <= commitEnd + 120;
  if (!checks.time_ok) return fail("photo wasn't taken during this question's window");

  const answer = c.answer;
  if (visionConfigured() && q.building_name) {
    try {
      const v = await readNameplate(photo.toString("base64"), q.building_name);
      const seen = [v.building_name_seen ?? "", v.visible_text ?? ""].join(" ");
      const sim = nameSimilarity(seen, q.building_name);
      const matches = sim >= 0.5;
      Object.assign(checks, { vision: v, name_similarity: Number(sim.toFixed(2)), nameplate_matches: matches });
      if (!demo && v.is_photo_of_screen_or_print) return fail("looks like a photo of a screen or printout");
      if (!demo && !v.is_real_outdoor_photo) return fail("doesn't look like a photo taken at a building");
      if (answer === ANSWER.YES && !matches) return fail(`answered YES but the nameplate reads "${v.building_name_seen ?? "—"}"`);
      if (answer === ANSWER.NO && matches) return fail(`answered NO but the nameplate matches "${q.building_name}"`);
    } catch (e) {
      checks.vision_error = String(e);
    }
  } else {
    checks.vision = "skipped (VISION_PROVIDER not configured)";
  }

  const sig = await attest(qpk, c.verifier, true);
  await db()
    .from("commitments")
    .update({ attestation: "passed", attest_reason: "ok", attest_detail: checks, attest_tx: sig, answer, revealed: true })
    .eq("question_id", q.id)
    .eq("verifier", c.verifier.toBase58());
  const where = demo ? "demo mode, location not checked" : `${checks.distance_m} m away`;
  const plate = checks.nameplate_matches ? ", nameplate matches" : "";
  await ladderEvent(q.id, "attest", "done", `Evidence from ${short(c.verifier)} passed (${where}${plate})`, checks, sig);
}

async function advanceHuman(q: QuestionRow) {
  const qpk = new PublicKey(q.onchain_pubkey!);
  let onq = await fetchQuestion(qpk);
  const comms = (await fetchCommitments(qpk)).sort((a, b) => a.committedAt.toNumber() - b.committedAt.toNumber());

  // timeline: new commits / reveals since the last tick
  if (onq.commits > q.commits) {
    for (const c of comms.slice(q.commits)) {
      await ladderEvent(q.id, "commit", "info", `Verifier ${short(c.verifier)} committed a hidden answer`, { verifier: c.verifier.toBase58() });
    }
  }
  const revealed = comms.filter((c) => c.revealed);
  if (onq.reveals > q.reveals) {
    for (const c of revealed.slice(q.reveals)) {
      await ladderEvent(q.id, "reveal", "info", `Verifier ${short(c.verifier)} revealed: ${ANSWER_LABEL[c.answer]}`, {
        verifier: c.verifier.toBase58(),
        answer: c.answer,
      });
    }
  }

  // attest every revealed, still-pending commitment
  const status0 = statusName(onq.status);
  if (status0 === "revealing") {
    const { data: rows } = await db().from("commitments").select("*").eq("question_id", q.id);
    for (const c of revealed.filter((c) => attestationName(c.attestation) === "pending")) {
      const row = (rows as CommitmentRow[] | null)?.find((r) => r.verifier === c.verifier.toBase58());
      try {
        await runAttestation(q, onq, c, row);
      } catch (e) {
        await ladderEvent(q.id, "attest", "failed", `Attestation error for ${short(c.verifier)}`, { error: String(e) });
      }
    }
    onq = await fetchQuestion(qpk);
  }

  await update(q.id, {
    commits: onq.commits,
    reveals: onq.reveals,
    attested: onq.attested,
    onchain_status: statusName(onq.status),
  });

  // resolve when every reveal is attested, or once the deadlines (+ grace) have passed
  const status = statusName(onq.status);
  if (status === "open" || status === "revealing") {
    const now = await chainNow();
    const config = await chain().asAgent.account.config.fetch(pdas.config());
    const commitOver = onq.commits >= onq.maxVerifiers || now > onq.commitDeadline.toNumber();
    const insufficient = onq.commits < onq.quorum;
    const allDone = onq.reveals === onq.commits && onq.attested === onq.reveals;
    const graceOver = now > onq.revealDeadline.toNumber() + config.attestGraceSecs.toNumber();
    if (commitOver && (insufficient || allDone || graceOver)) {
      const sig = await resolve(qpk, comms.map((c) => c.verifier));
      onq = await fetchQuestion(qpk);
      const st = statusName(onq.status);
      await ladderEvent(
        q.id,
        "resolve",
        st === "resolved" ? "done" : "info",
        st === "resolved"
          ? `Resolved ${ANSWER_LABEL[onq.answer]}: agreeing verifiers paid ${usdc(onq.bountyPerVerifier.toNumber())} tUSDC each, leftover refunded`
          : insufficient
            ? "Not enough verifiers in time: bounty refunded"
            : "Verifiers didn't agree: unresolved, bounty refunded",
        { status: st, answer: onq.answer },
        sig,
      );
      await update(q.id, { onchain_status: st });
      if (st === "resolved") await writeFact(await load(q.id), onq);
      else await update(q.id, { stage: "unresolved" });
    }
  }
}

async function writeFact(q: QuestionRow, onq: Awaited<ReturnType<typeof fetchQuestion>>) {
  const qpk = new PublicKey(q.onchain_pubkey!);
  const sig = await recordFact(qpk);
  const factPk = pdas.fact(Buffer.from(q.fact_key, "hex"));
  const f = await fetchFact(factPk);
  if (!f) throw new Error("fact not found after record_fact");
  const { data: rows } = await db().from("commitments").select("*").eq("question_id", q.id);
  const winners = f.verifiers.map((v) => v.toBase58());
  const bundle = {
    question_text: q.question_text,
    subject_url: q.subject_url,
    building_name: q.building_name,
    answer: f.answer,
    location: { lat: q.lat, lon: q.lon, radius_m: q.radius_m },
    listing: q.extracted,
    call: q.call_result ? { available: q.call_result.available, summary: q.call_result.summary } : null,
    verifiers: ((rows ?? []) as (CommitmentRow & { attest_detail: unknown })[])
      .filter((r) => winners.includes(r.verifier))
      .map((r) => ({ wallet: r.verifier, evidence: r.evidence, evidence_hash: r.evidence_hash, photo_path: r.photo_path, checks: r.attest_detail })),
  };
  await db().from("facts").upsert({
    fact_key: q.fact_key,
    fact_pubkey: factPk.toBase58(),
    question_id: q.id,
    subject_url: q.subject_url,
    question_text: q.question_text,
    answer: f.answer,
    verified_at: iso(f.verifiedAt.toNumber()),
    expires_at: iso(f.expiresAt.toNumber()),
    read_price: f.readPrice.toNumber() / 1_000_000,
    reads: f.reads,
  });
  await db().from("fact_bundles").upsert({ fact_key: q.fact_key, bundle });
  await update(q.id, { stage: "resolved", answer: onq.answer, answered_by: "humans", fact_pubkey: factPk.toBase58() });
  await ladderEvent(
    q.id,
    "fact",
    "done",
    `Fact recorded on-chain until ${new Date(f.expiresAt.toNumber() * 1000).toUTCString()}: the next agent pays ${usdc(f.readPrice.toNumber())} tUSDC instead of a new bounty`,
    { fact: factPk.toBase58() },
    sig,
  );
}

// ------------------------------------------------------------------ facts

/** The reader agent buys a Fact's evidence bundle on-chain; returns the bundle with signed photo URLs + hash checks. */
export async function buyFact(factKeyHex: string, questionId?: string) {
  const { sig, f } = await readFact(Buffer.from(factKeyHex, "hex"));
  await db().from("fact_reads").insert({ fact_key: factKeyHex, reader: chain().reader.publicKey.toBase58(), tx_sig: sig });
  await db().rpc("increment_fact_reads", { p_key: factKeyHex });
  const { data } = await db().from("fact_bundles").select("bundle").eq("fact_key", factKeyHex).single();
  const bundle = (data?.bundle ?? {}) as { verifiers?: { evidence: Evidence; evidence_hash: string; photo_path: string }[] };
  const onchainHashes = [Buffer.from(f.evidenceHashA).toString("hex"), Buffer.from(f.evidenceHashB).toString("hex")];
  const verifiers = await Promise.all(
    (bundle.verifiers ?? []).map(async (v) => {
      const { data: signed } = await db().storage.from(EVIDENCE_BUCKET).createSignedUrl(v.photo_path, 600);
      return {
        ...v,
        photo_url: signed?.signedUrl ?? null,
        hash_verified: onchainHashes.includes(evidenceHash(v.evidence).toString("hex")),
      };
    }),
  );
  const price = f.readPrice.toNumber();
  if (questionId) {
    await ladderEvent(
      questionId,
      "fact_read",
      "done",
      `Bought the Fact for ${usdc(price)} tUSDC: ${usdc((price * 0.8) / 2)} to each verifier as royalty. Answer: ${ANSWER_LABEL[f.answer]}`,
      { hash_verified: verifiers.every((v) => v.hash_verified) },
      sig,
    );
  }
  return { sig, answer: f.answer, bundle: { ...bundle, verifiers }, expires_at: f.expiresAt.toNumber() };
}

// ------------------------------------------------------------------ tick

export async function tick(id: string) {
  const { data: locked } = await db().rpc("try_lock_question", { p_id: id, p_secs: 45 });
  if (!locked) return { busy: true };
  try {
    const q = await load(id);
    if (q.stage === "calling") {
      const { data: priv } = await db().from("question_private").select("call_id").eq("question_id", id).maybeSingle();
      if (priv?.call_id) {
        const outcome = await getConversation(priv.call_id);
        if (outcome.status !== "pending") await applyCallOutcome(q, outcome);
      }
    } else if (q.stage === "human") {
      await advanceHuman(q);
    }
    return { busy: false };
  } finally {
    await db().rpc("unlock_question", { p_id: id });
  }
}

export async function questionWithEvents(id: string) {
  const [{ data: q }, { data: events }] = await Promise.all([
    db().from("questions").select("*").eq("id", id).single(),
    db().from("ladder_events").select("*").eq("question_id", id).order("id", { ascending: true }),
  ]);
  return { question: q as QuestionRow | null, events: events ?? [] };
}
