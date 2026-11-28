# Milestones

Status at Sat 28 Nov ~03:30 IST: **all code for M1–M4 is written and tested in Claude's workspace**; what's left needs your machines and accounts (devnet deploy, Supabase/Vercel/ElevenLabs setup, APK on phones, live runs, video). Feature freeze **Sun 29 Nov 12:00 IST**. Submit by **Sun 29 Nov 18:00 IST** (the official cutoff is later on the 29th, but don't use the buffer).
Owner tags: `[R]` Rust/program · `[M]` mobile · `[B]` backend/web · `[D]` demo/docs. Assign names once D2 is answered.

---

## M0 — Decisions, accounts, toolchains  ·  Fri 22:30 → Sat 01:00
**Tasks**
- [ ] Answer D1–D4 (and D10) in `DECISIONS.md`.
- [ ] `[D]` Create public GitHub repo `nazar` (MIT), push this skeleton.
- [ ] `[R]` Install: Rust (stable), Solana CLI (Agave), `avm` + Anchor latest, Node 20+. `solana config set -u devnet`; `solana-keygen new -o .keys/deployer.json`; airdrop devnet SOL (faucet.solana.com).
- [ ] `[M]` Android Studio + SDK + a device with USB debugging; Expo account; open the Solana Mobile Expo template; install a wallet on test phones (Seed Vault on Seeker, or Phantom/Solflare; "Fake Wallet" app for emulator).
- [ ] `[B]` Accounts + keys into `.env.local`: Supabase project, Firecrawl API key, ElevenLabs (claim hackathon credits via their Discord), Twilio trial number (verify the teammate phone that plays "owner"), vision model key (D10), Helius (free) for mainnet SGT lookups.
- [ ] `[D]` Pick the demo building + listing (D18), and the teammate who plays the owner.

**Done when:** every key in `.env.example` has a value locally; `anchor --version`, `solana balance` (≥ 2 SOL devnet) and `npx expo run:android` (template app on a phone) all work.

---

## M1 — Program on devnet  ·  Sat 01:00 → Sat 13:00  `[R]`
**Tasks**
- [x] Implement accounts + instructions from `PROGRAM_SPEC.md` §1–4. *(done 27 Nov)*
- [x] Tests 1–13 from `PROGRAM_SPEC.md` §7 pass on localnet. *(13/13)*
- [x] `scripts/setup-devnet.ts`: tUSDC mint, mock device-token group, device tokens + funds for test phones, config. *(verified on localnet)*
- [ ] **P1:** deploy to devnet per `docs/RUNBOOK_DEVNET.md`; put Program ID in README; IDL copied into `web/` and `app/` when they're scaffolded.
- [x] `scripts/smoke-devnet.ts`: full lifecycle with 2 script verifiers (verified on localnet). **P1:** run on devnet → paste links into README.

**Done when:** smoke script prints Explorer links for post → 2 commits → 2 reveals → 2 attests → resolve → read_fact, all on devnet.

---

## M2 — Verifier app (APK)  ·  Sat 09:00 → Sat 23:00  `[M]`
**Tasks**
- [x] From the Solana Mobile Expo template (`expo-web3js-wallet`, SDK 58): MWA connect + Sign-In With Solana. **P2: verify on a real phone first.**
- [x] Verifier tab: device-token lookup → `register_verifier` tx (stake). *(builder verified on localnet)*
- [x] Jobs tab: `/api/questions/nearby` (PostGIS) polled every 8 s; local notification + haptic on new job.
- [x] Job screen: expo-camera (no gallery), expo-location, sha256, evidence JSON, salt in expo-secure-store, wallet-signed upload, `commit_answer` tx.
- [x] Reveal button when the phase opens → `reveal_answer` tx → outcome (paid / slashed / unresolved).
- [x] Verifier stats (stake, reputation, jobs, slashes) + Wallet tab from the template.
- [ ] **P2:** release APK (`docs/RUNBOOK_APP.md` §5), install on a fresh phone, connect + sign works.

**Done when:** a phone that has never run the app installs the APK, connects a wallet, signs, registers, and can commit + reveal on a devnet question created by the smoke script.

---

## M3 — Backend ladder  ·  Sat 09:00 → Sat 22:00  `[B]`
**Tasks**
- [x] `supabase/migrations/0001_init.sql` *(validated on Postgres 16 + PostGIS, idempotent)*. **P3:** run it in Supabase.
- [x] `POST /api/ask`: Fact reuse → Firecrawl JSON extraction → stop / escalate.
- [x] ElevenLabs outbound call + HMAC webhook + polling fallback. **P3:** create the agent per `docs/ELEVENLABS_AGENT.md`.
- [x] `post_question` from the agent wallet → question row with geography → timeline.
- [x] `POST /api/evidence/upload` with wallet-signature auth (replaces signed URLs).
- [x] Attestor (ARCHITECTURE §7) → `attest_evidence` txs.
- [x] Resolve + `record_fact` + Fact mirror/bundle, driven by `tick` (ARCHITECTURE §6).
- [ ] *(Stretch, if ahead)* Pollar spike: agent wallet funding bounties.

**Done when:** `POST /api/ask` with the demo listing runs web → call → posts an on-chain question that appears on both phones, and after their reveals the attestor + crank resolve it automatically.

---

## M4 — Agent console  ·  Sat 14:00 → Sun 02:00  `[B]`/`[D]`
**Tasks**
- [x] Console: ask form, live timeline (Realtime + tick polling) with call transcript, OSM map + radius, counters, countdowns, Explorer links, answer card.
- [x] Fact explorer: **Buy evidence as Agent B** → `read_fact` → photos + on-chain hash check.
- [ ] **P3:** deploy to Vercel (`docs/RUNBOOK_SERVER.md` §4) = live demo link.

**Done when:** a judge opening the Vercel link can watch a recorded/real question timeline and buy a fact's evidence on devnet.

---

## M5 — End-to-end on devnet  ·  Sun 08:00 → Sun 12:00 (freeze)  `[all]`
- [ ] 3 full live runs at the real building with 2 phones; fix the top 3 bugs only.
- [ ] Copy the best run's tx links into README "On-chain proof".
- [ ] Second agent reads the Fact → royalty split tx recorded.

## M6 — Submission  ·  Sun 12:00 → 18:00  `[D]`
- [ ] README final: one-liner, problem, mermaid, why Solana, mechanism, sponsor integrations with file paths, threat model summary, **what's real vs mocked**, program ID, tx links, run steps, differences vs RentAHuman/Kavach.
- [ ] Demo video **< 3:00** (main), plus a **≤ 2:00** cut if entering Pollar. Show the APK wallet flow on a phone.
- [ ] Attach APK to a GitHub Release; link it.
- [x] Submit on the dashboard: name, one-liner, category, **program address**, hub = Mumbai, description, images, video, repo, live link, team. Tracks per D32. Form text in `docs/SUBMISSION.md`.
- [x] Demo video (2:34) per D31: `web/public/nazar-demo.mp4`, served at https://nazar-plum.vercel.app/nazar-demo.mp4
- [ ] Final check: run `docs/PRIZE_TRACKS.md` checklist line by line.

---

## Cut list (cut from the top when behind; never cut what's below the line)
1. x402 wrapper (D16)
2. Pollar (D15)
3. FCM push (local notifications are enough)
4. Earnings/history screen
5. Map on the console (keep a plain list)
6. Third verifier slot / slashing UI (program logic stays)
7. Live call in the video → use the recorded call
---
**Never cut:** devnet program + tests · APK with working MWA connect+sign · commit-reveal on two phones · README with program ID and tx links · video under 3 min.
