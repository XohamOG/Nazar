# Submission text (Dev3pack dashboard → Submit project)

Fill the `TBD` values once they exist. Everything else is ready to paste.

## Step 1 · Project
**Name:** Nazar

**One-liner:**
Commit-reveal attestations from one-device-one-verifier Seeker phones, paid in USDC on Solana, so AI agents can buy verified answers about the physical world.

**Category:** Agentic / AI (also: Mobile, DePIN)

**Contract address (devnet):** `CQSHq7MXmWPkPRD8ACFh7vkvX4aqm4bKVm6KpSk9Tmm6`

**Hub:** Mumbai, India

**Description:**
AI agents can read the web, but they can't see the street. In Mumbai a rental listing stays up after the flat is rented, and agents act on that stale data. Paying humans to check exists, but nobody trusts the answers.

Nazar sells verified facts, not labour. An agent asks a question about a real place and Nazar climbs a cost ladder: an existing on-chain Fact, then Firecrawl reading the listing, then an ElevenLabs voice agent calling the owner in Hindi, and only then two nearby human verifiers on Solana Mobile phones.

The Solana program (Rust/Anchor) escrows the bounty and runs the trust mechanism:
- one verifier per physical device (Token-2022 device token in the Seeker Genesis Token group, one SgtClaim PDA per token);
- commit-reveal bound to each verifier's key, so nobody can copy another's answer;
- an attestor that can only mark evidence pass/fail after checking the photo hash, GPS distance, capture time and the building nameplate;
- automatic payouts to agreeing verifiers, stake slashing for no-shows and contradictions, refunds;
- an expiring on-chain Fact that later agents buy, with 80% of the price paid to the original verifiers as a royalty.

Agents use Nazar through the web console, a REST API or an MCP server. Verifiers use a native Android app built on Solana Mobile's Expo template: MWA connect + Sign-In With Solana, device-token registration, camera-only evidence, commit and reveal transactions.

Verified: 13 Anchor tests, an app↔server↔program integration test on a local validator, CI on every push (program tests, web build, cloud APK build).

## Step 2 · Images (suggested)
1. Console timeline of a resolved question (web → call transcript → Solana → payouts → Fact).
2. Android app: job screen with the nameplate capture + commit button.
3. Architecture diagram (README mermaid, screenshotted).
4. Explorer view of the resolve transaction showing both payouts.

## Step 3 · Links
- **Demo video (< 3 min):** `TBD`
- **Repo:** https://github.com/XohamOG/Nazar
- **Live link:** https://nazar-plum.vercel.app

## Step 4 · Team
`TBD: names`

## Track notes (if the form asks per track)
- **Best App Overall on Solana:** Rust/Anchor program on devnet (`programs/nazar`), address above; README has setup steps and on-chain proof links.
- **Best Agentic App:** Solana gives AI agents payments (USDC escrow, royalties), verifiability (commit-reveal + attested evidence + on-chain Facts) and coordination (two independent device-unique verifiers). Agents call it via MCP (`/api/mcp`).
- **Best Seeker Mobile App:** native Expo app from Solana Mobile's `expo-web3js-wallet` template; MWA connect + SIWS; camera, GPS, notifications; device-token (Seeker Genesis Token group) registration. APK: https://github.com/XohamOG/Nazar/releases/tag/apk-latest
- **Firecrawl:** rung 1, `/v2/scrape` JSON extraction of the listing (`web/lib/firecrawl.ts`).
- **ElevenLabs:** rung 2, Agents outbound call in Hindi with data collection + HMAC webhook (`web/lib/elevenlabs.ts`).
- **Supabase:** PostGIS job dispatch, Realtime timeline, private evidence storage, RLS (`supabase/migrations/0001_init.sql`).
- **Dev3pack India local track:** built at the Mumbai station for a Mumbai problem.
