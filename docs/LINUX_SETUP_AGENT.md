# Linux devnet setup: handoff for an AI agent with a shell

**Who this is for:** an AI coding agent (for example Claude Code) running in a terminal on the team's **Ubuntu PC**, with a normal shell (sudo available, internet access). Your job is to finish the one-time **devnet setup** for Nazar, end to end, then report back. Read this whole file before running anything.

**What Nazar is (one line):** a Solana program + Android app + Next.js server that sells AI agents verified answers about real places (see `CLAUDE.md` for the full picture).

**What this machine is for:** building the Anchor program, deploying it to **Solana devnet**, creating the devnet test token/config/wallets, funding the two demo phones, and running one full on-chain test. Nothing else. After this the PC isn't needed (the web server runs on Vercel, the app on phones).

---

## 0. Rules (do not break these)
1. **Never print secrets.** Do not `cat`, echo or paste: `~/nazar-devnet/secrets.env`, anything in `~/Nazar/.keys/`, `~/.config/solana/id.json`, `~/Nazar/target/deploy/nazar-keypair.json`. Read them only inside shell pipelines that send them where they belong (Vercel), never into your reply.
2. **Never commit** `.keys/`, `target/`, `secrets.env`, keypairs or `.env*` files. Only commit the files listed in step 5.
3. **Never run bare `anchor build` / `anchor test`.** Anchor CLI 0.32.3 defaults to SBPF v3 + platform-tools v1.51.1, which Agave 2.3.13 refuses ("Program is not deployed" / "Unsupported program id"). Always `npm run build:program` (= `anchor build --tools-version v1.48 --arch v0`).
4. **Don't `cargo update`.** `Cargo.lock` pins `blake3 = 1.8.2` for platform-tools Rust 1.84.
5. **The human does two things only:** sends devnet SOL when asked (faucet has a CAPTCHA) and logs in to Vercel if you use the Vercel CLI. Everything else is yours.
6. Wallet addresses (public keys), the program ID, mint addresses and Explorer links are **public**. Those you may print and commit.

Fixed facts:
- Repo: `https://github.com/XohamOG/Nazar` (branch `main`), cloned to `~/Nazar`.
- Toolchain: Agave/Solana CLI **2.3.13**, Anchor CLI **0.32.3**, Node **≥ 20** (22 preferred), Rust stable via rustup.
- Live server: **https://nazar-plum.vercel.app** (Vercel project `nazar`, team `xohamogs-projects`, root dir `web/`).
- Demo phones (already in `scripts/demo-verifiers.txt`): `GjsZArixaCENjbKSiQgKnmoYHhaXJbxDEh7Aa1VoWkkb`, `3XvVxo3PnviezJqZ1Cvg84oYndxyKKAusU7jGDP9mS7k`.

---

## 1. Run the one-shot script
Clone (or update) first so you run the newest script, not a cached copy:
```bash
if [ -d ~/Nazar/.git ]; then git -C ~/Nazar stash -q || true; git -C ~/Nazar pull --ff-only; else git clone https://github.com/XohamOG/Nazar ~/Nazar; fi
bash ~/Nazar/scripts/devnet-oneshot.sh 2>&1 | tee ~/nazar-oneshot.log
```
It is **idempotent**: if anything fails, fix the cause and run the same `bash …` line again. It skips finished steps.

What it does (9 steps): system packages, Rust (rustup), Node 22 (nvm if the system Node is < 20), Solana CLI 2.3.13 + platform-tools v1.48 (**downloaded with curl** because the built-in downloaders can fail on some networks), Anchor CLI 0.32.3 (`cargo install`, ~5 min), repo + `npm ci` + deployer wallet, pinned build + `anchor keys sync` + rebuild, **waits for ≥ 5 devnet SOL**, deploys, `sync-idl.sh`, `setup-devnet.ts` (tUSDC mint, mock device-token group, config, agent/attestor/reader wallets, funds both phones), `smoke-devnet.ts` (full question lifecycle on devnet).

Outputs, in `~/nazar-devnet/`:
- `summary.txt`: program ID, deployer address, setup log (no secrets), smoke result. **Public.**
- `smoke.txt`: smoke-test log with Explorer links. **Public.**
- `idl/`: IDL + TS types. **Public.**
- `secrets.env`: server env vars incl. 3 secret keys. **PRIVATE, goes to Vercel only.**

### The SOL step (needs the human)
When the log shows `Need 5 SOL` and an address, tell the human:
> Send **5 devnet SOL** to `<address>`: from Phantom/Solflare on the phone (wallet set to devnet), or via https://faucet.solana.com (choose devnet; sign in with GitHub for a higher limit).

The script polls the balance every 20 s and continues by itself. Check from another shell with `solana balance -u devnet`.

---

## 2. Known failures and fixes
| Symptom | Fix |
|---|---|
| `dpkg returned an error code` / DKMS (`v4l2loopback`) errors during apt | Unrelated broken packages. The script ignores them and checks only its own packages. If it says `Missing system packages`, run `sudo apt-get install -y build-essential pkg-config libudev-dev libssl-dev git curl bzip2 ca-certificates` and read the error. |
| `Node 20+ is required` | `export NVM_DIR=~/.nvm; . ~/.nvm/nvm.sh; nvm install 22; nvm use 22`, then rerun. |
| `error sending request for url (https://github.com/...)` from `agave-install` or `cargo-build-sbf` | The script already downloads both with curl; make sure you run the latest script (step 1 pulls it). Test with `curl -I https://github.com`. |
| `cargo install anchor-cli` fails on `hidapi` / `libudev` | `sudo apt-get install -y libudev-dev pkg-config`, rerun. |
| `cargo install anchor-cli` fails: rustc too old / edition 2024 | `rustup update stable && rustup default stable`, rerun. |
| Build error mentioning `edition2024` in a dependency | Someone ran `cargo update`. `git -C ~/Nazar checkout Cargo.lock`, rerun. |
| `Program is not deployed` / `Unsupported program id` | A bare `anchor build` produced an SBPF v3 binary. `cd ~/Nazar && npm run build:program`, then rerun the script with `--redeploy`: `bash ~/Nazar/scripts/devnet-oneshot.sh --redeploy`. |
| Deploy fails half way (`insufficient funds`, timeouts) | `solana program close --buffers -u devnet` (reclaims the SOL), get more SOL if needed, rerun. |
| `429 Too Many Requests` / RPC timeouts | Ask the human for a free Helius devnet RPC URL, then `SOLANA_RPC_URL=<url> bash ~/Nazar/scripts/devnet-oneshot.sh`. |
| `RevealPhaseNotOpen` or a timing error in the smoke test | Rerun just the smoke test: `cd ~/Nazar && SOLANA_RPC_URL=https://api.devnet.solana.com npx tsx scripts/smoke-devnet.ts 2>&1 \| tee ~/nazar-devnet/smoke.txt` |
| `airdrop` rate-limited | Expected. The human sends SOL instead (step 1). |

---

## 3. Verify (all must pass before reporting success)
```bash
cd ~/Nazar
PID=$(solana address -k target/deploy/nazar-keypair.json); echo "program $PID"
solana program show "$PID" -u devnet | head -5          # must show the program, owner BPFLoaderUpgradeab1e...
grep -c "explorer.solana.com" ~/nazar-devnet/smoke.txt   # > 0
grep -i "passed" ~/nazar-devnet/summary.txt              # "smoke test: passed"
for p in GjsZArixaCENjbKSiQgKnmoYHhaXJbxDEh7Aa1VoWkkb 3XvVxo3PnviezJqZ1Cvg84oYndxyKKAusU7jGDP9mS7k; do solana balance $p -u devnet; done   # each ≥ 0.05 SOL
```

---

## 4. Put the server keys into Vercel (without printing them)
The live server needs the values in `~/nazar-devnet/secrets.env`. `SOLANA_CLUSTER` and `SOLANA_RPC_URL` already exist in Vercel. Add the other 7.

**Option A: Vercel CLI (preferred, keeps secrets out of chat).** The human logs in once:
```bash
cd ~/Nazar/web
npx vercel@latest login                 # human completes the browser login
npx vercel@latest link --yes --project nazar --scope xohamogs-projects
for k in NAZAR_PROGRAM_ID USDC_MINT DEVICE_TOKEN_GROUP TREASURY_TOKEN_ACCOUNT AGENT_SECRET_KEY ATTESTOR_SECRET_KEY READER_SECRET_KEY; do
  v=$(grep -E "^$k=" ~/nazar-devnet/secrets.env | head -1 | cut -d= -f2-)
  [ -n "$v" ] || { echo "missing $k"; continue; }
  npx vercel@latest env rm "$k" production --yes >/dev/null 2>&1 || true
  printf '%s' "$v" | npx vercel@latest env add "$k" production >/dev/null && echo "set $k"
done
```
(Only `set <NAME>` lines are printed. If a value was already set to a placeholder, the `rm` replaces it.)

**Option B: dashboard.** Tell the human: open `~/nazar-devnet/secrets.env` in a text editor (`gedit ~/nazar-devnet/secrets.env`), copy everything from `NAZAR_PROGRAM_ID` down. In Vercel, open project **nazar** → Settings → Environment Variables → **Add Environment Variable**, paste into the **Key** box (it splits into rows), choose **Secret**, then **Save**.

**Then redeploy** so the server picks them up. Ask the human to click **Redeploy** on the latest deployment (Vercel → nazar → Deployments → ⋯ → Redeploy). Then verify:
```bash
curl -s https://nazar-plum.vercel.app/api/config        # HTTP 200, JSON with programId = the new program ID
```

---

## 5. Commit the public results (if `git push` works on this machine)
```bash
cd ~/Nazar
PID=$(solana address -k target/deploy/nazar-keypair.json)
# README: program ID row + on-chain proof block (Explorer links from the smoke test)
python3 - "$PID" <<'PY'
import re, sys, pathlib
pid = sys.argv[1]
r = pathlib.Path("README.md"); s = r.read_text()
s = s.replace("| **Program ID (devnet)** | `TBD after devnet deploy` |",
              f"| **Program ID (devnet)** | [`{pid}`](https://explorer.solana.com/address/{pid}?cluster=devnet) |")
links = [l.strip() for l in pathlib.Path.home().joinpath("nazar-devnet/smoke.txt").read_text().splitlines() if "explorer.solana.com" in l]
block = "\n".join(f"- {l}" for l in links)
s = re.sub(r"## On-chain proof\n\*\(Filled by.*?\)\*", "## On-chain proof\nDevnet smoke run (`scripts/smoke-devnet.ts`):\n" + block, s, flags=re.S)
s = s.replace("| Nazar program | Real; tested; devnet deploy: TBD |", f"| Nazar program | Real; tested; deployed to devnet at `{pid}` |")
r.write_text(s)
d = pathlib.Path("docs/SUBMISSION.md"); t = d.read_text()
d.write_text(t.replace("`TBD: program ID after deploy`", f"`{pid}`"))
PY
git add programs/nazar/src/lib.rs Anchor.toml web/lib/idl README.md docs/SUBMISSION.md
git status --short            # must NOT list .keys/, target/, secrets.env or any keypair
git commit -m "Devnet deploy: program $PID, smoke-test proof links"
git push
```
If `git push` asks for credentials and the human can't provide them, skip it and do step 6 instead. The other Claude session will commit the same changes.

---

## 6. Report back (this exact shape)
Reply to the human with:
1. `cat ~/nazar-devnet/summary.txt` output (public: program ID, addresses, setup log, smoke result)
2. The Explorer links from `~/nazar-devnet/smoke.txt`
3. Whether Vercel got the keys (Option A/B) and the `/api/config` result
4. Whether step 5 was pushed (commit hash) or skipped

Then tell the human the phone step: open the Nazar app → **Verifier** tab → pull to refresh → both checks green → **Register (stake 1 tUSDC)** → approve in the wallet, on **both** phones.

## Re-running later
- Fund a new phone: `cd ~/Nazar && SOLANA_RPC_URL=https://api.devnet.solana.com npx tsx scripts/setup-devnet.ts --verifier <PUBKEY>`
- Upgrade the program after a code change: `bash ~/Nazar/scripts/devnet-oneshot.sh --redeploy` (needs ~4 SOL temporarily for the buffer; refunded).
- Keep backups of `~/.config/solana/id.json` (upgrade authority) and `~/Nazar/target/deploy/nazar-keypair.json` (program address) somewhere private.
