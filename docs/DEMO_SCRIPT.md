# Demo script

Rules: **main video < 3:00** (hard limit; longer = disqualified from prizes). **Pollar cut ≤ 2:00** if entered. Show the real product, not slides. Say the key claims out loud; transcripts may be read by AI screeners.

## Main cut (target 2:45)
| t | Visual | Voice-over |
|---|---|---|
| 0:00 | Phone map: 90-min route across Mumbai; listing screenshot | "Flat hunting in Mumbai: you cross the city for 90 minutes and the flat was rented last week, but the listing is still up. AI agents read the same stale web." *(Swap in a real teammate story if you have one. Don't invent one.)* |
| 0:15 | Console: paste listing URL, question | "Nazar lets an agent ask a question about the physical world and only pay for a verified answer." |
| 0:25 | Timeline card 1: Firecrawl extraction | "Rung one: Firecrawl reads the listing into structured data. The page doesn't say rented, so we escalate." |
| 0:40 | Card 2: live call audio (Hindi), data fields appear | "Rung two: an ElevenLabs agent calls the owner. He says it's available. Trust, but verify." |
| 1:00 | Card 3: on-chain question posted, Explorer link; two phones buzz | "Rung three: a 0.5-USDC bounty is escrowed on Solana. Two nearby verifiers get the job." |
| 1:15 | Phone 1: APK, connect wallet, capture nameplate, commit tx | "Each verifier is one physical device: we check the Seeker device token, so one person can't fake two verifiers." |
| 1:35 | Phone 2 commits; both reveal | "Answers are committed as hashes bound to each verifier's key, so the second can't copy the first. They reveal only when both are in." |
| 1:55 | Attest + resolve; payouts on Explorer | "The attestor checks GPS and reads the nameplate. Both agree, both get paid, the agent gets its refund, and a Fact is written on-chain for 7 days." |
| 2:15 | Second agent reads the Fact; royalty split tx | "The next agent asking the same question pays a few cents, and 80% goes back to the verifiers as a royalty." |
| 2:30 | README: program ID, tests, threat model | "Program on devnet, 13 tests, threat model and every tx link are in the README." |
| 2:40 | Logo | "The web tells agents what was true. Nazar tells them what's true now." |

## Optional 10-second insert (Agentic track)
Show an AI agent (e.g. Claude with the Nazar MCP server configured) calling `nazar_ask` on the listing and later `nazar_status` returning "YES, answered by humans" with Solana links. Line: "Any AI agent can call Nazar as a tool."

## Pollar cut (≤ 2:00): only if D15 lands
Problem (10s) → agent wallet funded via Pollar (20s) → ladder fast-forward (40s) → payout + Pollar integration in code (30s) → close.

## Shot list / prep
- [ ] Two Android phones charged, APK installed, wallets funded with devnet SOL + tUSDC, registered as verifiers.
- [ ] Third phone/camera to film the phones; screen recorder on the laptop (console + Explorer).
- [ ] Teammate playing the owner, Twilio-verified number, quiet room.
- [ ] Backup: a recorded call and a recorded full run in case the network fails on Sunday.
- [ ] Captions on; music low.
