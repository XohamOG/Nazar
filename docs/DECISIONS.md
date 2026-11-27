# Decision log

Status: **OPEN** = needs your answer · **DEFAULT** = going with the recommendation unless you object · **DECIDED** = locked.
Blocking decisions (marked ⛔) must be settled before M1/M2 can finish.

| ID | Decision | Options | Recommendation | Status |
|---|---|---|---|---|
| D1 | Demo scenario | Mumbai rental listing · Pharmacy stock · Shop open/closed | **Mumbai rental listing**: web → call owner → verify building nameplate | DECIDED |
| D2 | Team size & roles | Solo · 2 · 3 · 4 | **3 people.** P1 `[R]`: program deploys, scripts, attestor + crank, devnet smoke runs. P2 `[M]`: Android app (critical path: MWA connect+sign first). P3 `[B]/[D]`: Supabase, Firecrawl, ElevenLabs/Twilio, web console, README, video. Names TBD | DECIDED |
| D3 | Devices | Seeker · Android phones · emulator only | **2+ Android phones** (no Seeker): device-token check runs against our devnet mock group; the real SGT group is in config and code | DECIDED |
| D4 | Where the code lives | Public GitHub repo + your local folder · only here | **Public repo `XohamOG/nazar`** (you create it empty; Claude pushes) + local clone in VS Code. Devnet deploys and APK builds run on your machine (devnet RPC is blocked from Claude's workspace) | DECIDED |
| D5 | Cluster | devnet · devnet + mainnet tiny amounts | **devnet** for everything; mainnet only if time remains (stretch) | DEFAULT |
| D6 | Payment token | Circle devnet USDC · our own test mint | **Own 6-decimal test mint ("tUSDC")** created by `scripts/setup-devnet.ts`: unlimited, no faucet risk; README states it plainly. Circle devnet USDC config switch kept | DEFAULT |
| D7 | Program framework | Anchor · Pinocchio · native | **Anchor 0.32.3** with Solana/Agave CLI **2.3.13** (pin these locally: `avm install 0.32.3 && avm use 0.32.3`) | DECIDED |
| D8 | Mobile framework | Expo/React Native (Solana Mobile template) · Kotlin | **Expo RN template**: MWA comes pre-wired, and you can share TS types with the web | DEFAULT |
| D9 | Server runtime | Next.js API routes (Vercel) · Supabase Edge Functions | **Next.js API routes**: one deploy gives both the live demo link and the API; Node SDKs for Solana/Firecrawl/ElevenLabs | DEFAULT |
| D10 | Vision model for the attestor | whichever multimodal API key the team already has | Use the key you have; the attestor is one function behind an interface | OPEN (M0 checklist) |
| D11 | Calling | ElevenLabs Agent + Twilio number · ElevenLabs SIP · prerecorded fallback | **ElevenLabs + Twilio** (trial can call verified numbers; a teammate plays the owner). Keep a recorded fallback for the video | DEFAULT |
| D12 | Call language | Hindi · Marathi · English | **Hindi** (Marathi option in the agent prompt) | DEFAULT |
| D13 | Device-token (SGT) check | real check + devnet mock group · off-chain only · skip | **Real on-chain group check, configurable group; devnet uses our mock group; mainnet SGT group in config**. Off-chain SGT check via SIWS + Helius in the app for real Seekers | DEFAULT |
| D14 | Economics (devnet) | — | Stake 1 tUSDC · bounty 0.5 tUSDC/verifier (narrated as ₹49) · max 3 verifiers · quorum 2 · slash 50% of stake · fee 0% · royalty 80% · fact TTL 7 days · read price 0.05 tUSDC | DEFAULT |
| D15 | Pollar ($350 track) | 1-hour spike then decide · skip · commit now | **Spike in M3 only if ahead of schedule.** Pollar's docs list Solana wallets + sponsored transfers, but no Indian payment rails; use = the agent's own wallet funding bounties | DEFAULT (stretch) |
| D16 | x402 on fact reads | stretch · skip | **Stretch**: `read_fact` + bundle endpoint already gives the same demo | DEFAULT |
| D17 | Notifications | in-app realtime + local notification · FCM push | **Realtime + local notification**; FCM is a stretch | DEFAULT |
| D18 | Listing source | real listing site via Firecrawl · our own demo listing page · both | **Both**: try a real listing; keep a hosted demo listing page as a guaranteed fallback and label it in README | DEFAULT |
| D19 | Name | Nazar | Keep **Nazar** (नज़र, "sight/gaze") | DEFAULT |
| D20 | License | MIT · Apache-2.0 | **MIT** (open source is mandatory) | DEFAULT |
| D21 | Live demo hosting | Vercel · other | **Vercel** for `web/` | DEFAULT |
| D22 | Tracks to enter | — | Main, Agentic, Seeker, Firecrawl, ElevenLabs, Supabase, India local; Pollar only if D15 lands | DEFAULT |

## Changelog
- 2026-11-27: initial log created.
- 2026-11-27 22:45 IST: D1–D4 decided (rental listing, 3 people, 2+ Android phones, GitHub + local). D7 pinned to Anchor 0.32.3 / Agave 2.3.13.
