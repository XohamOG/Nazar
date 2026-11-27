import { db } from "@/lib/supabase";
import { parseConversation, verifyWebhook } from "@/lib/elevenlabs";
import { applyCallOutcome, QuestionRow } from "@/lib/ladder";
import { fail, json } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** ElevenLabs post-call webhook (type "post_call_transcription"), HMAC-verified. */
export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifyWebhook(raw, req.headers.get("elevenlabs-signature"))) return fail("invalid signature", 401);
  try {
    const event = JSON.parse(raw);
    if (event.type !== "post_call_transcription") return json({ ignored: event.type });
    const conversationId = event.data?.conversation_id;
    const { data: priv } = await db().from("question_private").select("question_id").eq("call_id", conversationId).maybeSingle();
    if (!priv) return json({ ignored: "unknown conversation" });
    const { data: locked } = await db().rpc("try_lock_question", { p_id: priv.question_id, p_secs: 45 });
    if (!locked) return json({ busy: true }); // a tick is already handling it via polling
    try {
      const { data: q } = await db().from("questions").select("*").eq("id", priv.question_id).single();
      await applyCallOutcome(q as QuestionRow, { ...parseConversation(event.data), status: "done" });
    } finally {
      await db().rpc("unlock_question", { p_id: priv.question_id });
    }
    return json({ ok: true });
  } catch (e) {
    return fail(e, 500);
  }
}
