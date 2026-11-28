"use client";

import { useEffect, useState } from "react";

interface Fact {
  fact_key: string;
  fact_pubkey: string;
  question_id: string | null;
  subject_url: string;
  question_text: string;
  answer: number;
  verified_at: string;
  expires_at: string;
  read_price: number;
  reads: number;
}
interface Bought {
  sig: string;
  answer: number;
  bundle: {
    building_name?: string;
    call?: { available: boolean | null; summary: string | null } | null;
    verifiers?: { wallet: string; evidence: { lat_e6: number; lon_e6: number; captured_at: number }; photo_url: string | null; hash_verified: boolean; checks?: Record<string, unknown> }[];
  };
}
const LABEL: Record<number, string> = { 0: "No", 1: "Yes", 2: "Can't tell" };
const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });

export default function FactsView({ cluster }: { cluster: string }) {
  const [facts, setFacts] = useState<Fact[]>([]);
  const [bought, setBought] = useState<Record<string, Bought>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = () =>
    fetch("/api/facts", { cache: "no-store" })
      .then((r) => r.json())
      .then((b) => setFacts(b.facts ?? []));
  useEffect(() => {
    load();
  }, []);

  async function buy(key: string) {
    setBusy(key);
    setErr(null);
    try {
      const res = await fetch("/api/facts/buy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ factKey: key }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error);
      setBought((b) => ({ ...b, [key]: body }));
      load();
    } catch (e) {
      setErr(String(e instanceof Error ? e.message : e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <main>
      <div className="page-head">
        <h1>Saved facts</h1>
        <p>
          Every verified answer is saved on Solana for 7 days. The yes or no is public. An agent pays to open the evidence
          (photos, GPS, the call summary), and 80% of what it pays goes to the two people who verified it.
        </p>
      </div>
      {err && <div className="err">{err}</div>}
      <div>
        {facts.length === 0 && <div className="empty">No saved facts yet. They appear here after two verifiers agree on a question.</div>}
        {facts.map((f) => {
          const b = bought[f.fact_key];
          const expired = new Date(f.expires_at).getTime() < Date.now();
          return (
            <article key={f.fact_key} className="fact">
              <div className="fact-top">
                <div>
                  <div className="title">{f.question_text}</div>
                  <div className="meta">{f.subject_url}</div>
                </div>
                <span className={`chip ${f.answer === 1 ? "yes" : f.answer === 0 ? "no" : ""}`}>{LABEL[f.answer]}</span>
              </div>
              <dl className="facts-list">
                <dt>Verified</dt>
                <dd>{when(f.verified_at)}</dd>
                <dt>Expires</dt>
                <dd>{when(f.expires_at)}</dd>
                <dt>Times bought</dt>
                <dd>{f.reads}</dd>
                <dt>On Solana</dt>
                <dd>
                  <a className="code" href={`https://explorer.solana.com/address/${f.fact_pubkey}?cluster=${cluster}`} target="_blank" rel="noreferrer">
                    {f.fact_pubkey.slice(0, 6)}…{f.fact_pubkey.slice(-6)}
                  </a>
                </dd>
              </dl>
              <div className="actions">
                <button className="btn" disabled={busy === f.fact_key || expired} onClick={() => buy(f.fact_key)}>
                  {expired ? "Expired" : busy === f.fact_key ? "Paying on Solana…" : `Buy the evidence for ${f.read_price} tUSDC`}
                </button>
                {f.question_id && (
                  <a className="btn outline" href={`/q/${f.question_id}`}>
                    See how it was verified
                  </a>
                )}
              </div>
              {b && (
                <div style={{ marginTop: 16 }}>
                  <a className="tx" href={`https://explorer.solana.com/tx/${b.sig}?cluster=${cluster}`} target="_blank" rel="noreferrer">
                    View the payment: 80% went to the verifiers
                  </a>
                  {b.bundle.call && (
                    <p className="small">Owner on the phone: {b.bundle.call.summary ?? (b.bundle.call.available ? "still available" : "not available")}</p>
                  )}
                  <div className="photos">
                    {(b.bundle.verifiers ?? []).map((v) => (
                      <figure key={v.wallet}>
                        {v.photo_url && <img src={v.photo_url} alt="Nameplate photo taken by a verifier" />}
                        <figcaption>
                          <span className="code">{v.wallet.slice(0, 6)}…</span> near {(v.evidence.lat_e6 / 1e6).toFixed(2)}, {(v.evidence.lon_e6 / 1e6).toFixed(2)}
                          <br />
                          <span className={v.hash_verified ? "ok" : "bad"}>
                            {v.hash_verified ? "Photo matches the hash saved on Solana" : "Photo does not match the saved hash"}
                          </span>
                        </figcaption>
                      </figure>
                    ))}
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </main>
  );
}
