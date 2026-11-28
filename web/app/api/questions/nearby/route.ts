import { db } from "@/lib/supabase";
import { fail, json } from "@/lib/http";
import { env } from "@/lib/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Open verification jobs near the verifier. GET ?lat=&lon=&km= */
export async function GET(req: Request) {
  try {
    const u = new URL(req.url);
    const lat = Number(u.searchParams.get("lat"));
    const lon = Number(u.searchParams.get("lon"));
    // Demo mode: every open job is "nearby" (the location check is off; see DEMO_MODE in .env.example)
    const km = env.demoMode() ? 20000 : Number(u.searchParams.get("km") ?? 10);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return fail("lat and lon are required");
    const { data, error } = await db().rpc("nearby_questions", { p_lat: lat, p_lon: lon, p_km: km });
    if (error) throw error;
    const now = Date.now();
    const jobs = (data ?? []).map((q: Record<string, unknown>) => {
      const commitEnd = new Date(q.commit_deadline as string).getTime();
      const revealEnd = new Date(q.reveal_deadline as string).getTime();
      const status = q.onchain_status as string;
      const phase =
        status === "open" && now <= commitEnd && (q.commits as number) < 3
          ? "commit"
          : (status === "open" || status === "revealing") && now <= revealEnd
            ? "reveal"
            : "closed";
      return { ...q, phase };
    });
    return json({ jobs });
  } catch (e) {
    return fail(e, 500);
  }
}
