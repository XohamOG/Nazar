# Prize tracks & requirement checklists

Source: Dev3pack dashboard → Tracks & Prizes (read 27 Nov 2026). Projects compete in the main Solana track by default and opt into partner tracks they actually use; judges check qualification.

## Solana — Best App Overall ($5,000: 2,500 / 1,500 / 1,000 USDC)
- [ ] Project name + short description
- [ ] **Unique Solana program written in Rust** (Anchor OK), **deployed at least to devnet**
- [ ] **Program deployment address(es) in README**
- [ ] Public GitHub repo with README + setup instructions
- [ ] Demo video **under 3 min** + **live demo link**
- [ ] Bonus: consistent, considerable use of Solana libraries/SDKs (web3.js/kit, Anchor TS client, MWA, SPL Token-2022 extension parsing)

### Best Agentic App on Solana ($250)
Brief: "AI and Solana each do real work… use Solana to give AI systems something they can't get elsewhere, like payments, ownership, verifiability or coordination." Nazar's pitch hits **payments + verifiability + coordination** in one line; say that explicitly.

### Best DeFi App on Solana ($250): not our target.

## Solana Mobile — Best Seeker Mobile App (Seeker phone per member, top 3 teams)
- [ ] **Native Android app** (Expo / React Native / Kotlin from the templates). Web apps, PWAs and wrapped web apps are rejected.
- [ ] **Working wallet flow via Mobile Wallet Adapter (or Seeker Connect)**: judges install the APK and run connect + sign themselves
- [ ] Public repo, **installable APK**, short demo video showing the wallet flow on a Seeker, Android device or emulator with Fake Wallet
- [ ] Works against devnet or mainnet
- [ ] Bonus: Seeker-specific features (**Seeker Genesis Token**, SKR), dApp Store-ready
- [ ] Don't: claim integrations that aren't in the code ("Uses MWA" in a README doesn't count; only a working flow does)
Pitch angle: their own idea list starts with "DePIN and sensor apps that collect or verify real-world data from the phone". Use camera, location and notifications.

## Firecrawl — Best Solana app using Firecrawl (3 months Growth plan per member)
- [ ] Integrate Firecrawl and/or Firecrawl Alexandria into the product. Nazar: rung 1 scrapes the listing URL into structured JSON (`web/lib/firecrawl.ts`).

## ElevenLabs — Best Solana app built with ElevenLabs (3 months Scale per member)
- [ ] Use ElevenLabs (Agents path). Nazar: rung 2 is an ElevenLabs Agent placing an outbound Hindi call with data-collection fields (`web/lib/elevenlabs.ts`, `web/app/api/elevenlabs/webhook`).

## Supabase — Best Solana app using Supabase (credits)
- [ ] Use Supabase. Nazar: Postgres + PostGIS dispatch, Realtime timeline, private Storage for evidence (`supabase/migrations`).

## Pollar — Best Solana app powered by Pollar ($350 / $150), only if D15 lands
- [ ] Project name + short description, public repo
- [ ] README explaining the product idea, user flow and **how Pollar is integrated**
- [ ] Demo video **2 minutes max**

## Byte — gaming track: not entering.

## Dev3pack India — Local Track ($500, top 1)
- [ ] Submit with hub = Mumbai/India; lead with the Mumbai story.

## Submission form fields (dashboard → Submit project)
1. Project: name, one-liner, category, **contract address**, hub, description
2. Images
3. Links: demo video, repo, live link
4. Team
5. Review + submit (editable until the deadline)
