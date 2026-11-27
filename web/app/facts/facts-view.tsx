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
const LABEL: Record<number, string> = { 0: "NO", 1: "YES", 2: "CAN'T TELL" };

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
      <h1 className="section-title" style={{ marginTop: 10 }}>
        Facts
      </h1>
      <p style={{ color: "var(--muted)", marginTop: -4 }}>
        Verified, expiring answers stored on Solana. The answer bit is public; agents pay to read the evidence bundle
        (photos, GPS, call summary), and 80% of the price goes to the two verifiers as a royalty.
      </p>
      {err && <div className="err">{err}</div>}
      <div className="facts">
        {facts.length === 0 && <div className="item sub">No facts yet.</div>}
        {facts.map((f) => {
          const b = bought[f.fact_key];
          const expired = new Date(f.expires_at).getTime() < Date.now();
          return (
            <div key={f.fact_key} className="card">
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "start" }}>
                <div>
                  <div style={{ fontWeight: 600 }}>{f.question_text}</div>
                  <div className="sub" style={{ color: "var(--muted)", fontSize: 13, wordBreak: "break-all" }}>
                    {f.subject_url}
                  </div>
                </div>
                <span className={`pill ${f.answer === 1 ? "yes" : f.answer === 0 ? "no" : ""}`}>{LABEL[f.answer]}</span>
              </div>
              <dl className="kv">
                <dt>verified</dt>
                <dd>{new Date(f.verified_at).toLocaleString("en-IN")}</dd>
                <dt>expires</dt>
                <dd>{new Date(f.expires_at).toLocaleString("en-IN")}</dd>
                <dt>reads</dt>
                <dd>{f.reads}</dd>
                <dt>account</dt>
                <dd>
                  <a className="mono" href={`https://explorer.solana.com/address/${f.fact_pubkey}?cluster=${cluster}`} target="_blank" rel="noreferrer">
                    {f.fact_pubkey}
                  </a>
                </dd>
              </dl>
              <div className="actions">
                <button className="btn small" disabled={busy === f.fact_key || expired} onClick={() => buy(f.fact_key)}>
                  {expired ? "Expired" : busy === f.fact_key ? "Paying on Solana…" : `Buy evidence as Agent B · ${f.read_price} tUSDC`}
                </button>
                {f.question_id && (
                  <a className="btn ghost small" href={`/q/${f.question_id}`}>
                    See how it was verified
                  </a>
                )}
              </div>
              {b && (
                <div style={{ marginTop: 14 }}>
                  <a className="tx" href={`https://explorer.solana.com/tx/${b.sig}?cluster=${cluster}`} target="_blank" rel="noreferrer">
                    read_fact tx ↗ (royalty split on-chain)
                  </a>
                  {b.bundle.call && <p className="sub">Call: {b.bundle.call.summary ?? (b.bundle.call.available ? "available" : "—")}</p>}
                  <div className="photos">
                    {(b.bundle.verifiers ?? []).map((v) => (
                      <div key={v.wallet}>
                        {v.photo_url && <img src={v.photo_url} alt="verifier evidence" />}
                        <div className="mono" style={{ marginTop: 4 }}>
                          {v.wallet.slice(0, 6)}… · {(v.evidence.lat_e6 / 1e6).toFixed(5)}, {(v.evidence.lon_e6 / 1e6).toFixed(5)}
                        </div>
                        <div className={v.hash_verified ? "ok" : "bad"} style={{ fontSize: 13 }}>
                          {v.hash_verified ? "✓ evidence hash matches the on-chain Fact" : "✗ hash mismatch"}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </main>
  );
}
