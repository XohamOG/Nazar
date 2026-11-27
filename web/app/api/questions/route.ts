import { db } from "@/lib/supabase";
import { fail, json } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { data, error } = await db()
      .from("questions")
      .select("id, created_at, stage, question_text, building_name, subject_url, answer, answered_by, onchain_pubkey, commits, reveals")
      .order("created_at", { ascending: false })
      .limit(20);
    if (error) throw error;
    return json({ questions: data });
  } catch (e) {
    return fail(e, 500);
  }
}
