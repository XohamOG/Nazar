# Nazar 👁️ (नज़र)
### Verified answers about the physical world, for AI agents: committed by phones that can't copy each other, paid in USDC on Solana.

> **One-liner:** Commit-reveal attestations from one-device-one-verifier Seeker phones, paid in USDC on Solana, so AI agents can buy verified answers about the physical world.

Built at the **Dev3pack Global Hackathon** (27–29 Nov 2026) · Mumbai build station
Tracks: Best App Overall on Solana · Best Agentic App · Best Seeker Mobile App · Firecrawl · ElevenLabs · Supabase · Dev3pack India

| | |
|---|---|
| **Program ID (devnet)** | `TBD after M1 deploy` |
| **Live agent console** | `TBD (Vercel)` |
| **Android APK** | `TBD (GitHub Release)` |
| **Demo video (< 3 min)** | `TBD` |
| **On-chain proof** | see [below](#on-chain-proof) |

---

## The problem
AI agents can read the web, but they can't see the street. In Mumbai a rental listing stays up after the flat is rented, a shop listed as open is shut, a pharmacy "in stock" online is out on the shelf. Paying humans to check exists, but nobody trusts the answers: *did they actually go, and are they telling the truth?*

**Nazar sells verified facts, not labour.**

## How it works
```mermaid
flowchart LR
  Q[Agent asks a question<br/>+ listing URL] --> W{Rung 1: Web<br/>Firecrawl}
  W -- answered --> R[Answer]
  W -- unclear --> C{Rung 2: Call<br/>ElevenLabs agent, Hindi}
  C --> H[Rung 3: Humans<br/>USDC bounty escrowed on Solana]
  H --> V1[Seeker phone #1<br/>commit hash]
  H --> V2[Seeker phone #2<br/>commit hash]
  V1 & V2 --> RV[Reveal + attest<br/>GPS + nameplate check]
  RV --> P[Program pays agreeing verifiers<br/>writes a 7-day Fact]
  P --> F[Later agents read the Fact<br/>80% royalty to verifiers]
```

1. **Web (≈ free):** Firecrawl turns the listing into structured data. If the page already answers, stop.
2. **Call (cents):** an ElevenLabs voice agent phones the owner in Hindi and returns structured fields.
3. **Humans (a small bounty):** the agent escrows USDC on-chain; two nearby verifiers photograph the building nameplate in-app, **commit** a hash, then **reveal**. They're paid only if their attested answers agree.
4. **Reuse:** the result is an on-chain **Fact** with an expiry. The next agent pays a small fee for the evidence bundle, and 80% goes back to the original verifiers.

## The mechanism (why it's hard to fake)
- **One device, one verifier:** registration requires a Token-2022 device token in the Seeker Genesis Token group; a `SgtClaim` PDA per token mint means moving the token to a new wallet doesn't let you register twice.
- **No copying:** `commitment = sha256(question ‖ verifier_pubkey ‖ answer ‖ evidence_hash ‖ salt)`. Copying another verifier's hash fails at reveal; photos stay in a private bucket until reveals close.
- **Evidence, not vibes:** in-app capture only; GPS and timestamp inside the evidence hash; the attestor checks distance and reads the nameplate against the listing.
- **Skin in the game:** verifiers stake; non-revealers, contradicting answers and failed evidence are slashed.

Full details: [`docs/PROGRAM_SPEC.md`](docs/PROGRAM_SPEC.md) · [`docs/THREAT_MODEL.md`](docs/THREAT_MODEL.md)

## Why Solana
- **Micro-bounties only work with sub-cent fees:** a ₹49 job can't pay ₹100 in gas.
- **Seeker Genesis Token** gives one-device identity without KYC.
- **Mobile Wallet Adapter + Seed Vault:** every commit is signed on the device that took the photo.
- Escrow, slashing, royalties and the Fact registry are one composable program any agent can call.

## Sponsor integrations
| Sponsor | What it does in Nazar | Code |
|---|---|---|
| **Firecrawl** | Rung 1: scrapes the listing into JSON (building, locality, availability, contact) | `web/lib/firecrawl.ts` *(M3)* |
| **ElevenLabs** | Rung 2: Agents outbound call in Hindi with data-collection fields + post-call webhook | `web/lib/elevenlabs.ts`, `web/app/api/elevenlabs/webhook` *(M3)* |
| **Supabase** | PostGIS dispatch of nearby jobs, Realtime ladder timeline, private evidence Storage | `supabase/migrations/` *(M3)* |
| **Solana Mobile** | Native Expo app, MWA connect/sign, SIWS, device-token check, camera + GPS | `app/` *(M2)* |

## Threat model (summary)
Sybil → one registration per device token. Copying → key-bound commit-reveal. Collusion → independent evidence checks + stake + reputation. GPS spoofing → in-app capture + nameplate check (Key Attestation on the roadmap). Single attestor → can only mark Passed/Failed, can't move funds; multi-attestor on the roadmap. See [`docs/THREAT_MODEL.md`](docs/THREAT_MODEL.md).

## What's real vs mocked
*(Kept honest; updated as we build.)*
| Part | Status |
|---|---|
| Nazar program | Real Anchor program, **13/13 tests passing** (`tests/nazar.ts`); devnet deploy: TBD |
| Payment token | Devnet test mint `tUSDC` (6 decimals), not Circle USDC |
| Device-token check | Real Token-2022 group check in the program; **devnet uses a mock group we created** (SGT only exists on mainnet); mainnet SGT group in config |
| Attestor | Single server key (MVP); multi-attestor is roadmap |
| Listing | TBD (real listing or our labeled demo listing page) |

## On-chain proof
*(Filled by `npx tsx scripts/smoke-devnet.ts` after the devnet deploy: Explorer links for register → post → commit ×2 → reveal ×2 → attest ×2 → resolve → record_fact → read_fact.)*

## Run it locally
```bash
# 1. program
anchor build && anchor test
anchor deploy --provider.cluster devnet
npx tsx scripts/setup-devnet.ts --verifier <PHONE_PUBKEY>   # tUSDC mint, mock device group, config, fund phones
npx tsx scripts/smoke-devnet.ts        # full lifecycle, prints Explorer links

# 2. database
supabase db push                       # applies supabase/migrations

# 3. web console + API
cp .env.example web/.env.local         # fill values
cd web && npm i && npm run dev

# 4. verifier app (Android)
cd app && npm i && npx expo run:android
```

## How Nazar differs
- **RentAHuman:** a marketplace for human labour; verification is the open problem. Nazar is a *verification protocol*: device-unique verifiers, commit-reveal, stake, attested evidence, reusable Facts.
- **Kavach (ETHGlobal Mumbai):** agents hire workers over x402; no device-level proof or reusable facts.

## Repo layout
`programs/nazar` (Anchor) · `tests/` · `app/` (Expo verifier app) · `web/` (Next.js console + API) · `supabase/` · `scripts/` · `docs/`

## Team
TBD

## License
MIT
