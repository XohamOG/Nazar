import nacl from "tweetnacl";
import { PublicKey } from "@solana/web3.js";
import { db, EVIDENCE_BUCKET } from "@/lib/supabase";
import { canonicalJson, Evidence, evidenceHash, evidenceUploadMessage, sha256 } from "@/lib/shared";
import { fail, json } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * A verifier uploads their photo + evidence BEFORE committing on-chain. The upload is
 * authenticated by a wallet signature over `nazar-evidence:<question>:<evidence_hash>`.
 * Photos go to a private bucket; nobody but the attestor reads them before resolution.
 * Body: { questionId, verifier, evidence, evidenceHash, photoBase64, signature (base64) }
 */
export async function POST(req: Request) {
  try {
    const b = await req.json();
    const evidence = b.evidence as Evidence;
    const verifier = new PublicKey(String(b.verifier));
    const { data: q } = await db()
      .from("questions")
      .select("id, stage, onchain_pubkey, commit_deadline")
      .eq("id", String(b.questionId))
      .single();
    if (!q?.onchain_pubkey || q.stage !== "human") return fail("question is not taking verifiers");
    if (new Date(q.commit_deadline).getTime() < Date.now() - 60_000) return fail("commit window has closed");

    const ehash = evidenceHash(evidence).toString("hex");
    if (ehash !== String(b.evidenceHash)) return fail(`evidence hash mismatch (server computed ${ehash})`);
    const photo = Buffer.from(String(b.photoBase64), "base64");
    if (photo.length < 1000 || photo.length > 4_000_000) return fail("photo size out of range");
    if (sha256(photo).toString("hex") !== evidence.photo_sha256) return fail("photo hash mismatch");

    let sig = Buffer.from(String(b.signature), "base64");
    if (sig.length > 64) sig = sig.subarray(sig.length - 64); // some wallets return message ‖ signature
    const message = Buffer.from(evidenceUploadMessage(q.onchain_pubkey, ehash));
    if (!nacl.sign.detached.verify(message, sig, verifier.toBytes())) return fail("bad wallet signature", 401);

    const path = `${q.id}/${verifier.toBase58()}-${evidence.photo_sha256.slice(0, 12)}.jpg`;
    const up = await db().storage.from(EVIDENCE_BUCKET).upload(path, photo, { contentType: "image/jpeg", upsert: true });
    if (up.error) throw up.error;
    const { error } = await db().from("commitments").upsert(
      {
        question_id: q.id,
        verifier: verifier.toBase58(),
        evidence: JSON.parse(canonicalJson(evidence)),
        evidence_hash: ehash,
        photo_sha256: evidence.photo_sha256,
        photo_path: path,
      },
      { onConflict: "question_id,verifier" },
    );
    if (error) return fail(error.message.includes("photo") ? "this photo was already used" : error.message);
    return json({ ok: true, path });
  } catch (e) {
    return fail(e, 500);
  }
}
