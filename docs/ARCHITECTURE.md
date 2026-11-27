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
- `questions` — `id uuid pk`, `onchain_pubkey text unique`, `requester text`, `template int`, `subject_url text`, `subject_key text` (fact_key hex), `question_text text`, `extracted jsonb`, `location geography(Point,4326)`, `radius_m int`, `bounty numeric`, `status text`, `ladder_step text`, `created_at timestamptz`.
- `ladder_events` — `id`, `question_id fk`, `step text` (`web|call|human|attest|resolve|fact_read`), `status text`, `payload jsonb`, `tx_sig text`, `created_at`. **Realtime enabled** (drives the console timeline).
- `verifiers` — `wallet text pk`, `device_mint text unique`, `last_location geography`, `push_token text`, `reputation int`, `registered_tx text`.
- `commitments` — `question_id`, `verifier`, `commitment_hex`, `photo_path`, `evidence jsonb`, `evidence_hash_hex`, `revealed bool`, `attestation text`, `attest_reason text`.
- `facts` — `fact_key text pk`, `onchain_pubkey`, `answer int`, `evidence_bundle jsonb`, `expires_at`, `reads int`.
- `calls` — `id`, `question_id`, `conversation_id`, `to_number`, `status`, `transcript jsonb`, `data jsonb`, `recording_url`.
- RPC `nearby_questions(lat double, lon double, max_km double)` using `ST_DWithin`.
- Storage bucket `evidence` (private). App uploads via signed upload URLs issued by the server; the console gets signed read URLs only after a question is resolved.
- RLS: public read on `questions` (minus phone numbers), `ladder_events`, `facts` (minus evidence bundle); writes only via server (service role).

## 5. Server API (Next.js `web/app/api/*`)
| Route | Purpose |
|---|---|
| `POST /api/ask` | start the ladder for `{url, template, question}` |
| `POST /api/elevenlabs/webhook` | post-call webhook (verify HMAC), store data fields, continue ladder |
| `POST /api/evidence/upload-url` | signed upload URL for a verifier photo (requires SIWS session) |
| `POST /api/evidence/submit` | store evidence JSON + photo path after commit tx |
| `POST /api/attest` | run checks for revealed commitments, send `attest_evidence` txs |
| `POST /api/crank/resolve` | call `resolve_question` with the right remaining accounts |
| `POST /api/fact/bundle` | return evidence bundle after verifying a `read_fact` tx signature |
| `POST /api/siws/verify` | verify Sign-In-With-Solana payload; off-chain device-token check (mainnet SGT via Helius) |

## 6. Attestor checks (in order; any failure → `Failed` with a reason)
1. `sha256(photo) == evidence.photo_sha256` and `sha256(evidence) == revealed evidence_hash`.
2. GPS distance from question location ≤ `radius_m` (+ accuracy margin).
3. `captured_at` within the commit window.
4. Photo hash not reused across commitments (unique index).
5. Vision model: read the nameplate/sign text; fuzzy-match to the expected `building_name` from the web/call rungs (token-set ratio ≥ 0.7); confirm the image is a real outdoor/building shot, not a screen photo.

## 7. Environment variables (`.env.example`)
See the root `.env.example`. App vars use the `EXPO_PUBLIC_` prefix; server-only secrets never ship in the APK.
