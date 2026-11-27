# Nazar — Product Requirements

## 1. Problem
AI agents can read the web, but the web is a stale, sometimes fake picture of the physical world.
- **Mumbai flat hunting:** listings stay up after the flat is rented; photos are recycled; you travel 60–90 minutes to find out.
- **Local commerce:** "open now" on a listing isn't proof the shop is open; "in stock" online isn't proof the pharmacy shelf has it.
- Agents that act on stale facts waste their users' money and time.

"Agents hiring humans" already exists (RentAHuman), but the open problem is **trust in the answer**: did the human actually go, and are they telling the truth? Nazar sells **verified facts**, not labour.

## 2. Users
| User | What they want | How they touch Nazar |
|---|---|---|
| **Requester agent** (and the human behind it) | A trustworthy answer about a real place, fast and cheap | Agent console (web) or API; pays a USDC bounty |
| **Verifier** | Small, quick paid tasks near them | Android app on a Seeker/Android phone |
| **Fact consumer** (later agents) | The same answer without paying a full bounty | Reads an on-chain Fact, pays a small royalty for the evidence bundle |

## 3. Core flow (the demo path)
1. Requester pastes a rental listing URL and asks: *"Is this flat still available, and is the building real?"*
2. **Rung 1, web:** Firecrawl extracts listing fields (building name, locality, rent, posted date, availability text, contact). If the page already answers (e.g., "Rented out"), stop: answer for ~₹0.
3. **Rung 2, call:** ElevenLabs agent calls the owner/broker number in Hindi: "Is the flat still available? What's the building name?" Data-collection fields return `available`, `building_name`, `notes`.
4. **Rung 3, humans (trust but verify):** the agent posts an on-chain question with a bounty (e.g., 0.5 test-USDC per verifier, 2 needed). Nearby verifiers get notified.
5. Each verifier walks to the building, takes an in-app photo of the **nameplate/gate**, picks an answer (Building matches: YES / NO / CAN'T TELL), and **commits** `hash(answer + evidence + salt + their key)` on-chain.
6. When both commits are in, verifiers **reveal**. The attestor checks each photo (hash matches, GPS within radius, nameplate text matches the listing's building name) and records pass/fail on-chain.
7. Anyone cranks **resolve**: if 2 attested reveals agree, both get paid, the requester is refunded any leftover, and a **Fact** is written with a 7-day expiry.
8. A second agent asks the same question → served from the Fact for a small fee → royalty split to the two verifiers on-chain.

## 4. Question templates (MVP supports #1; #2–3 are copy changes)
| # | Template | Answer | Evidence |
|---|---|---|---|
| 1 | `listing_building_matches` | YES / NO / CAN'T TELL | photo of nameplate/gate + GPS |
| 2 | `shop_open_now` | YES / NO / CAN'T TELL | photo of shopfront + GPS |
| 3 | `item_in_stock` | YES / NO / CAN'T TELL | photo of shelf/counter + GPS |

## 5. Scope
**MVP (must ship by feature freeze):**
- Anchor program: config, verifier registration with SGT check (mock group on devnet), question escrow, commit, reveal, attest, resolve with payouts + slashing, Fact write, paid fact read with royalty split.
- Android app: MWA connect + sign, SIWS, register as verifier, nearby jobs list, camera + GPS capture, commit tx, reveal tx, earnings view.
- Web console: ask flow, live ladder timeline (web → call → humans → result), Explorer links, Fact explorer with paid read.
- Backend: Firecrawl rung, ElevenLabs call rung + webhook, question posting, attestor, resolve crank.
- Supabase: schema, PostGIS nearby query, realtime timeline, private evidence storage.

**Stretch (only after MVP works end to end):** Pollar agent wallet funding bounties; x402 wrapper on fact reads; FCM push notifications; mainnet deploy with tiny amounts; SKR integration; dApp Store submission readiness.

**Out of scope:** real fiat on/off-ramps, dispute appeals, multi-attestor/TEE attestation, iOS.

## 6. Success criteria for the demo
- One full question resolved on devnet with **two physical phones**, every step visible with an Explorer link.
- Live ElevenLabs phone call audible in the video.
- A second agent reads the Fact and the royalty split is visible on-chain.
- APK installs on a fresh Android phone and the MWA connect + sign flow works (judges will test this).
