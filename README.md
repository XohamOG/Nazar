# Nazar 👁️ (नज़र)
### Verified answers about the physical world, for AI agents: committed by phones that can't copy each other, paid in USDC on Solana.

> **One-liner:** Commit-reveal attestations from one-device-one-verifier Seeker phones, paid in USDC on Solana, so AI agents can buy verified answers about the physical world.

[![Program tests](https://github.com/XohamOG/Nazar/actions/workflows/program.yml/badge.svg)](https://github.com/XohamOG/Nazar/actions/workflows/program.yml) [![Android APK](https://github.com/XohamOG/Nazar/actions/workflows/android-apk.yml/badge.svg)](https://github.com/XohamOG/Nazar/actions/workflows/android-apk.yml) [![Web console](https://github.com/XohamOG/Nazar/actions/workflows/web.yml/badge.svg)](https://github.com/XohamOG/Nazar/actions/workflows/web.yml)

Built at the **Dev3pack Global Hackathon** (27–29 Nov 2026) · Mumbai build station
Tracks: Best App Overall on Solana · Best Agentic App · Best Seeker Mobile App · Firecrawl · ElevenLabs · Supabase · Dev3pack India

| | |
|---|---|
| **Program ID (devnet)** | [`CQSHq7MXmWPkPRD8ACFh7vkvX4aqm4bKVm6KpSk9Tmm6`](https://explorer.solana.com/address/CQSHq7MXmWPkPRD8ACFh7vkvX4aqm4bKVm6KpSk9Tmm6?cluster=devnet) |
| **Live agent console** | https://nazar-plum.vercel.app |
| **Android APK** | [Latest build (GitHub Actions)](https://github.com/XohamOG/Nazar/releases/tag/apk-latest) |
| **Demo video (< 3 min)** | `TBD` |
| **On-chain proof** | see [below](#on-chain-proof) |

---

## The problem
AI agents can read the web, but they can't see the street. In Mumbai a rental listing stays up after the flat is rented, a shop listed as open is shut, a pharmacy "in stock" online is out on the shelf. Paying humans to check exists, but nobody trusts the answers: *did they actually go, and are they telling the truth?*

**Nazar sells verified facts, not labour.**

## How it works
```mermaid
flowchart LR
  Q[Agent asks a question<br/>+ listing URL] --> F0{Rung 0: valid Fact<br/>on-chain?}
  F0 -- yes --> R0[Buy the Fact<br/>80% royalty to verifiers]
  F0 -- no --> W{Rung 1: Web<br/>Firecrawl}
  W -- page says rented --> R1[Answer ≈ ₹0]
  W -- unclear --> C{Rung 2: Call<br/>ElevenLabs agent, Hindi}
  C -- owner: rented --> R2[Answer, cents]
  C -- owner: available --> H[Rung 3: Humans<br/>USDC bounty escrowed on Solana]
  H --> V1[Phone #1<br/>commit hash]
  H --> V2[Phone #2<br/>commit hash]
  V1 & V2 --> RV[Reveal → attestor checks<br/>GPS + photo hash + nameplate]
  RV --> P[Program pays agreeing verifiers,<br/>slashes cheaters, records a 7-day Fact]
```

1. **Fact (cheapest):** if someone already verified this listing and the Fact hasn't expired, the agent buys it; 80% goes to the original verifiers.
2. **Web (≈ free):** Firecrawl turns the listing into structured data. If the page already says "rented", stop.
3. **Call (cents):** an ElevenLabs voice agent phones the owner in Hindi and returns structured fields. "Rented" ends it.
4. **Humans (a small bounty):** the agent escrows USDC on-chain; two nearby verifiers photograph the building nameplate in the app, **commit** a hash, then **reveal**. They're paid only if their attested answers agree.

## The mechanism (why it's hard to fake)
- **One device, one verifier:** registration requires a Token-2022 device token in the **Seeker Genesis Token** group. A `SgtClaim` PDA per token mint means moving the token to a new wallet doesn't let you register twice.
- **No copying:** `commitment = sha256(question ‖ verifier_pubkey ‖ answer ‖ evidence_hash ‖ salt)`. Copying another verifier's hash fails at reveal; photos stay in a private bucket until reveals close.
- **Evidence, not vibes:** camera-only capture; GPS and capture time are inside the evidence hash; the attestor checks the photo hash, the distance (≤ 150 m), the time window, and reads the nameplate with a vision model. A YES with a nameplate that doesn't match (or a NO with one that does) fails.
- **Skin in the game:** verifiers stake 1 tUSDC; no-shows, contradicting answers and failed evidence are slashed.
- **The attestor can't steal:** its only power is marking evidence Passed/Failed. Every payout, slash and refund is decided by the program.

Spec: [`docs/PROGRAM_SPEC.md`](docs/PROGRAM_SPEC.md) · Threats: [`docs/THREAT_MODEL.md`](docs/THREAT_MODEL.md) · Architecture: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)

## Use Nazar from any AI agent (MCP)
Nazar is also an MCP server, so Claude, Cursor or any MCP-capable agent can use it as a tool:
```json
{ "mcpServers": { "nazar": { "url": "https://<your-app>/api/mcp" } } }
```
Tools: `nazar_ask` (start a question), `nazar_status` (advance + read the answer and timeline with Solana tx links), `nazar_list_facts`, `nazar_buy_fact` (pay the royalty, get the evidence with on-chain hash checks). Code: `web/app/api/mcp/route.ts`.

## Why Solana
- **Micro-bounties only work with sub-cent fees:** a ₹49 job can't pay ₹100 in gas.
- **Seeker Genesis Token** gives one-device identity without KYC.
- **Mobile Wallet Adapter / Seed Vault:** every commit is signed on the phone that took the photo.
- Escrow, slashing, royalties and the Fact registry are one composable program any agent can call.

## What's in the repo
| Part | Where | What |
|---|---|---|
| Solana program (Rust, Anchor 0.32) | `programs/nazar/` | config, verifier registration with Token-2022 group check, question escrow, commit, reveal, attest, resolve (pay/slash/refund), record + read Facts |
| Android app (Expo SDK 58, React Native) | `app/` | Solana Mobile **Expo Web3.js Wallet** template: MWA connect + Sign-In With Solana; Nazar adds device-token registration, nearby jobs with local notifications, camera + GPS evidence, commit/reveal transactions built in `app/utils/nazar-program.ts` |
| Agent console + API (Next.js 16) | `web/` | the cost ladder (`web/lib/ladder.ts`), chain client, attestor, ElevenLabs webhook, **MCP server for agents**, Fact explorer, labeled demo listing |
| Database | `supabase/migrations/0001_init.sql` | Postgres + PostGIS dispatch, Realtime timeline, private evidence storage, RLS |
| Scripts | `scripts/` | devnet setup, full-lifecycle smoke test, cross-component integration test |

## Sponsor integrations
| Sponsor | What it does in Nazar | Code |
|---|---|---|
| **Firecrawl** | Rung 1: `POST /v2/scrape` with a JSON schema turns the listing into building, locality, rent, availability, contact, coordinates | `web/lib/firecrawl.ts` |
| **ElevenLabs** | Rung 2: Agents outbound call (Twilio) in Hindi with dynamic variables + data-collection fields; HMAC-verified post-call webhook, with polling fallback | `web/lib/elevenlabs.ts`, `web/app/api/elevenlabs/webhook/route.ts`, `docs/ELEVENLABS_AGENT.md` |
| **Supabase** | PostGIS `nearby_questions()` dispatch, Realtime `ladder_events` feed for the console, private `evidence` Storage bucket, RLS, row-lock RPC so two consoles never double-send a transaction | `supabase/migrations/0001_init.sql`, `web/lib/supabase.ts` |
| **Solana Mobile** | Native Expo app from the official template; MWA connect/sign, SIWS, Seeker Genesis Token-style device check, camera, GPS, notifications | `app/` |

## Verification we ran
- **Program:** 13/13 Anchor tests (`tests/nazar.ts`): happy path, copy attack, wrong salt, late commit, quorum vs dissent, no-show slash, failed-evidence slash, device-token group check, one device per verifier, cancel rules, royalty split, double-resolve, attestor-only.
- **App ↔ server ↔ program:** `scripts/integration-local.ts` runs two "phones" with the Android app's own instruction builders and hashing against the server's chain client on a local validator: register → commit → reveal → attest → resolve (both paid) → record Fact → second agent buys it. Evidence hashes and commitments match byte for byte.
- **Server helpers:** `web/scripts/unit.ts`: webhook HMAC (valid/tampered/stale), call parsing (Hindi "haan"), nameplate matching, MWA signature slicing, distance.
- **Builds:** `npm run build:program` (Anchor, SBPF v0), `next build`, `tsc` for app and web, and a Metro/Hermes Android bundle (`expo export -p android`).

## Threat model (summary)
Sybil → one registration per device token. Copying → key-bound commit-reveal. Collusion → independent evidence checks + stake + reputation. GPS spoofing → camera-only capture + nameplate check (Key Attestation on the roadmap). Single attestor → can only mark Passed/Failed, can't move funds; multi-attestor on the roadmap. Unwanted AI calls → only the number the requester types or the demo owner; scraped numbers are never auto-dialed. See [`docs/THREAT_MODEL.md`](docs/THREAT_MODEL.md).

## What's real vs mocked
| Part | Status |
|---|---|
| Nazar program | Real; tested; deployed to devnet at `CQSHq7MXmWPkPRD8ACFh7vkvX4aqm4bKVm6KpSk9Tmm6` |
| Payment token | Devnet test mint **tUSDC** (6 decimals), not Circle USDC |
| Device-token check | Real Token-2022 group check in the program. **Devnet uses a mock group we created** because the Seeker Genesis Token only exists on mainnet; the mainnet SGT group is wired in and selectable by config |
| Attestor | One server key (MVP). Vision check runs when `VISION_PROVIDER` is set; otherwise hash, GPS and time checks only (the timeline says which) |
| Listing | TBD: real listing or our **labeled** demo listing page (`/demo/listing/...`) |
| Phone call | Built (ElevenLabs Agents, `web/lib/elevenlabs.ts`) but not used in the demo video; the ladder goes from the listing straight to verifiers when no call is configured |
| Demo video run | Recorded with `DEMO_MODE=true`: the attestor skips the 150 m GPS check and the "real outdoor photo" check (the timeline says so), and the nameplate is a printed demo sign. Photo hash, capture time, nameplate text, commit-reveal and payouts are real. The two verifiers were two wallets on one phone: on devnet our test device tokens are one per wallet; a real Seeker Genesis Token is one per device |

## On-chain proof
Program on devnet: [`CQSHq7MXmWPkPRD8ACFh7vkvX4aqm4bKVm6KpSk9Tmm6`](https://explorer.solana.com/address/CQSHq7MXmWPkPRD8ACFh7vkvX4aqm4bKVm6KpSk9Tmm6?cluster=devnet). One full question, run by `scripts/smoke-devnet.ts` (two script verifiers, attestor, resolve with payouts, Fact recorded, Fact bought by a second agent):
- register_verifier (2rMZ…, device-token group check): https://explorer.solana.com/tx/5cuqqqg7DhF4M1AQNCqiiv9PGenSR82RSeWY3Hf3xhJZB7muMg4PT9jvFpwG51N466Ah5TabcaQo2H8hC6YjUwLf?cluster=devnet
- register_verifier (Gb3A…, device-token group check): https://explorer.solana.com/tx/2kN8QdkWNM3NPusF2rRhygGsmwXkDwJCNbfWHuF1cvBJjs47mm2nz1LMseXeetMuHaoeNFQSHzxP8mFwZc5ysmFY?cluster=devnet
- post_question (1.5 tUSDC escrowed): https://explorer.solana.com/tx/5CbSpgg7q7kYSiK3bSn2qrfJDSSAJA6vQ7c8XvGXg7RANmnYfs7hmcr7ueAxUSkfaHpiVAMjP8WKwvTsfsZStNzZ?cluster=devnet
- commit_answer (2rMZ…): https://explorer.solana.com/tx/5zkrXfdijN2BKooamrsJ7oBJCaMMJReNntTGmb4P9BBqMLycXYMWSfoCdewSmWtKYjhE5Y4b79ACVmGvQAMqBgti?cluster=devnet
- commit_answer (Gb3A…): https://explorer.solana.com/tx/4FDMuVbwN4TMQepfLuLKLysvaVKy79jY7ZrFb6DFx2MYzF6pszdpCoGW3v5Qmit21AFWabi1qzTYSvZvb9XSPQcd?cluster=devnet
- reveal_answer (2rMZ…): https://explorer.solana.com/tx/5Zb736XQ4V1WvSh38zEh6k4ufH5WnwHCz5ukamuC7WiqJoiFvyfTeCsUHSyKHS4owbhWhEYPQZSdMndPRUkcpoBh?cluster=devnet
- reveal_answer (Gb3A…): https://explorer.solana.com/tx/53mspC63VA9HQuV473jRWcXhMHyQuZ8C7DwQJHLbcYoAfpDxix2QGG5UncRayPbfSVg9a3GWCmDL12NebN7rDEdb?cluster=devnet
- attest_evidence (2rMZ…): https://explorer.solana.com/tx/LipHyM1vegCqyHJeBpQFdJLGCQ3Gd2AXjW9HaUvFJvW6o68cEuUN9fMXzhUtJKXhHZcTf8rL97RjRijogSQiuLs?cluster=devnet
- attest_evidence (Gb3A…): https://explorer.solana.com/tx/5xkWF6HJ3pdrRPYrsEBosRSvHNiihbCop84GetX73YhE7thPeusdNvMu8XGmpeAxTReqfKJuD2fVY87SNCMZ2WTi?cluster=devnet
- resolve_question (2 paid, leftover refunded): https://explorer.solana.com/tx/4Y2xutUKjHR2mwRcaQ6g1QE1VZb7K7w6xBaqCZYAbhRaxoQZDqrAgp25sXedCEDsrihB71U1iB5QT1jeraBXNsSu?cluster=devnet
- record_fact (7-day Fact): https://explorer.solana.com/tx/65daHULTqhiqwLeUYG3UrNWgfUWxeZtpXqNmg8q587mFu4VNmWdpMpaByB1E3Hdvj9SmzgtPKSbvybs5MaT7gBp9?cluster=devnet
- read_fact (80% royalty to verifiers): https://explorer.solana.com/tx/5hwSGRVYRYc4DL24qB8fRgyzUoD2nTEeP4Tzz2VCMF4gU7E4UZG9Q8EpEscGcDdfGVuYnzX1LmfHpBofJgaeLBo7?cluster=devnet
- question account: https://explorer.solana.com/address/34YJvoJ2TpU6w5jmac3SBw7JrAsqajjLMkB41QQbqdht?cluster=devnet
- fact account: https://explorer.solana.com/address/9sGLkR6tZidTahMqabvAq4AeutrFcTTZuKJj6DUAPRDw?cluster=devnet

## Run it
Step-by-step runbooks: [program + devnet](docs/RUNBOOK_DEVNET.md) · [server + Supabase + Vercel](docs/RUNBOOK_SERVER.md) · [Android app](docs/RUNBOOK_APP.md) · [ElevenLabs agent](docs/ELEVENLABS_AGENT.md)
```bash
# program
npm install && npm test                             # pinned build (SBPF v0, platform-tools v1.48) + 13 tests
anchor keys sync && npm run build:program && anchor deploy --provider.cluster devnet && ./scripts/sync-idl.sh
npx tsx scripts/setup-devnet.ts --verifier <PHONE_PUBKEY> --verifier <PHONE_PUBKEY>
npx tsx scripts/smoke-devnet.ts                     # prints Explorer links

# database: paste supabase/migrations/0001_init.sql into the Supabase SQL editor

# web console + API
cp .env.example web/.env.local && cd web && npm install && npm run dev

# Android app
cd app && npm install && echo "EXPO_PUBLIC_API_BASE_URL=https://<web-url>" > .env && npx expo run:android
```

## How Nazar differs
- **RentAHuman:** a marketplace for human labour where verification is the open problem. Nazar is a *verification protocol*: device-unique verifiers, commit-reveal, stake, attested evidence, reusable Facts.
- **Kavach (ETHGlobal Mumbai):** agents hire workers over x402; no device-level proof or reusable facts.

## Team
TBD

## License
MIT
