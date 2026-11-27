/**
 * Rung 2: an ElevenLabs Agent phones the owner (Twilio number imported into ElevenLabs).
 * Results come back through the post-call webhook, and we also poll the conversation so
 * the ladder keeps moving when the webhook can't reach a local dev server.
 * Agent setup (prompt, data-collection fields): docs/ELEVENLABS_AGENT.md
 */
import { createHmac, timingSafeEqual } from "crypto";
import { env } from "./env";

const API = "https://api.elevenlabs.io";

export const callsConfigured = () =>
  Boolean(env.elevenlabsKey() && env.elevenlabsAgentId() && env.elevenlabsPhoneNumberId());

export interface CallVars {
  building_name: string;
  locality: string;
  listing_title: string;
  rent: string;
}

export async function startCall(toNumber: string, vars: CallVars): Promise<{ conversationId: string; callSid?: string }> {
  const res = await fetch(`${API}/v1/convai/twilio/outbound-call`, {
    method: "POST",
    headers: { "xi-api-key": env.elevenlabsKey()!, "Content-Type": "application/json" },
    body: JSON.stringify({
      agent_id: env.elevenlabsAgentId(),
      agent_phone_number_id: env.elevenlabsPhoneNumberId(),
      to_number: toNumber,
      conversation_initiation_client_data: { dynamic_variables: vars },
    }),
  });
  const body = (await res.json().catch(() => ({}))) as {
    success?: boolean;
    message?: string;
    conversation_id?: string;
    callSid?: string;
    detail?: unknown;
  };
  if (!res.ok || !body.conversation_id) {
    throw new Error(`ElevenLabs outbound call failed (${res.status}): ${body.message ?? JSON.stringify(body.detail ?? body)}`);
  }
  return { conversationId: body.conversation_id, callSid: body.callSid };
}

export interface CallOutcome {
  status: "pending" | "done" | "failed";
  available?: boolean | null;
  buildingName?: string | null;
  notes?: string | null;
  summary?: string | null;
  transcript?: { role: string; message: string }[];
}

type DataCollection = Record<string, { value?: unknown } | undefined>;

export function parseConversation(data: {
  status?: string;
  analysis?: { data_collection_results?: DataCollection; transcript_summary?: string };
  transcript?: { role: string; message: string | null }[];
}): CallOutcome {
  const st = data.status ?? "";
  const status: CallOutcome["status"] = st === "done" ? "done" : st === "failed" ? "failed" : "pending";
  const dc = data.analysis?.data_collection_results ?? {};
  const val = (k: string) => (dc[k]?.value ?? null) as unknown;
  const availableRaw = val("available");
  const available =
    typeof availableRaw === "boolean"
      ? availableRaw
      : typeof availableRaw === "string"
        ? /^(true|yes|haan|ha)$/i.test(availableRaw.trim())
          ? true
          : /^(false|no|nahi|nahin)$/i.test(availableRaw.trim())
            ? false
            : null
        : null;
  return {
    status,
    available,
    buildingName: (val("building_name") as string | null) ?? null,
    notes: (val("notes") as string | null) ?? null,
    summary: data.analysis?.transcript_summary ?? null,
    transcript: (data.transcript ?? []).filter((t) => t.message).map((t) => ({ role: t.role, message: t.message as string })),
  };
}

export async function getConversation(conversationId: string): Promise<CallOutcome> {
  const res = await fetch(`${API}/v1/convai/conversations/${conversationId}`, {
    headers: { "xi-api-key": env.elevenlabsKey()! },
  });
  if (!res.ok) return { status: "pending" };
  return parseConversation(await res.json());
}

/** Verifies `ElevenLabs-Signature: t=<unix>,v0=<hex hmac_sha256(secret, "<t>.<body>")>`. */
export function verifyWebhook(rawBody: string, header: string | null, toleranceSecs = 30 * 60): boolean {
  const secret = env.elevenlabsWebhookSecret();
  if (!secret) return true; // not configured (local dev): accept, but we also poll so nothing depends on it
  if (!header) return false;
  const parts = Object.fromEntries(header.split(",").map((p) => p.trim().split("=") as [string, string]));
  const t = Number(parts.t);
  if (!t || Math.abs(Date.now() / 1000 - t) > toleranceSecs || !parts.v0) return false;
  const expected = createHmac("sha256", secret).update(`${t}.${rawBody}`).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(parts.v0);
  return a.length === b.length && timingSafeEqual(a, b);
}
