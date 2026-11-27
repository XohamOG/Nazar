import { questionWithEvents } from "@/lib/ladder";
import { fail, json } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const r = await questionWithEvents(id);
    if (!r.question) return fail("not found", 404);
    return json(r);
  } catch (e) {
    return fail(e, 500);
  }
}
