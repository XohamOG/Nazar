/**
 * Nazar as an MCP server (Streamable HTTP, JSON responses): any MCP-capable agent can
 * ask physical-world questions, poll them, and buy verified Facts.
 *
 *   { "mcpServers": { "nazar": { "url": "https://<your-app>/api/mcp" } } }
 */
import { ask, buyFact, questionWithEvents, tick } from "@/lib/ladder";
import { db } from "@/lib/supabase";
import { ANSWER_LABEL } from "@/lib/shared";
import { explorerTx } from "@/lib/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const PROTOCOL_VERSIONS = ["2025-06-18", "2025-03-26", "2024-11-05"];

const TOOLS = [
  {
    name: "nazar_ask",
    description:
      "Ask a yes/no question about a real place (e.g. a rental listing: is the flat still available and is the building real?). " +
      "Nazar tries an existing on-chain Fact, then the web (Firecrawl), then a phone call (ElevenLabs), then pays two nearby " +
      "human verifiers in USDC on Solana. Returns a question id; poll it with nazar_status.",
    inputSchema: {
      type: "object",
      properties: {
        url: { type: "string", description: "Listing or place URL" },
        question: { type: "string", description: "Optional question text" },
        lat: { type: "number", description: "Latitude, if the page has no map pin" },
        lon: { type: "number", description: "Longitude, if the page has no map pin" },
      },
      required: ["url"],
    },
  },
  {
    name: "nazar_status",
    description: "Advance and read a Nazar question: stage, answer (YES/NO/CAN'T TELL), who answered it, and the timeline with Solana transaction links.",
    inputSchema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
  },
  {
    name: "nazar_list_facts",
    description: "List verified, unexpired Facts (answers stored on Solana) that can be bought instead of paying for a new verification.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "nazar_buy_fact",
    description: "Pay a Fact's read price on Solana (80% goes to the verifiers) and get its evidence bundle with on-chain hash checks.",
    inputSchema: { type: "object", properties: { fact_key: { type: "string", description: "64-char hex fact key" } }, required: ["fact_key"] },
  },
];

type Rpc = { jsonrpc: "2.0"; id?: string | number | null; method: string; params?: Record<string, unknown> };

const text = (obj: unknown, isError = false) => ({
  content: [{ type: "text", text: typeof obj === "string" ? obj : JSON.stringify(obj, null, 2) }],
  isError,
});

async function callTool(name: string, args: Record<string, unknown>) {
  switch (name) {
    case "nazar_ask": {
      const id = await ask({
        url: String(args.url),
        question: args.question ? String(args.question) : undefined,
        lat: args.lat != null ? Number(args.lat) : undefined,
        lon: args.lon != null ? Number(args.lon) : undefined,
      });
      const { question } = await questionWithEvents(id);
      return text({ id, stage: question?.stage, answer: question?.answer != null ? ANSWER_LABEL[question.answer] : null, next: "call nazar_status with this id every ~10 s" });
    }
    case "nazar_status": {
      const id = String(args.id);
      await tick(id);
      const { question, events } = await questionWithEvents(id);
      if (!question) return text(`question ${id} not found`, true);
      return text({
        stage: question.stage,
        answer: question.answer != null ? ANSWER_LABEL[question.answer] : null,
        answered_by: question.answered_by,
        building: question.building_name,
        onchain_question: question.onchain_pubkey,
        verifiers: { commits: question.commits, reveals: question.reveals, attested: question.attested },
        timeline: (events as { title: string; tx_sig: string | null }[]).map((e) => (e.tx_sig ? `${e.title} (${explorerTx(e.tx_sig)})` : e.title)),
      });
    }
    case "nazar_list_facts": {
      const { data } = await db()
        .from("facts")
        .select("fact_key, subject_url, question_text, answer, verified_at, expires_at, read_price")
        .gt("expires_at", new Date().toISOString())
        .order("verified_at", { ascending: false })
        .limit(20);
      return text((data ?? []).map((f) => ({ ...f, answer: ANSWER_LABEL[f.answer as number] })));
    }
    case "nazar_buy_fact": {
      const key = String(args.fact_key);
      if (!/^[0-9a-f]{64}$/.test(key)) return text("fact_key must be 64 hex characters", true);
      const r = await buyFact(key);
      return text({ answer: ANSWER_LABEL[r.answer], tx: explorerTx(r.sig), expires_at: new Date(r.expires_at * 1000).toISOString(), bundle: r.bundle });
    }
    default:
      return text(`unknown tool ${name}`, true);
  }
}

async function handle(msg: Rpc) {
  const reply = (result: unknown) => ({ jsonrpc: "2.0", id: msg.id ?? null, result });
  const error = (code: number, message: string) => ({ jsonrpc: "2.0", id: msg.id ?? null, error: { code, message } });
  switch (msg.method) {
    case "initialize": {
      const asked = String(msg.params?.protocolVersion ?? "");
      return reply({
        protocolVersion: PROTOCOL_VERSIONS.includes(asked) ? asked : PROTOCOL_VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "nazar", version: "1.0.0" },
        instructions: "Use nazar_ask for questions about real places, then poll nazar_status. Prefer nazar_list_facts/nazar_buy_fact when a Fact exists.",
      });
    }
    case "ping":
      return reply({});
    case "tools/list":
      return reply({ tools: TOOLS });
    case "tools/call":
      try {
        return reply(await callTool(String(msg.params?.name), (msg.params?.arguments as Record<string, unknown>) ?? {}));
      } catch (e) {
        return reply(text(e instanceof Error ? e.message : String(e), true));
      }
    default:
      return error(-32601, `method not found: ${msg.method}`);
  }
}

export async function POST(req: Request) {
  let body: Rpc | Rpc[];
  try {
    body = await req.json();
  } catch {
    return Response.json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "parse error" } }, { status: 400 });
  }
  const batch = Array.isArray(body) ? body : [body];
  const requests = batch.filter((m) => m.id !== undefined && m.id !== null);
  if (requests.length === 0) return new Response(null, { status: 202 }); // notifications only
  const results = await Promise.all(requests.map(handle));
  return Response.json(Array.isArray(body) ? results : results[0]);
}

export async function GET() {
  return new Response("Nazar MCP endpoint: POST JSON-RPC (Streamable HTTP). No SSE stream is offered.", { status: 405 });
}
