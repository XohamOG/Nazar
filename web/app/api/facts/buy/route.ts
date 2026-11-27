import { buyFact } from "@/lib/ladder";
import { fail, json } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** A second agent (the server's reader wallet) buys a Fact's evidence bundle on-chain. Body: { factKey } */
export async function POST(req: Request) {
  try {
    const { factKey } = await req.json();
    if (!/^[0-9a-f]{64}$/.test(String(factKey))) return fail("factKey must be 32-byte hex");
    return json(await buyFact(String(factKey)));
  } catch (e) {
    return fail(e, 500);
  }
}
