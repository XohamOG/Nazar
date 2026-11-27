import { PublicKey } from "@solana/web3.js";
import { db } from "@/lib/supabase";
import { fail, json } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The app reports a verifier's registration + last location (used for display only; the program is the source of truth). */
export async function POST(req: Request) {
  try {
    const b = await req.json();
    const wallet = new PublicKey(String(b.wallet)).toBase58();
    const { error } = await db().from("verifiers").upsert({
      wallet,
      device_mint: b.deviceMint ?? null,
      registered_tx: b.tx ?? null,
      last_lat: b.lat ?? null,
      last_lon: b.lon ?? null,
      updated_at: new Date().toISOString(),
    });
    if (error) throw error;
    return json({ ok: true });
  } catch (e) {
    return fail(e, 500);
  }
}
