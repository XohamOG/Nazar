import { chain } from "@/lib/chain";
import { env } from "@/lib/env";
import { fail, json } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Public config for the Android app, so the APK doesn't need a rebuild when the program ID changes. */
export async function GET() {
  try {
    const c = chain();
    return json({
      cluster: env.cluster(),
      rpcUrl: env.rpcUrl(),
      programId: c.programId.toBase58(),
      usdcMint: c.usdcMint.toBase58(),
      deviceTokenGroup: env.deviceGroup() ?? null,
      demoMode: env.demoMode(),
    });
  } catch (e) {
    return fail(e, 500);
  }
}
