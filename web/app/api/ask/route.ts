import { ask } from "@/lib/ladder";
import { fail, json } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Start the ladder for a listing URL. Body: { url, question?, lat?, lon?, phone? } */
export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (!body?.url) return fail("url is required");
    const toNum = (v: unknown) => (v === undefined || v === null || v === "" ? undefined : Number(v));
    const id = await ask({
      url: String(body.url),
      question: body.question ? String(body.question) : undefined,
      lat: toNum(body.lat),
      lon: toNum(body.lon),
      phone: body.phone ? String(body.phone) : undefined,
    });
    return json({ id });
  } catch (e) {
    return fail(e, 500);
  }
}
