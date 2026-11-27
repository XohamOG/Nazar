# Nazar program spec (Anchor, Rust)

Program name: `nazar`. Cluster: devnet (mainnet optional, stretch).
Token: a USDC-like SPL mint (see D6). All amounts in base units (6 decimals).

## 1. Accounts

### `Config` — PDA `["config"]`
| field | type | notes |
|---|---|---|
| admin | Pubkey | can update config |
| attestor | Pubkey | the only key allowed to call `attest_evidence` (MVP trust assumption, see THREAT_MODEL) |
| usdc_mint | Pubkey | payment mint |
| treasury | Pubkey | token account receiving fees/slashes |
| sgt_group | Pubkey | Token-2022 group that verifier device tokens must belong to. Mainnet: Seeker Genesis Token group `GT22s89nU4iWFkNXj1Bw6uYhJJWDRPpShHt4Bk8f99Te`. Devnet: our mock group. |
| require_sgt | bool | if false, registration skips the device-token check (dev only) |
| min_stake | u64 | verifier stake required at registration |
| slash_bps | u16 | % of min_stake slashed per offence |
| fee_bps | u16 | protocol fee on bounties (MVP: 0–500) |
| royalty_bps | u16 | share of fact-read price paid to verifiers (e.g. 8000 = 80%) |
| max_verifiers | u8 | commits accepted per question (MVP: 3) |
| quorum | u8 | agreeing attested reveals needed (MVP: 2, minimum 2) |
| attest_grace_secs | i64 | after `reveal_deadline`, how long the attestor gets before anyone may force-resolve (devnet: 600, tests: 0) |
| bump | u8 | |

### `SgtClaim` — PDA `["sgt", sgt_mint]`
Exists once per device token mint → **one verifier per physical device**, even if the token is moved to another wallet. Fields: `verifier: Pubkey`, `bump`.

### `Verifier` — PDA `["verifier", authority]`
| field | type |
|---|---|
| authority | Pubkey |
| sgt_mint | Pubkey |
| stake | u64 (held in vault PDA `["stake", authority]`) |
| reputation | i32 |
| jobs_done / jobs_failed | u32 |
| active_commits | u16 (blocks stake withdrawal while > 0) |
| bump | u8 |

### `Question` — PDA `["question", requester, id_le_bytes]`
| field | type | notes |
|---|---|---|
| requester | Pubkey | |
| id | u64 | client-chosen nonce |
| template | u8 | 1 = listing_building_matches, 2 = shop_open_now, 3 = item_in_stock |
| content_hash | [u8;32] | sha256 of the canonical question JSON stored in Supabase |
| fact_key | [u8;32] | sha256(template ‖ canonical subject id, e.g. normalized listing URL) |
| lat_e6 / lon_e6 | i32 | location in micro-degrees |
| radius_m | u32 | |
| bounty_per_verifier | u64 | escrowed × max_verifiers at post time |
| fact_ttl_secs | i64 | expiry for the resulting Fact |
| commit_deadline | i64 | unix ts |
| reveal_deadline | i64 | unix ts |
| commits / reveals / attested | u8 | counters |
| status | enum | `Open, Revealing, Resolved, Unresolved, Cancelled` |
| answer | u8 | set on Resolved |
| bump, vault_bump | u8 | escrow vault PDA `["escrow", question]` |

### `Commitment` — PDA `["commit", question, verifier_authority]`
| field | type | notes |
|---|---|---|
| question, verifier | Pubkey | |
| commitment | [u8;32] | see §3 |
| committed_at | i64 | |
| revealed | bool | |
| answer | u8 | after reveal |
| evidence_hash | [u8;32] | after reveal |
| attestation | enum | `Pending, Passed, Failed` |
| bump | u8 | |

### `Fact` — PDA `["fact", fact_key]`
| field | type |
|---|---|
| fact_key | [u8;32] |
| template | u8 |
| answer | u8 |
| source_question | Pubkey |
| verifiers | [Pubkey; 2] |
| evidence_hash_a / evidence_hash_b | [u8;32] |
| verified_at / expires_at | i64 |
| read_price | u64 |
| reads | u32 |
| bump | u8 |

The Fact's **answer is public on-chain** (it's a public good and anyone can check it). What a reader pays for is the **evidence bundle** (photos, GPS, call summary) served by the API after the payment tx confirms; the bundle's hash matches `evidence_hashes`, so the reader can verify they got the real evidence. See THREAT_MODEL §6 for why this split is honest.

## 2. Instructions

| # | Instruction | Signer | Key checks | Effects |
|---|---|---|---|---|
| 1 | `initialize_config(params)` | admin | once | creates Config |
| 2 | `update_config(params)` | admin | `admin == config.admin` | updates fields |
| 3 | `register_verifier()` | verifier | if `require_sgt`: token account owned by signer, amount == 1, mint is Token-2022 with **TokenGroupMember** extension whose `group == config.sgt_group`; `SgtClaim` for that mint must not exist | creates Verifier + SgtClaim; transfers `min_stake` to stake vault |
| 4 | `post_question(params)` | requester | deadlines in future and ordered; `radius_m > 0`; bounty > 0 | creates Question; transfers `bounty × max_verifiers` (+ fee) into escrow |
| 5 | `cancel_question()` | requester | `status == Open && commits == 0` | refunds escrow, `Cancelled` |
| 6 | `commit_answer(commitment)` | verifier | registered; `status == Open`; `now <= commit_deadline`; `commits < max_verifiers`; not requester | creates Commitment; `commits += 1`; `active_commits += 1`; if `commits == max_verifiers` → `Revealing` |
| 7 | `reveal_answer(answer, evidence_hash, salt)` | verifier | phase is reveal (`commits == max_verifiers` or `now > commit_deadline`) and `now <= reveal_deadline`; `commits >= quorum`; recomputed hash == stored commitment; answer ∈ {0,1,2} | stores answer + evidence_hash; `reveals += 1`; status → `Revealing` |
| 8 | `attest_evidence(passed)` | attestor | `signer == config.attestor`; commitment revealed; attestation Pending | sets Passed/Failed; `attested += 1` |
| 9 | `resolve_question()` | anyone (crank) | `status ∈ {Open, Revealing}` and commit phase over; either all reveals attested **or** `now > reveal_deadline + attest_grace_secs`; `remaining_accounts` must list **every** commitment | see §4 |
| 10 | `record_fact()` | anyone | question `Resolved` with YES/NO, fact not yet recorded | creates/refreshes `Fact[fact_key]` from the question's two winners; `expires_at = now + fact_ttl_secs` |
| 10b | `read_fact()` | reader | fact exists and `now <= expires_at` | transfers `read_price`: `royalty_bps` split equally to the 2 verifiers' token accounts, rest to treasury; `reads += 1`; emits `FactRead` |
| 11 | `withdraw_stake(amount)` | verifier | `active_commits == 0` | transfers from stake vault |

If the commit deadline passes with `commits < quorum`, `resolve_question` marks `Unresolved` and refunds.

## 3. Commitment scheme
```
commitment = sha256( question_pubkey ‖ verifier_pubkey ‖ answer_u8 ‖ evidence_hash[32] ‖ salt[32] )
evidence_hash = sha256( canonical_json({ photo_sha256, lat_e6, lon_e6, accuracy_m, captured_at, app_version }) )
```
- Binding **question_pubkey** stops replaying a commitment across questions.
- Binding **verifier_pubkey** stops a lazy verifier from copying someone else's commitment hash and later copying their reveal.
- The commit tx is signed by the verifier's wallet (Seed Vault on Seeker), which binds the evidence hash to the device key at commit time.
- `salt` is generated on-device and kept in secure storage until reveal.
- Photos go to a **private** storage bucket at commit time; nobody but the attestor can read them until the reveal phase ends.

## 4. Resolution rules
1. Count attested-**Passed** reveals per answer.
2. If some answer `a ∈ {YES, NO}` has `count >= quorum`:
   - `status = Resolved`, `answer = a`.
   - Pay `bounty_per_verifier` to each verifier who revealed `a` with Passed attestation.
   - Slash `slash_bps × min_stake` from: verifiers who committed but didn't reveal; revealed a different answer; or failed attestation. Slashed funds → treasury.
   - Store the first 2 agreeing verifiers + evidence hashes on the question; `record_fact` turns them into the Fact.
   - Reputation: +1 for agreeing verifiers, −1 for slashed ones.
3. Otherwise (no quorum, or agreement only on CAN'T TELL): `status = Unresolved`, no slashing except for non-revealers, no payouts.
4. Refund any leftover escrow to the requester. Decrement `active_commits` for every committer.

Resolution needs `remaining_accounts` for each commitment + verifier + token account; the crank builds them from Supabase or `getProgramAccounts`.

## 5. Events
`ConfigInitialized`, `VerifierRegistered{verifier, sgt_mint}`, `QuestionPosted{question, requester, template, fact_key, bounty}`, `AnswerCommitted{question, verifier}`, `AnswerRevealed{question, verifier, answer}`, `EvidenceAttested{question, verifier, passed}`, `QuestionResolved{question, status, answer, paid: Vec<Pubkey>, slashed: Vec<Pubkey>}`, `FactWritten{fact_key, answer, expires_at}`, `FactRead{fact_key, reader, price}`.

## 6. Errors
`Unauthorized, InvalidDeadlines, QuestionNotOpen, CommitPhaseClosed, RevealPhaseNotOpen, RevealPhaseClosed, TooManyCommits, NotEnoughCommits, CommitmentMismatch, InvalidAnswer, AlreadyRevealed, AlreadyAttested, NotRevealed, NotResolvable, DeviceTokenInvalid, DeviceAlreadyRegistered, RequesterCannotVerify, FactExpired, ActiveCommitments, MathOverflow`.

## 7. Tests (must pass before devnet deploy) — status: **13/13 passing** (`tests/nazar.ts`)
1. Happy path: 2 verifiers agree YES → both paid, leftover refunded, Fact written.
2. **Copy attack:** verifier B submits A's commitment hash → B's reveal fails (`CommitmentMismatch`).
3. Wrong salt → `CommitmentMismatch`.
4. Commit after deadline → `CommitPhaseClosed`; a commit after all slots are filled → `QuestionNotOpen` (status already Revealing).
5. Disagreement (YES vs NO, only 2 commits) → `Unresolved`, refunds, no slash.
6. 3 commits, 2 YES + 1 NO → YES resolved, NO verifier slashed.
7. Committed but never revealed → slashed at resolve.
8. Attestation Failed → that reveal doesn't count, verifier slashed.
9. Same device token registered twice (moved to new wallet) → `DeviceAlreadyRegistered`.
10. Non-group Token-2022 mint → `DeviceTokenInvalid`.
11. `cancel_question` only with 0 commits.
12. `read_fact` royalty split exact (80/20) and rejected after expiry.
13. Double resolve rejected; non-attestor attest rejected; requester can't commit to own question.
