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
const LABEL: Record<number, string> = { 0: "No", 1: "Yes", 2: "Can't tell" };
const BY: Record<string, string> = { web: "Answered from the listing", call: "Answered by the owner on the phone", humans: "Verified by two people on Solana", fact: "From a saved fact" };
const STAGE: Record<string, string> = { web: "Reading the listing", calling: "Calling the owner", human: "Verifiers on the way", answered: "Answered", resolved: "Verified", unresolved: "No agreement", failed: "Stopped" };
const WAITING: Record<string, string> = { web: "Reading the listing…", calling: "On the phone with the owner…", human: "Waiting for two verifiers to commit and reveal…" };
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

  if (err) return <div className="panel err">{err}</div>;
  if (!q) return <div className="panel">Loading the question…</div>;

  const live = LIVE.has(q.stage);
  const mapSrc =
    q.lat != null && q.lon != null
      ? `https://www.openstreetmap.org/export/embed.html?bbox=${q.lon - 0.004},${q.lat - 0.0028},${q.lon + 0.004},${q.lat + 0.0028}&layer=mapnik&marker=${q.lat},${q.lon}`
      : null;

  const verdictClass = q.answer === 1 ? "yes" : q.answer === 0 ? "no" : "wait";
  const time = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

  return (
    <main>
      <div className="qhead">
        <div>
          <h1>{q.building_name ?? "Listing"}</h1>
          <p className="q">{q.question_text}</p>
          <p className="src">
            <a href={q.subject_url} target="_blank" rel="noreferrer">
              {q.subject_url}
            </a>
          </p>
        </div>
        <span className={`chip ${live ? "live" : q.answer === 1 ? "yes" : q.answer === 0 ? "no" : ""}`}>{STAGE[q.stage] ?? q.stage}</span>
      </div>

      <div className="qgrid">
        <section>
          <h2>What happened</h2>
          <ol className={`route ${live ? "live" : ""}`}>
            {events.map((e) => (
              <li key={e.id} className={`stop ${e.status} ${MONEY.has(e.step) && e.status === "done" ? "money" : ""}`}>
                <div className="stop-name">
                  <span>{e.title}</span>
                  <span className="when">{time(e.created_at)}</span>
                </div>
                {e.tx_sig && (
                  <a className="tx" href={ex("tx", e.tx_sig)} target="_blank" rel="noreferrer">
                    View transaction <span className="code">{e.tx_sig.slice(0, 8)}…</span>
                  </a>
                )}
                {e.step === "call" && Array.isArray(e.detail?.transcript) && (
                  <div className="transcript">
                    {(e.detail!.transcript as { role: string; message: string }[]).map((t, i) => (
                      <p key={i}>
                        <b>{t.role === "agent" ? "Nazar" : "Owner"}:</b> {t.message}
                      </p>
                    ))}
                  </div>
                )}
                {e.detail && Object.keys(e.detail).length > 0 && (
                  <details>
                    <summary>Raw data</summary>
                    <pre>{JSON.stringify(e.detail, null, 2)}</pre>
                  </details>
                )}
              </li>
            ))}
            {live && (
              <li className="stop next">
                <div className="stop-name">
                  <span>{WAITING[q.stage] ?? "Working…"}</span>
                </div>
              </li>
            )}
          </ol>
        </section>

        <aside className="side">
          <div className="panel verdict">
            <div className="label">Answer</div>
            <div className={`word ${verdictClass}`}>{q.answer != null ? LABEL[q.answer] : live ? "Not yet" : "None"}</div>
            <div className="by">
              {q.answered_by ? BY[q.answered_by] ?? q.answered_by : live ? "Nazar is still finding out." : STAGE[q.stage] ?? q.stage}
            </div>
          </div>

          {q.onchain_pubkey && (
            <div className="panel">
              <h2>On Solana</h2>
              <div className="counts">
                <div>
                  <b>{q.commits}</b>committed
                </div>
                <div>
                  <b>{q.reveals}</b>revealed
                </div>
                <div>
                  <b>{q.attested}</b>photos checked
                </div>
              </div>
              <dl className="facts-list">
                <dt>Question</dt>
                <dd>
                  <a href={ex("address", q.onchain_pubkey)} target="_blank" rel="noreferrer" className="code">
                    {q.onchain_pubkey.slice(0, 6)}…{q.onchain_pubkey.slice(-6)}
                  </a>
                </dd>
                <dt>Status</dt>
                <dd>{q.onchain_status}</dd>
                <dt>Bounty</dt>
                <dd>{q.bounty} tUSDC per verifier</dd>
                <dt>Answers lock in</dt>
                <dd>{live ? countdown(q.commit_deadline) : "closed"}</dd>
                <dt>Reveals close</dt>
                <dd>{live ? countdown(q.reveal_deadline) : "closed"}</dd>
                {q.fact_pubkey && (
                  <>
                    <dt>Saved fact</dt>
                    <dd>
                      <a href={ex("address", q.fact_pubkey)} target="_blank" rel="noreferrer" className="code">
                        {q.fact_pubkey.slice(0, 6)}…{q.fact_pubkey.slice(-6)}
                      </a>
                    </dd>
                  </>
                )}
              </dl>
              {mapSrc && <iframe className="map" src={mapSrc} title="Where verifiers must stand" loading="lazy" />}
              <p className="small">Verifiers have to take the photo within {q.radius_m} m of the pin.</p>
            </div>
          )}
        </aside>
      </div>
    </main>
  );
}
