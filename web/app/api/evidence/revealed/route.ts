import { questionWithEvents, tick } from "@/lib/ladder";
import { fail, json } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** The app calls this after a commit or reveal lands so the timeline and attestor react immediately. Body: { questionId } */
export async function POST(req: Request) {
  try {
    const { questionId } = await req.json();
    await tick(String(questionId));
    const { question } = await questionWithEvents(String(questionId));
    return json({ ok: true, stage: question?.stage, onchain_status: question?.onchain_status });
  } catch (e) {
    return fail(e, 500);
  }
}
