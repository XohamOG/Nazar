# CLAUDE.md — context for any AI session working on Nazar

Read this first. Then read `docs/DECISIONS.md` (what's decided) and `docs/MILESTONES.md` (what's next).

**On the team's Linux PC doing the one-time devnet setup?** Follow `docs/LINUX_SETUP_AGENT.md` end to end.

## What Nazar is (one paragraph)
Nazar is a pay-per-question oracle for AI agents. It answers questions about the physical world, like "Is flat 302 in Shanti Niwas still available, and does the building match the listing photos?" An agent asks; Nazar climbs a cost ladder: **web** (Firecrawl reads the listing), then **voice call** (an ElevenLabs agent phones the owner in Hindi), then **humans** (two nearby verifiers on Solana Mobile phones). The verifiers commit hidden answers + photo hashes on-chain, reveal after both commit, and get paid in USDC by a Solana program only if their answers agree and their evidence passes checks. The verified answer becomes an on-chain **Fact** with an expiry; later agents pay a small fee to read it, and most of that fee goes to the original verifiers as a royalty.

One-liner for submissions (keep under ~25 words, mechanism first):
> Commit-reveal attestations from one-device-one-verifier Seeker phones, paid in USDC on Solana, so AI agents can buy verified answers about the physical world.

## Hackathon facts (do not lose these)
- Event: **Dev3pack Global Hackathon**, 27–29 Nov 2026, hybrid; we're at the **Mumbai** build station.
- **Hard deadline: Sunday 29 Nov 2026** (exact UTC hour shown in the dashboard). Our internal deadline: **Sun 29 Nov, 18:00 IST**, feature freeze **12:00 IST**.
- Dashboard: https://app.dev3pack.xyz/hackathon/member/dashboard/prizes
- Must be on Solana and **open source** (MIT). Teams up to 4.
- Full requirement checklists per track: `docs/PRIZE_TRACKS.md`. The ones that disqualify you if missed:
  - **Main ($5k):** unique Solana program in **Rust**, deployed **at least to devnet**, program address in README, public repo with setup steps, demo video **under 3 min** + **live demo link**.
  - **Seeker ($500/member in phones):** **native Android app** (Expo/React Native/Kotlin). Web apps/PWAs/wrapped web apps are rejected. Judges **install the APK** and run the **Mobile Wallet Adapter connect + sign flow themselves**. Claimed integrations not in the code don't count.
  - **Pollar (optional):** video **2 min max**, README explains Pollar integration.

## Repo layout (target)
```
nazar/
├─ CLAUDE.md                 ← you are here
├─ README.md                 ← submission-facing; judges (and AI screeners) read this
├─ docs/
│  ├─ PRD.md                 ← problem, users, flows, scope
│  ├─ ARCHITECTURE.md        ← components, sequence, data model, env vars
│  ├─ PROGRAM_SPEC.md        ← Anchor accounts/instructions/state machine/tests
│  ├─ THREAT_MODEL.md        ← sybil, copying, collusion, spoofing, oracle trust
│  ├─ DECISIONS.md           ← decision log (status + rationale)
│  ├─ MILESTONES.md          ← M0–M6 with acceptance criteria + cut list
│  ├─ PRIZE_TRACKS.md        ← per-track requirement checklists
│  └─ DEMO_SCRIPT.md         ← 3-min and 2-min video scripts, shot list
├─ programs/nazar/           ← Anchor program (Rust)
├─ tests/                    ← program tests (TypeScript, anchor test)
├─ app/                      ← Expo SDK 58 verifier app (Solana Mobile `expo-web3js-wallet` template, @wallet-ui MWA)
│  ├─ components/nazar/      ← jobs, job (capture/commit/reveal), verifier registration, theme
│  └─ utils/nazar-*.ts       ← program ix builders, hashing (must match web/lib/shared.ts), API client, secure secrets
├─ web/                      ← Next.js 16 console + API
│  ├─ lib/ladder.ts          ← the cost ladder + tick state machine
│  ├─ lib/chain.ts           ← Anchor client (agent, attestor, reader wallets)
│  ├─ lib/{firecrawl,elevenlabs,vision,supabase,shared}.ts
│  └─ app/api/*              ← ask, tick, questions, evidence, elevenlabs webhook, facts, config, verifiers
├─ supabase/migrations/      ← Postgres + PostGIS schema, RLS, RPCs (validated locally)
└─ scripts/                  ← setup-devnet, smoke-devnet, integration-local, sync-idl.sh
```

## Stack (defaults; see DECISIONS.md for status)
- Program: Rust + **Anchor** (latest stable via `avm`), SPL Token / Token-2022 for SGT check, devnet.
- Verifier app: **Expo / React Native** from the Solana Mobile template, **Mobile Wallet Adapter**, Sign-In-With-Solana, expo-camera, expo-location, expo-secure-store.
- Agent console + server: **Next.js** (App Router, TypeScript) on Vercel; API routes host the orchestrator, attestor, ElevenLabs webhook and resolve crank.
- Data: **Supabase** Postgres + PostGIS (nearby jobs), Realtime (live ladder timeline + job feed), Storage (private `evidence` bucket).
- Web step: **Firecrawl** `/scrape` with JSON-schema extraction (`/extract` if needed).
- Call step: **ElevenLabs Agents** outbound call via Twilio number (`POST /v1/convai/twilio/outbound-call`), post-call webhook with data-collection fields.
- Attestor vision check: one multimodal LLM API (see D10).

## Conventions
- TypeScript strict everywhere. Shared types in `web/lib/types.ts`, mirrored in app.
- Program errors: `NazarError::<PascalCase>`; every state change emits an event.
- Every on-chain write that matters for the demo must be **reproducible from a script** in `scripts/` (judges and AI screeners value real tx links).
- Secrets only in `.env.local` files (gitignored). Never commit keypairs. `scripts/` generate devnet keypairs into `.keys/` (gitignored).
- Keep README's **"What's real vs mocked"** section truthful and updated whenever something is stubbed.

## Commands (fill in as they become real)
```bash
# program (Anchor 0.32.3, Agave 2.3.13) — see docs/RUNBOOK_DEVNET.md
npm test                               # = npm run build:program + anchor test --skip-build (13 tests)
anchor keys sync && npm run build:program   # first time on a new machine
anchor deploy --provider.cluster devnet
# devnet from CI (no local toolchain needed): edit .github/devnet-run and push → workflow "Devnet deploy"
#   waits for SOL on the deployer, deploys, runs setup + smoke, syncs Vercel env, commits proof links
# scripts (SOLANA_RPC_URL defaults to devnet)
npx tsx scripts/setup-devnet.ts --verifier <PHONE_PUBKEY>
npx tsx scripts/smoke-devnet.ts        # full lifecycle → Explorer links for README
./scripts/sync-idl.sh                  # after any program change: copy IDL/types into web/
SOLANA_RPC_URL=http://127.0.0.1:8899 npx tsx scripts/integration-local.ts   # app ↔ server ↔ program on localnet
# web
cd web && npm run dev                  # needs web/.env.local (see .env.example)
npx tsx web/scripts/unit.ts            # webhook HMAC, call parsing, nameplate matching
# app
cd app && npx tsc --noEmit && npx expo run:android
```

## Gotchas learned so far
- **Never run bare `anchor build`.** Anchor CLI 0.32.3 defaults to `--arch v3 --tools-version v1.51.1`, which the Agave 2.3.13 validator rejects ("Program is not deployed" / "Unsupported program id"). Use `npm run build:program` (`--tools-version v1.48 --arch v0`), and `anchor test --skip-build` after it.
- Platform-tools Rust is 1.84: `Cargo.lock` pins `blake3 = 1.8.2` (newer pulls an edition-2024 crate). Keep the lockfile committed; don't `cargo update` blindly.
- The local validator's clock can lag wall time: wait on `getBlockTime`, not `Date.now()` (see `smoke-devnet.ts`).
- Token-2022 group setup needs `confirmed` commitment between steps (see `scripts/lib/nazar.ts`).
- Resolve needs **every** commitment in `remaining_accounts` as `[commitment, verifier PDA, payee ATA, stake vault]`; `resolveRemainingAccounts()` builds it.

- Hashing rules live in three places that must stay identical: `programs/nazar/src/instructions/commit.rs`, `web/lib/shared.ts`, `app/utils/nazar-crypto.ts` (+ `scripts/lib/nazar.ts`). `integration-local.ts` fails if they drift.
- `expo install` needs Expo's API; if it's blocked, pin versions from `node_modules/expo/bundledNativeModules.json`.
- The app's instruction builders hard-code discriminators/account order from the IDL; re-check `app/utils/nazar-program.ts` if instruction accounts change.

## When working on this repo
- Check `docs/MILESTONES.md` for the current milestone; do the smallest thing that satisfies its acceptance criteria.
- Respect the **cut list** in MILESTONES.md when time is short; never cut the APK wallet flow or the devnet program deploy.
- Update `docs/DECISIONS.md` when a decision changes, and README's proof links when new devnet txs exist.
