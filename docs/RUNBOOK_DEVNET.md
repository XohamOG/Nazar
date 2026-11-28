# Runbook: deploy Nazar to devnet (P1)

Time needed: ~30 min. You need **~5 devnet SOL** (the program is ~540 KB; deploy rent is ≈ 3.8 SOL, plus fees and setup).

## Fastest path: one script (WSL Ubuntu, Linux or macOS)
An AI agent with a shell can do all of this from `docs/LINUX_SETUP_AGENT.md`.

```bash
curl -sSfL https://raw.githubusercontent.com/XohamOG/Nazar/main/scripts/devnet-oneshot.sh | bash
# once the phones' wallet addresses are known (safe to re-run):
curl -sSfL https://raw.githubusercontent.com/XohamOG/Nazar/main/scripts/devnet-oneshot.sh | bash -s -- --verifier <PHONE1> --verifier <PHONE2>
```
It installs the toolchain, builds (pinned SBPF v0), waits for 5 devnet SOL (it prints the address to paste into faucet.solana.com), deploys, runs `setup-devnet` and `smoke-devnet`, and writes `summary.txt`, `idl/` and a **private** `secrets.env` (for Vercel) to `~/nazar-devnet` (on WSL: `C:\Users\<you>\nazar-devnet`). Steps 0–5 below are the same thing by hand.

## 0. Toolchain (once)
```bash
# Rust (stable) — https://rustup.rs
# Solana / Agave CLI 2.3.13
sh -c "$(curl -sSfL https://release.anza.xyz/v2.3.13/install)"
# Anchor 0.32.3 via avm
cargo install --git https://github.com/solana-foundation/anchor avm --force
avm install 0.32.3 && avm use 0.32.3
# Node 20+ (22 recommended)
```
Check: `solana --version` → 2.3.13, `anchor --version` → 0.32.3.

## 1. Wallet + devnet SOL
```bash
solana config set -u devnet
solana-keygen new -o ~/.config/solana/id.json     # skip if you already have one
solana address
```
Get SOL at https://faucet.solana.com (sign in with GitHub for the higher limit). Repeat until `solana balance` ≥ 5 SOL.

## 2. Build + test locally
```bash
git clone https://github.com/XohamOG/nazar && cd nazar
npm install
npm run build:program     # = anchor build --tools-version v1.48 --arch v0
anchor keys sync          # gives the program YOUR program ID (updates lib.rs + Anchor.toml)
npm test                  # rebuilds with the new ID, then 13 tests on a local validator
```
**Don't use bare `anchor build` / `anchor test`:** Anchor 0.32.3 defaults to SBPF v3 with platform-tools v1.51.1, and the Agave 2.3.13 validator refuses that binary ("Program is not deployed"). The npm scripts pin `--arch v0 --tools-version v1.48`, which runs everywhere.
If `anchor test` says port 8899 is in use, stop any running `solana-test-validator`.

## 3. Deploy
```bash
anchor deploy --provider.cluster devnet     # deploys target/deploy/nazar.so from npm run build:program
solana program show <PROGRAM_ID> -u devnet
```
Commit the `anchor keys sync` change (`programs/nazar/src/lib.rs`, `Anchor.toml`) and push. **Put the program ID in README** (top table).

## 4. Configure + fund
Get each test phone's wallet address (from Phantom/Solflare on the phone), then:
```bash
export SOLANA_RPC_URL=https://api.devnet.solana.com
npx tsx scripts/setup-devnet.ts --verifier <PHONE_1_PUBKEY> --verifier <PHONE_2_PUBKEY>
```
This creates the tUSDC mint, the mock device-token group, the config, the agent and attestor wallets (in `.keys/`, gitignored), and sends each phone 0.05 SOL, 100 tUSDC and one device token. It prints the env values to share with P2 (app) and P3 (web). **Never commit `.keys/`.**

## 5. Smoke test → README proof links
```bash
npx tsx scripts/smoke-devnet.ts
```
Runs a full question with two script verifiers and prints an Explorer link per step. Paste the "On-chain proof" block into README.

## Troubleshooting
| Symptom | Fix |
|---|---|
| `insufficient funds for rent` on deploy | More devnet SOL (step 1). A failed deploy leaves a buffer: `solana program close --buffers` reclaims it. |
| `DeclaredProgramIdMismatch` | You skipped `anchor keys sync` + rebuild. |
| `RevealPhaseNotOpen` in the smoke script | The commit window hasn't closed on-chain yet; the script waits on the chain clock, so just rerun. |
| Devnet RPC rate limits (429) | Use a free Helius devnet RPC URL in `SOLANA_RPC_URL`. |
