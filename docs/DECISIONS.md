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
| D10 | Vision model for the attestor | Gemini · Anthropic · OpenAI | All three are implemented (`web/lib/vision.ts`); set `VISION_PROVIDER` to whichever key you have. Without one, the attestor still checks hashes, GPS and time and says vision was skipped | DECIDED |
| D11 | Calling | ElevenLabs Agent + Twilio number · ElevenLabs SIP · prerecorded fallback | **ElevenLabs + Twilio** (trial can call verified numbers; a teammate plays the owner). Keep a recorded fallback for the video | DEFAULT |
| D12 | Call language | Hindi · Marathi · English | **Hindi** (Marathi option in the agent prompt) | DEFAULT |
| D13 | Device-token (SGT) check | real check + devnet mock group · off-chain only · skip | **Real on-chain group check, configurable group; devnet uses our mock group; mainnet SGT group in config**. Off-chain SGT check via SIWS + Helius in the app for real Seekers | DEFAULT |
| D14 | Economics (devnet) | — | Stake 1 tUSDC · bounty 0.5 tUSDC/verifier (narrated as ₹49) · max 3 verifiers · quorum 2 · slash 50% of stake · fee 0% · royalty 80% · fact TTL 7 days · read price 0.05 tUSDC | DEFAULT |
| D15 | Pollar ($350 track) | 1-hour spike then decide · skip · commit now | **Spike in M3 only if ahead of schedule.** Pollar's docs list Solana wallets + sponsored transfers, but no Indian payment rails; use = the agent's own wallet funding bounties | DEFAULT (stretch) |
| D16 | x402 on fact reads | stretch · skip | **Stretch**: `read_fact` + bundle endpoint already gives the same demo | DEFAULT |
| D17 | Notifications | in-app polling + local notification · FCM push | **Polling + local notification + haptics** (expo-notifications, no FCM setup needed); FCM is a stretch | DECIDED |
| D18 | Listing source | real listing site via Firecrawl · our own demo listing page · both | **Both**: try a real listing; keep a hosted demo listing page as a guaranteed fallback and label it in README | DEFAULT |
| D19 | Name | Nazar | Keep **Nazar** (नज़र, "sight/gaze") | DEFAULT |
| D20 | License | MIT · Apache-2.0 | **MIT** (open source is mandatory) | DEFAULT |
| D21 | Live demo hosting | Vercel · other | **Vercel** for `web/` | DEFAULT |
| D22 | Tracks to enter | — | Main, Agentic, Seeker, Firecrawl, ElevenLabs, Supabase, India local; Pollar only if D15 lands | DEFAULT |

| D23 | App configuration | bake program ID into APK · fetch from server | **App fetches `/api/config`**; the APK only needs `EXPO_PUBLIC_API_BASE_URL`, so a program redeploy doesn't need a new APK | DECIDED |
| D24 | Driving the ladder | cron · queue · client-driven tick | **Idempotent `POST /api/tick` with a Postgres row lock**, called by open consoles and by the app after each commit/reveal (Vercel functions are short-lived; Hobby cron is daily) | DECIDED |
| D25 | Evidence upload auth | Supabase signed URLs · wallet-signed upload | **Wallet-signed upload through the server** (one signature per job, which also shows the MWA sign flow) | DECIDED |
| D26 | Who gets called | any scraped number · requester-typed or demo number | **Only the number the requester types or `DEMO_OWNER_PHONE`**; scraped numbers need `ALLOW_LISTING_CALLS=true` | DECIDED |
| D27 | Android template | old `solana-mobile-expo-template` (Expo 52) · current `solana-mobile/templates` → `expo-web3js-wallet` (Expo 58, @wallet-ui) | **Current template** | DECIDED |
| D28 | Program binary target | Anchor 0.32.3 default (SBPF v3, platform-tools v1.51.1) · SBPF v0 + platform-tools v1.48 | **SBPF v0 + v1.48** via `npm run build:program`: the Anchor default binary is refused by the Agave 2.3.13 validator (CI failed with "Program is not deployed"); v0 runs on every cluster. If devnet ever refuses v0, rebuild with `--arch v3 --tools-version v1.48` (also passes the 13 tests locally) | DECIDED |
| D29 | Where the devnet deploy runs | a teammate's Linux PC · WSL on Windows · GitHub Actions | **GitHub Actions (`.github/workflows/devnet.yml`)**: runners can reach devnet; keys are generated in CI and committed only as an AES-256 encrypted backup (`devnet/keys.tar.gz.enc`, passphrase in the `NAZAR_KEYS_PASSPHRASE` secret); server keys go to Vercel through its API (`VERCEL_TOKEN`), never through chat or logs. Start it by changing `.github/devnet-run` | DECIDED |
| D30 | Console visual direction | dark navy glass cards (first build) · light, quiet, one bold element | **Light and quiet, with a Mumbai railway station sign (yellow, Devanagari + Latin) as the hero**, the ladder drawn as a train route, Hind typeface, plain-language copy | DECIDED |
| D31 | Demo video | screen-record phones at a real building · recreate phone screens from the app UI | **Real console run on the live site for the web/escrow steps; phone screens recreated from the app UI (labeled) so no team member's location is shown; verifier steps replayed with the real devnet smoke-run transactions.** A phone screen recording can be added in a v2 video | DECIDED |
| D32 | Tracks entered | all sponsor tracks · only those that run live | **Overall, Agentic, Seeker, Firecrawl, Supabase.** ElevenLabs is built but not connected on the live deployment, so we did not enter it | DECIDED |

## Changelog
- 2026-11-27: initial log created.
- 2026-11-29 02:30 IST: D29 (deploy from GitHub Actions) and D30 (console redesign) added.
- 2026-11-28 20:05 IST: D28 added (pinned SBPF v0 build after the CI program-test failure).
- 2026-11-28 03:30 IST: D10, D17 decided; D23–D27 added while building M2–M4.
- 2026-11-27 22:45 IST: D1–D4 decided (rental listing, 3 people, 2+ Android phones, GitHub + local). D7 pinned to Anchor 0.32.3 / Agave 2.3.13.
