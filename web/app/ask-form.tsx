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
      if (!res.ok) throw new Error(body.error ?? "The server couldn't start this question.");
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
    navigator.geolocation?.getCurrentPosition(
      (p) => {
        setLat(p.coords.latitude.toFixed(6));
        setLon(p.coords.longitude.toFixed(6));
      },
      () => setErr("Location is blocked in this browser. Type the coordinates instead."),
    );

  return (
    <form className="panel" onSubmit={submit}>
      <h2>Ask about a place</h2>
      <p className="hint">This is what an AI agent sends. You can also call it from an agent through MCP.</p>

      <div className="field">
        <label htmlFor="url">Listing link</label>
        <input id="url" required type="url" placeholder="https://www.example.com/flat-for-rent" value={url} onChange={(e) => setUrl(e.target.value)} />
        <div className="helpers">
          <button type="button" className="btn quiet" onClick={useDemo}>
            Fill in the demo listing
          </button>
        </div>
      </div>

      <div className="field">
        <label htmlFor="question">Question</label>
        <input id="question" value={question} onChange={(e) => setQuestion(e.target.value)} />
      </div>

      <div className="field">
        <label htmlFor="lat">Location</label>
        <div className="pair">
          <input id="lat" inputMode="decimal" placeholder="Latitude" value={lat} onChange={(e) => setLat(e.target.value)} />
          <input aria-label="Longitude" inputMode="decimal" placeholder="Longitude" value={lon} onChange={(e) => setLon(e.target.value)} />
        </div>
        <div className="help">
          Only needed if the listing has no map pin.{" "}
          <button type="button" className="btn quiet" onClick={useMyLocation} style={{ padding: 0, fontSize: 13.5 }}>
            Use my location
          </button>
        </div>
      </div>

      <div className="field">
        <label htmlFor="phone">Owner&apos;s phone</label>
        <input id="phone" type="tel" placeholder="+91 98xxx xxxxx" value={phone} onChange={(e) => setPhone(e.target.value)} />
        <div className="help">Optional. Nazar only calls the number you type here, never one scraped from the listing.</div>
      </div>

      <button className="btn full" disabled={busy}>
        {busy ? "Starting…" : "Ask Nazar"}
      </button>
      {err && <div className="err">{err}</div>}
    </form>
  );
}
