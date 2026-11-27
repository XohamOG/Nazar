import { questionWithEvents, tick } from "@/lib/ladder";
import { fail, json } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Advance a question (idempotent; safe to call from several clients). Body: { id } */
export async function POST(req: Request) {
  try {
    const { id } = await req.json();
    if (!id) return fail("id is required");
    const r = await tick(String(id));
    return json({ ...r, ...(await questionWithEvents(String(id))) });
  } catch (e) {
    return fail(e, 500);
  }
}
