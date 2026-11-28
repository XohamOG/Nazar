import Link from "next/link";
import { db } from "@/lib/supabase";
import AskForm from "./ask-form";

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

const LIVE: Record<string, string> = { web: "Reading the listing", calling: "Calling the owner", human: "Verifiers on the way" };
const ANSWER: Record<number, string> = { 0: "No", 1: "Yes", 2: "Can't tell" };
const BY: Record<string, string> = { web: "from the listing", call: "by the owner", humans: "by 2 verifiers", fact: "from a saved fact" };

const STOPS = [
  {
    name: "Check saved facts",
    fare: "0.05 tUSDC",
    text: "If someone verified this place in the last 7 days, buy their answer. 80% of the price goes to the people who verified it.",
    via: "Fact accounts on Solana",
  },
  {
    name: "Read the listing",
    fare: "about ₹0",
    text: "Pull the building name, rent and availability from the page. If it already says rented, the answer is no.",
    via: "Firecrawl",
  },
  {
    name: "Call the owner",
    fare: "a few cents",
    text: "A voice agent asks the owner in Hindi whether the flat is still available. If they say it's gone, the answer is no.",
    via: "ElevenLabs",
  },
  {
    name: "Send two people",
    fare: "2 × 0.5 tUSDC",
    text: "Two verifiers nearby photograph the building's nameplate and lock in hidden answers on Solana, then reveal them. They're paid only if the answers match and the photos check out.",
    via: "Solana program + verifier app on Solana Mobile",
  },
];

export default async function Home() {
  const questions = await recent();
  const demoUrl = `${process.env.PUBLIC_BASE_URL ?? ""}/demo/listing/shanti-niwas-302`;
  return (
    <main>
      <section className="board" aria-label="Nazar">
        <div className="board-hi" lang="hi">
          नज़र
        </div>
        <div className="board-en">Nazar</div>
        <p className="board-sub">Verified answers about real places, for AI agents</p>
        <span className="board-posts l" aria-hidden />
        <span className="board-posts r" aria-hidden />
      </section>

      <p className="intro">
        AI agents can read the web, but they can&apos;t see the street. In Mumbai a flat stays listed long after it&apos;s
        rented. Ask Nazar about a real place and it tries the cheapest way to find out first, then the next one, and only
        sends people when it has to. The answer is saved on Solana, so the next agent that asks pays a fraction of the
        price.
      </p>

      <div className="split">
        <section>
          <h2>How a question gets answered</h2>
          <ol className="route">
            {STOPS.map((s) => (
              <li key={s.name} className="stop">
                <div className="stop-name">
                  <span>{s.name}</span>
                  <span className="fare">{s.fare}</span>
                </div>
                <p className="stop-text">{s.text}</p>
                <p className="via">{s.via}</p>
              </li>
            ))}
          </ol>
        </section>
        <AskForm demoUrl={demoUrl} />
      </div>

      <section className="section">
        <h2>Recent questions</h2>
        <div className="rows">
          {questions.length === 0 && <div className="empty">Nothing asked yet. Try the demo listing above.</div>}
          {questions.map((q) => (
            <Link key={q.id} href={`/q/${q.id}`} className="row">
              <div>
                <div className="title">{q.building_name ?? q.subject_url}</div>
                <div className="meta">
                  {q.question_text} · {new Date(q.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                </div>
              </div>
              {LIVE[q.stage] ? (
                <span className="chip live">{LIVE[q.stage]}</span>
              ) : q.answer != null ? (
                <span className={`chip ${q.answer === 1 ? "yes" : q.answer === 0 ? "no" : ""}`}>
                  {ANSWER[q.answer]} {q.answered_by ? BY[q.answered_by] ?? "" : ""}
                </span>
              ) : (
                <span className="chip">{q.stage === "unresolved" ? "No agreement" : q.stage}</span>
              )}
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
