import { db } from "@/lib/supabase";
import { fail, json } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { data, error } = await db().from("facts").select("*").order("verified_at", { ascending: false }).limit(50);
    if (error) throw error;
    return json({ facts: data });
  } catch (e) {
    return fail(e, 500);
  }
}
