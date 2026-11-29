# Submission (Dev3pack dashboard → Submit project)

What we entered on 29 Nov 2026. Keep this in sync with the dashboard.

## Step 1 · Project
- **Name:** Nazar
- **One-liner (≤120 chars):** AI agents buy verified answers about real places: Seeker-phone verifiers commit-reveal on Solana and get paid in USDC.
- **Partner tracks:** Best App Overall on Solana, Best Agentic App on Solana, Best Seeker Mobile App, Best Solana app using Firecrawl, Best Solana app using Supabase. (Not ElevenLabs: the call rung is built but not connected on the live deployment.)
- **Category:** AI / ML
- **Vibecoded with NoahAI:** No
- **Built:** during the hackathon (first commit 27 Nov 2026)
- **Program address (devnet):** `CQSHq7MXmWPkPRD8ACFh7vkvX4aqm4bKVm6KpSk9Tmm6`
- **Hub:** Online (changed from Mumbai on 29 Nov)
- **Tech stack:** Rust, Anchor, TypeScript, React, Next.js, Solana web3.js, Supabase

### Description (284 words)
AI agents can read the web, but they can't see the street. In Mumbai a rental listing stays up long after the flat is rented, and agents act on that stale data.

Nazar is a pay-per-question oracle for the physical world. An agent asks about a real place (REST or MCP) and Nazar climbs a cost ladder: buy an existing on-chain Fact, read the listing with Firecrawl, call the owner with an ElevenLabs voice agent (built, not connected on the live deployment), and only then send two nearby verifiers with Solana Mobile phones.

Our Anchor program (Rust, devnet) escrows the tUSDC bounty and enforces the trust rules:
- one verifier per device: a Token-2022 device token is claimed once on-chain, plus a 1 tUSDC stake;
- commit-reveal: commit = sha256(question, verifier, answer, photo hash, salt), so answers can't be copied;
- an attestor marks evidence pass or fail after checking the photo hash, capture time, nameplate and GPS, but can't choose the answer;
- payouts to agreeing verifiers, slashing for no-shows and contradictions, refunds to the agent;
- the verified answer becomes an expiring on-chain Fact: the next agent pays 0.05 tUSDC and 80% goes to the verifiers as a royalty.

Verifiers use a native Android app built on Solana Mobile's Expo template: Mobile Wallet Adapter with Sign-In With Solana, device-token registration, camera-only evidence, commit and reveal transactions.

Proof: a full question lifecycle on devnet with Explorer links in the README, 13 Anchor tests, a localnet integration test, and CI that builds the program, the web app and the APK. In the demo video the phone screens are recreated so no real location is shown; the console, Firecrawl step and devnet transactions are real.

### Per-track integration notes
- **Best App Overall** → `programs/nazar/src`: escrow, Token-2022 device-token registration + stake, commit-reveal, attestor pass/fail, pay/slash/refund, expiring Facts with 80% royalty; 13 Anchor tests; devnet lifecycle in the README.
- **Best Agentic App** → `web/lib/ladder.ts`: agents ask over REST (`/api/ask`) or MCP (`/api/mcp`); Solana gives them escrowed payment to strangers, verifiable answers and a shared memory of Facts; Firecrawl LLM extraction and a vision model do work inside the ladder.
- **Best Seeker Mobile App** → `app/components/nazar`: native Expo app from Solana Mobile's `expo-web3js-wallet` template; MWA + SIWS; signs register/commit/reveal; device-token check; camera, location, secure store, notifications. APK: https://github.com/XohamOG/Nazar/releases/tag/apk-latest
- **Firecrawl** → `web/lib/firecrawl.ts`: rung 1, `/v2/scrape` JSON extraction; "rented" answers NO for ≈ ₹0; building name becomes the nameplate to photograph. Live on the console.
- **Supabase** → `supabase/migrations/0001_init.sql`: PostGIS `nearby_questions`, Realtime timeline, private `evidence` bucket, RLS on every table.

## Step 2 · Images
Logo `docs/media/` style (amulet on station-sign yellow), banner `docs/media/banner.png`, screenshots: console home, live question timeline, payout transaction card.

## Step 3 · Links
- **Repo:** https://github.com/XohamOG/Nazar
- **Live:** https://nazar-plum.vercel.app
- **Demo video (2:34):** https://youtu.be/XxXJSd6XZG8 (MP4 copy at https://nazar-plum.vercel.app/nazar-demo.mp4)

## Step 4 · Team
Team "larpers": Soham Patil, Isha Palkar, Veda Patki.

**Status:** submitted, then edited at 11:05 IST on 29 Nov (hub set to online, base "solana" integration note added). Cutoff was 07:00 UTC / 12:30 IST.

## About the demo video
The console steps 1–4 are a real run on the live site (post tx `1kCAu7ek…`). Phone screens are recreated from the app's UI so no real location is shown, and are labeled as such. Verifier steps in the console are replayed using the real devnet transactions from `scripts/smoke-devnet.ts`. The payout and Fact-read cards show numbers read from those transactions.
