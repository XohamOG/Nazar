"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function AskForm({ demoUrl }: { demoUrl: string }) {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [question, setQuestion] = useState("Is this flat still available, and is the building real?");
  const [lat, setLat] = useState("");
  const [lon, setLon] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, question, lat, lon, phone: phone || undefined }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "request failed");
      router.push(`/q/${body.id}`);
    } catch (e) {
      setErr(String(e instanceof Error ? e.message : e));
      setBusy(false);
    }
  }

  const useDemo = () => {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    setUrl(demoUrl.startsWith("http") ? demoUrl : `${origin}${demoUrl}`);
  };

  const useMyLocation = () =>
    navigator.geolocation?.getCurrentPosition((p) => {
      setLat(p.coords.latitude.toFixed(6));
      setLon(p.coords.longitude.toFixed(6));
    });

  return (
    <form className="card" onSubmit={submit}>
      <h3>Ask as an agent</h3>
      <label>Listing URL</label>
      <input required type="url" placeholder="https://…" value={url} onChange={(e) => setUrl(e.target.value)} />
      <label>Question</label>
      <input value={question} onChange={(e) => setQuestion(e.target.value)} />
      <label>Location (if the listing has no map pin)</label>
      <div className="row">
        <input placeholder="lat" value={lat} onChange={(e) => setLat(e.target.value)} />
        <input placeholder="lon" value={lon} onChange={(e) => setLon(e.target.value)} />
      </div>
      <label>Owner phone to call (optional, E.164)</label>
      <input placeholder="+91…" value={phone} onChange={(e) => setPhone(e.target.value)} />
      <div className="actions">
        <button className="btn" disabled={busy}>
          {busy ? "Climbing the ladder…" : "Ask Nazar"}
        </button>
        <button type="button" className="btn ghost small" onClick={useDemo}>
          Use the demo listing
        </button>
        <button type="button" className="btn ghost small" onClick={useMyLocation}>
          My location
        </button>
      </div>
      {err && <div className="err">{err}</div>}
    </form>
  );
}
