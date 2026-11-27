import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { env } from "./env";

let admin: SupabaseClient | null = null;

/** Service-role client: server only. */
export function db(): SupabaseClient {
  if (!admin) {
    admin = createClient(env.supabaseUrl(), env.supabaseServiceKey(), {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return admin;
}

export type Step = "web" | "call" | "human" | "commit" | "reveal" | "attest" | "resolve" | "fact" | "fact_read";
export type StepStatus = "started" | "done" | "skipped" | "failed" | "info";

/** Append a timeline event (drives the console over Supabase Realtime). */
export async function ladderEvent(
  questionId: string,
  step: Step,
  status: StepStatus,
  title: string,
  detail?: Record<string, unknown>,
  txSig?: string,
) {
  const { error } = await db()
    .from("ladder_events")
    .insert({ question_id: questionId, step, status, title, detail: detail ?? null, tx_sig: txSig ?? null });
  if (error) console.error("ladder_event insert failed", error);
}

export const EVIDENCE_BUCKET = "evidence";
