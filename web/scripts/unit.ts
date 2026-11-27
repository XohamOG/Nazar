/** Unit checks for server helpers that don't need the network: npx tsx scripts/unit.ts */
import { createHmac } from "crypto";
import nacl from "tweetnacl";

const ok = (c: unknown, m: string) => {
  if (!c) throw new Error(`FAIL: ${m}`);
  console.log(`  ✓ ${m}`);
};

async function main() {
  process.env.ELEVENLABS_WEBHOOK_SECRET = "whsec_test";
  const el = await import("../lib/elevenlabs");
  const shared = await import("../lib/shared");

  // webhook HMAC: t=<ts>,v0=hex(hmac(secret, "<ts>.<body>"))
  const body = JSON.stringify({ type: "post_call_transcription", data: { conversation_id: "c1" } });
  const t = Math.floor(Date.now() / 1000);
  const v0 = createHmac("sha256", "whsec_test").update(`${t}.${body}`).digest("hex");
  ok(el.verifyWebhook(body, `t=${t},v0=${v0}`), "webhook signature accepted");
  ok(!el.verifyWebhook(body + " ", `t=${t},v0=${v0}`), "tampered body rejected");
  ok(!el.verifyWebhook(body, `t=${t - 4000},v0=${createHmac("sha256", "whsec_test").update(`${t - 4000}.${body}`).digest("hex")}`), "stale timestamp rejected");
  ok(!el.verifyWebhook(body, null), "missing header rejected");

  // call parsing (data collection values can be bool or Hindi/English strings)
  const parsed = el.parseConversation({
    status: "done",
    analysis: {
      data_collection_results: { available: { value: "haan" }, building_name: { value: "Shanti Niwas" }, notes: { value: "3rd floor" } },
      transcript_summary: "Owner confirmed the flat is available.",
    },
    transcript: [
      { role: "agent", message: "Namaste" },
      { role: "user", message: null },
    ],
  });
  ok(parsed.status === "done" && parsed.available === true && parsed.buildingName === "Shanti Niwas", "parses 'haan' as available");
  ok(el.parseConversation({ status: "done", analysis: { data_collection_results: { available: { value: false } } } }).available === false, "parses boolean false");
  ok(el.parseConversation({ status: "in-progress" }).status === "pending", "in-progress → pending");
  ok(parsed.transcript?.length === 1, "drops empty transcript turns");

  // nameplate similarity
  ok(shared.nameSimilarity("SHANTI NIWAS CO-OP HSG SOCIETY LTD", "Shanti Niwas CHS") >= 0.99, "nameplate with society suffixes matches");
  ok(shared.nameSimilarity("Sai Krupa Apartments", "Shanti Niwas CHS") < 0.5, "different building rejected");
  ok(shared.nameSimilarity("", "Shanti Niwas") === 0, "empty text → 0");

  // upload signature: MWA may return message ‖ signature; server keeps the last 64 bytes
  const kp = nacl.sign.keyPair();
  const msg = Buffer.from(shared.evidenceUploadMessage("Q111", "ab".repeat(32)));
  const sig = nacl.sign.detached(msg, kp.secretKey);
  const wrapped = Buffer.concat([msg, Buffer.from(sig)]);
  const last64 = wrapped.subarray(wrapped.length - 64);
  ok(nacl.sign.detached.verify(msg, last64, kp.publicKey), "message‖signature payload verifies after slicing");

  // distance
  ok(Math.abs(shared.haversineM(19.0622, 72.9005, 19.0631, 72.9005) - 100) < 2, "haversine ≈ 100 m per 0.0009°");
  console.log("\nunit: all passed");
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
