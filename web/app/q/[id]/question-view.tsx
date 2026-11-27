"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { realtimeClient } from "@/lib/realtime";

interface Ev {
  id: number;
  created_at: string;
  step: string;
  status: string;
  title: string;
  detail: Record<string, unknown> | null;
  tx_sig: string | null;
}
interface Q {
  id: string;
  stage: string;
  question_text: string;
  subject_url: string;
  building_name: string | null;
  answer: number | null;
  answered_by: string | null;
  lat: number | null;
  lon: number | null;
  radius_m: number;
  bounty: number | null;
  onchain_pubkey: string | null;
  onchain_status: string | null;
  commit_deadline: string | null;
  reveal_deadline: string | null;
  commits: number;
  reveals: number;
  attested: number;
  fact_pubkey: string | null;
}

const LIVE = new Set(["web", "calling", "human"]);
const LABEL: Record<number, string> = { 0: "NO", 1: "YES", 2: "CAN'T TELL" };
const STEP: Record<string, string> = {
  web: "Rung 1 · Firecrawl",
  call: "Rung 2 · ElevenLabs call",
  human: "Rung 3 · Solana",
  commit: "Commit",
  reveal: "Reveal",
  attest: "Attestor",
  resolve: "Resolve",
  fact: "Fact",
  fact_read: "Fact read",
};
const MONEY = new Set(["resolve", "fact_read"]);

function countdown(iso: string | null) {
  if (!iso) return "—";
  const s = Math.round((new Date(iso).getTime() - Date.now()) / 1000);
  if (s <= 0) return "closed";
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export default function QuestionView({ id, cluster }: { id: string; cluster: string }) {
  const [q, setQ] = useState<Q | null>(null);
  const [events, setEvents] = useState<Ev[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [, setNow] = useState(0);
  const ticking = useRef(false);
  const ex = (kind: "tx" | "address", v: string) => `https://explorer.solana.com/${kind}/${v}?cluster=${cluster}`;

  const apply = (body: { question?: Q; events?: Ev[] }) => {
    if (body.question) setQ(body.question);
    if (body.events) setEvents(body.events);
  };

  const load = useCallback(async () => {
    const res = await fetch(`/api/questions/${id}`, { cache: "no-store" });
    const body = await res.json();
    if (!res.ok) return setErr(body.error ?? "not found");
    apply(body);
  }, [id]);

  const tick = useCallback(async () => {
    if (ticking.current) return;
    ticking.current = true;
    try {
      const res = await fetch("/api/tick", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const body = await res.json();
      if (res.ok) apply(body);
    } finally {
      ticking.current = false;
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  // advance the ladder while it's live
  useEffect(() => {
    if (!q || !LIVE.has(q.stage)) return;
    const t = setInterval(tick, 5000);
    return () => clearInterval(t);
  }, [q, tick]);

  // countdown re-render
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // Supabase Realtime: new timeline events appear instantly
  useEffect(() => {
    const sb = realtimeClient();
    if (!sb) return;
    const ch = sb
      .channel(`q-${id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "ladder_events", filter: `question_id=eq.${id}` }, (p) =>
        setEvents((prev) => (prev.some((e) => e.id === (p.new as Ev).id) ? prev : [...prev, p.new as Ev])),
      )
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "questions", filter: `id=eq.${id}` }, (p) =>
        setQ((prev) => ({ ...(prev as Q), ...(p.new as Q) })),
      )
      .subscribe();
    return () => {
      sb.removeChannel(ch);
    };
  }, [id]);

  if (err) return <div className="card err">{err}</div>;
  if (!q) return <div className="card">Loading…</div>;

  const live = LIVE.has(q.stage);
  const mapSrc =
    q.lat != null && q.lon != null
      ? `https://www.openstreetmap.org/export/embed.html?bbox=${q.lon - 0.004},${q.lat - 0.0028},${q.lon + 0.004},${q.lat + 0.0028}&layer=mapnik&marker=${q.lat},${q.lon}`
      : null;

  return (
    <main>
      <div className="qhead">
        <div>
          <h1>{q.building_name ?? "Listing"}</h1>
          <div className="sub">
            {q.question_text} ·{" "}
            <a href={q.subject_url} target="_blank" rel="noreferrer">
              {q.subject_url}
            </a>
          </div>
        </div>
        {live ? <span className="pill live">{q.stage}</span> : <span className="pill">{q.stage}</span>}
      </div>

      <div className="grid2">
        <div className="card">
          <h3>Ladder</h3>
          <ol className="timeline">
            {events.map((e) => (
              <li key={e.id} className={`ev ${e.status} ${MONEY.has(e.step) && e.status === "done" ? "money" : ""}`}>
                <span className="dot" />
                <div className="meta">
                  {STEP[e.step] ?? e.step} · {new Date(e.created_at).toLocaleTimeString("en-IN")}
                </div>
                <div className="title">{e.title}</div>
                {e.tx_sig && (
                  <a className="tx" href={ex("tx", e.tx_sig)} target="_blank" rel="noreferrer">
                    {e.tx_sig.slice(0, 20)}… ↗
                  </a>
                )}
                {e.step === "call" && Array.isArray(e.detail?.transcript) && (
                  <div className="transcript">
                    {(e.detail!.transcript as { role: string; message: string }[]).map((t, i) => (
                      <p key={i} className={t.role === "agent" ? "agent" : ""}>
                        <b>{t.role === "agent" ? "Nazar" : "Owner"}:</b> {t.message}
                      </p>
                    ))}
                  </div>
                )}
                {e.detail && Object.keys(e.detail).length > 0 && (
                  <details>
                    <summary>details</summary>
                    <pre>{JSON.stringify(e.detail, null, 2)}</pre>
                  </details>
                )}
              </li>
            ))}
            {live && (
              <li className="ev">
                <span className="dot" />
                <div className="meta">waiting</div>
                <div className="title" style={{ color: "var(--muted)" }}>
                  {q.stage === "calling" ? "On the phone with the owner…" : q.stage === "human" ? "Waiting for verifiers…" : "Working…"}
                </div>
              </li>
            )}
          </ol>
        </div>

        <div style={{ display: "grid", gap: 18, alignContent: "start" }}>
          <div className="card answer">
            <div className="by">Answer</div>
            <div className={`big ${q.answer === 1 ? "ok" : q.answer === 0 ? "bad" : ""}`}>
              {q.answer != null ? LABEL[q.answer] : live ? "…" : "—"}
            </div>
            <div className="by">{q.answered_by ? `answered by ${q.answered_by}` : live ? "climbing the ladder" : q.stage}</div>
          </div>

          {q.onchain_pubkey && (
            <div className="card">
              <h3>On Solana</h3>
              <div className="stats">
                <div className="stat">
                  <b>{q.commits}</b>
                  <span>commits</span>
                </div>
                <div className="stat">
                  <b>{q.reveals}</b>
                  <span>reveals</span>
                </div>
                <div className="stat">
                  <b>{q.attested}</b>
                  <span>attested</span>
                </div>
              </div>
              <dl className="kv">
                <dt>question</dt>
                <dd>
                  <a href={ex("address", q.onchain_pubkey)} target="_blank" rel="noreferrer" className="mono">
                    {q.onchain_pubkey}
                  </a>
                </dd>
                <dt>status</dt>
                <dd>{q.onchain_status}</dd>
                <dt>bounty</dt>
                <dd>{q.bounty} tUSDC / verifier</dd>
                <dt>commit closes</dt>
                <dd>{live ? countdown(q.commit_deadline) : "closed"}</dd>
                <dt>reveal closes</dt>
                <dd>{live ? countdown(q.reveal_deadline) : "closed"}</dd>
                {q.fact_pubkey && (
                  <>
                    <dt>fact</dt>
                    <dd>
                      <a href={ex("address", q.fact_pubkey)} target="_blank" rel="noreferrer" className="mono">
                        {q.fact_pubkey}
                      </a>
                    </dd>
                  </>
                )}
              </dl>
              {mapSrc && <iframe className="map" src={mapSrc} title="verification radius" loading="lazy" />}
              <div className="sub" style={{ fontSize: 12, marginTop: 6, color: "var(--muted)" }}>
                Verifiers must take the photo within {q.radius_m} m of the pin.
              </div>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
