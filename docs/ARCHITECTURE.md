# Nazar architecture

## 1. Components
```mermaid
flowchart LR
  subgraph Requester side
    A[Agent console<br/>Next.js web] -->|ask| O
  end
  subgraph Server [Next.js API routes on Vercel]
    O[Orchestrator<br/>web → call → humans]
    AT[Attestor<br/>vision + GPS checks]
    CR[Resolve crank]
    WH[ElevenLabs<br/>post-call webhook]
  end
  O -->|scrape + JSON extract| FC[Firecrawl]
  O -->|outbound call| EL[ElevenLabs Agent] -->|Twilio| PH[(Owner's phone)]
  EL -->|transcript + data fields| WH
  O -->|post_question| SOL[(Nazar program<br/>Solana devnet)]
  O & WH & AT -->|rows + timeline| SB[(Supabase<br/>Postgres+PostGIS<br/>Realtime, Storage)]
  subgraph Verifiers
    M1[Android app #1<br/>MWA / Seed Vault] 
    M2[Android app #2]
  end
  SB -->|nearby jobs realtime| M1 & M2
  M1 & M2 -->|commit / reveal tx| SOL
  M1 & M2 -->|photo upload, private bucket| SB
  AT -->|read photo| SB
  AT -->|attest_evidence| SOL
  CR -->|resolve_question| SOL
  A -->|live timeline| SB
  A -->|read_fact tx| SOL
```

## 2. Lifecycle of one question
```mermaid
sequenceDiagram
  participant U as Requester (console)
  participant O as Orchestrator
  participant F as Firecrawl
  participant E as ElevenLabs
  participant P as Nazar program
  participant S as Supabase
  participant V1 as Verifier 1
  participant V2 as Verifier 2
  participant A as Attestor
  U->>O: listing URL + question
  O->>F: scrape(url, schema)
  F-->>O: {building_name, locality, availability_text, phone}
  O->>S: ladder_event(web)
  alt page already answers
    O-->>U: answer (cost ≈ 0)
  else
    O->>E: outbound call (Hindi)
    E-->>O: webhook {available, building_name}
    O->>S: ladder_event(call)
    O->>P: post_question(bounty escrow)
    O->>S: question row (geo) + ladder_event(human)
    S-->>V1: new nearby job (realtime)
    S-->>V2: new nearby job
    V1->>S: upload photo (private)
    V1->>P: commit_answer(hash)
    V2->>S: upload photo (private)
    V2->>P: commit_answer(hash)
    V1->>P: reveal_answer(answer, evidence_hash, salt)
    V2->>P: reveal_answer(...)
    A->>S: read photos + evidence
    A->>P: attest_evidence(passed) ×2
    O->>P: resolve_question() (crank)
    P-->>V1: bounty
    P-->>V2: bounty
    P-->>U: leftover refund + Fact written
    O-->>U: result card + Explorer links
  end
```

## 3. On-chain vs off-chain split
| On-chain (Solana) | Off-chain (Supabase / server) |
|---|---|
| Escrow, payouts, slashing, royalties | Question text, listing extraction, call transcript |
| Commitments, reveals, attestation results | Photos (private bucket), evidence JSON |
| Fact answer + evidence hashes + expiry | Geo index for dispatch (PostGIS) |
| One-device-one-verifier registry (SgtClaim) | Live timeline for the console (Realtime) |

Anything off-chain that matters is **hash-anchored** on-chain (`content_hash`, `evidence_hash`), so it can't be swapped later.

## 4. Supabase data model (`supabase/migrations/0001_init.sql`)
| Table | Contents | Who reads it |
|---|---|---|
| `questions` | ladder `stage` (web, calling, human, answered, resolved, unresolved, failed), subject URL, `fact_key`, extracted listing JSON, call result, location (PostGIS), on-chain pubkey/status/deadlines/counters, answer + `answered_by` | public (anon) |
| `question_private` | owner phone + ElevenLabs `call_id` | server only |
| `ladder_events` | every step of the timeline, with tx signatures; **Realtime** | public |
| `verifiers` | wallet, device mint, last location (display only; the program is the source of truth) | public |
| `commitments` | evidence JSON, evidence hash, photo path, attestation result + checks | server only |
| `facts` / `fact_bundles` / `fact_reads` | Fact mirror; the paid evidence bundle (server only); read receipts | public / server / public |

RPCs: `nearby_questions(lat, lon, km)` (ST_DWithin, nearest first) · `try_lock_question(id, secs)` / `unlock_question(id)` (per-question lock so concurrent ticks never double-send a transaction) · `increment_fact_reads(key)`.
Storage: private bucket `evidence`. Photos are uploaded through the server (wallet-signed), read by the attestor, and only exposed as short-lived signed URLs to an agent that has paid `read_fact`.

## 5. Server API (Next.js `web/app/api/*`)
| Route | Purpose |
|---|---|
| `POST /api/ask` | start the ladder `{url, question?, lat?, lon?, phone?}`: Fact reuse → Firecrawl → call or humans |
| `POST /api/tick` | idempotent advance: poll the call, mirror on-chain commits/reveals, attest, resolve, record the Fact |
| `GET /api/questions`, `GET /api/questions/[id]` | recent questions; one question + its timeline |
| `GET /api/questions/nearby?lat&lon&km` | open jobs for the app, with the current phase (commit / reveal / closed) |
| `POST /api/evidence/upload` | photo + evidence; checks the photo hash, evidence hash and a wallet signature over `nazar-evidence:<question>:<evidence_hash>` |
| `POST /api/evidence/revealed` | the app nudges after commit/reveal so the timeline and attestor react immediately |
| `POST /api/elevenlabs/webhook` | post-call webhook (HMAC `ElevenLabs-Signature`), applies the call outcome |
| `GET /api/facts`, `POST /api/facts/buy` | Fact list; the second agent pays `read_fact` and gets the bundle with on-chain hash checks |
| `POST /api/mcp` | MCP server (Streamable HTTP, JSON): tools `nazar_ask`, `nazar_status`, `nazar_list_facts`, `nazar_buy_fact` |
| `GET /api/config` | program ID, mint, device group, RPC for the app (so the APK needs no rebuild after a redeploy) |
| `POST /api/verifiers` | the app reports registration (display only) |

## 6. Driving the ladder without cron
Vercel functions are short-lived, so nothing waits. `ask()` runs the cheap rungs immediately; afterwards every open console tab and the app call `POST /api/tick` (every ~5 s, and right after each commit/reveal). `tick()` takes a per-question lock in Postgres, does whatever is due (poll the call, attest new reveals, resolve when ready, record the Fact) and releases the lock. Ticks are idempotent: on-chain state is the source of truth, and the program rejects double attests and double resolves anyway.

## 7. Attestor checks (in order; any failure → `Failed` with a reason, recorded on-chain)
1. Evidence uploaded, `sha256(evidence) ==` the revealed `evidence_hash`.
2. Stored photo `sha256 ==` `evidence.photo_sha256` (and the photo hash is unique across all commitments).
3. GPS distance from the question location ≤ `radius_m` + accuracy margin (≤ 50 m).
4. `captured_at` within the question's window (±2 min).
5. Vision model (`web/lib/vision.ts`, Gemini / Anthropic / OpenAI): reads the nameplate, flags screen/print photos; token-set similarity with the expected building name ≥ 0.5. The **answer must agree with the evidence**: YES needs a matching nameplate, NO needs a non-matching one.

## 8. Environment variables
See the root `.env.example`. The app needs only `EXPO_PUBLIC_API_BASE_URL`; server-only secrets never ship in the APK.
