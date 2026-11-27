import Link from "next/link";
import { db } from "@/lib/supabase";
import AskForm from "./ask-form";
import { ANSWER_LABEL } from "@/lib/shared";

export const dynamic = "force-dynamic";

async function recent() {
  try {
    const { data } = await db()
      .from("questions")
      .select("id, created_at, stage, question_text, building_name, subject_url, answer, answered_by")
      .order("created_at", { ascending: false })
      .limit(8);
    return data ?? [];
  } catch {
    return [];
  }
}

const LIVE = new Set(["web", "calling", "human"]);

export default async function Home() {
  const questions = await recent();
  const demoUrl = `${process.env.PUBLIC_BASE_URL ?? ""}/demo/listing/shanti-niwas-302`;
  return (
    <main>
      <section className="hero">
        <div>
          <h1>
            AI agents can read the web.
            <br />
            <em>Nazar</em> lets them see the street.
          </h1>
          <p className="lede">
            Ask a question about a real place. Nazar climbs a cost ladder (web, then a phone call, then two humans) and
            pays the humans in USDC on Solana only when their hidden answers agree and their evidence checks out.
          </p>
          <p className="lede" style={{ fontSize: 14 }}>
            Every verifier is one physical phone (device token), answers are committed before they're revealed so nobody
            can copy, and the verified answer becomes an on-chain Fact that later agents buy for a fraction of the bounty.
          </p>
        </div>
        <AskForm demoUrl={demoUrl} />
      </section>

      <section className="ladder">
        <div className="rung">
          <div className="k">RUNG 0</div>
          <b>On-chain Fact</b>
          <span>Already verified and not expired? Buy it. 80% goes to the original verifiers.</span>
          <div className="cost">0.05 tUSDC</div>
        </div>
        <div className="rung">
          <div className="k">RUNG 1 · FIRECRAWL</div>
          <b>Read the web</b>
          <span>Structured listing data. If the page already says “rented”, stop here.</span>
          <div className="cost">≈ ₹0</div>
        </div>
        <div className="rung">
          <div className="k">RUNG 2 · ELEVENLABS</div>
          <b>Call the owner</b>
          <span>A Hindi voice agent asks if it's available. A “no” ends it.</span>
          <div className="cost">cents</div>
        </div>
        <div className="rung">
          <div className="k">RUNG 3 · SOLANA + SEEKER</div>
          <b>Two humans verify</b>
          <span>Commit-reveal from two device-unique phones, attested, paid on agreement.</span>
          <div className="cost">2 × 0.5 tUSDC</div>
        </div>
      </section>

      <h2 className="section-title">Recent questions</h2>
      <div className="list">
        {questions.length === 0 && <div className="item sub">No questions yet. Ask the first one.</div>}
        {questions.map((q) => (
          <Link key={q.id} href={`/q/${q.id}`} className="item">
            <div>
              <div>{q.building_name ?? q.subject_url}</div>
              <div className="sub">
                {q.question_text} · {new Date(q.created_at).toLocaleString("en-IN")}
              </div>
            </div>
            {LIVE.has(q.stage) ? (
              <span className="pill live">{q.stage}</span>
            ) : q.answer != null ? (
              <span className={`pill ${q.answer === 1 ? "yes" : q.answer === 0 ? "no" : ""}`}>
                {ANSWER_LABEL[q.answer]} · {q.answered_by}
              </span>
            ) : (
              <span className="pill">{q.stage}</span>
            )}
          </Link>
        ))}
      </div>
    </main>
  );
}
