#!/usr/bin/env bash
# One-shot devnet setup for Nazar. Run inside WSL Ubuntu (or any Linux / macOS):
#
#   curl -sSfL https://raw.githubusercontent.com/XohamOG/Nazar/main/scripts/devnet-oneshot.sh | bash
#   # later, with the phones' wallet addresses:
#   curl -sSfL https://raw.githubusercontent.com/XohamOG/Nazar/main/scripts/devnet-oneshot.sh | bash -s -- --verifier <PHONE1> --verifier <PHONE2>
#
# Safe to re-run: every step skips what is already done.
# It installs Rust, Node 22, Agave 2.3.13 and Anchor 0.32.3; clones the repo to ~/Nazar; builds the program
# (pinned SBPF v0, see CLAUDE.md); waits for devnet SOL; deploys; runs setup-devnet and smoke-devnet.
# Results go to ~/nazar-devnet/ (C:\Users\<you>\nazar-devnet on Windows when run from WSL):
#   summary.txt  program ID, addresses, Explorer links      (safe to share)
#   idl/         IDL + types for the repo                     (safe to share)
#   secrets.env  server keys for Vercel                       (PRIVATE: paste into Vercel only)
set -euo pipefail

main() {

  REDEPLOY=0
  VERIFIER_ARGS=()
  for a in "$@"; do
    if [ "$a" = "--redeploy" ]; then REDEPLOY=1; else VERIFIER_ARGS+=("$a"); fi
  done
  REPO_URL="https://github.com/XohamOG/Nazar"
  REPO_DIR="$HOME/Nazar"
  NEED_SOL=5
  RPC="${SOLANA_RPC_URL:-https://api.devnet.solana.com}"

  say() { printf '\n\033[1;36m==> %s\033[0m\n' "$*"; }

  # Where to put the results (the Windows home folder when inside WSL)
  OUT="$HOME/nazar-devnet"
  if grep -qi microsoft /proc/version 2>/dev/null && command -v cmd.exe >/dev/null 2>&1; then
    WIN_HOME=$( (cd /mnt/c && cmd.exe /c 'echo %USERPROFILE%') 2>/dev/null | tr -d '\r' | tail -1 || true)
    if [ -n "$WIN_HOME" ] && [ -d "$(wslpath "$WIN_HOME")" ]; then
      OUT="$(wslpath "$WIN_HOME")/nazar-devnet"
    fi
  fi
  mkdir -p "$OUT/idl"

  say "1/9 System packages"
  NEEDED="build-essential pkg-config libudev-dev libssl-dev git curl bzip2 ca-certificates"
  # shellcheck disable=SC2086
  if ! dpkg -s $NEEDED >/dev/null 2>&1; then
    sudo apt-get update -q || true
    # apt can fail on unrelated half-configured packages (e.g. a DKMS kernel module); only ours matter
    # shellcheck disable=SC2086
    sudo apt-get install -y -q $NEEDED || echo "(apt reported errors in other packages; checking ours)"
    # shellcheck disable=SC2086
    dpkg -s $NEEDED >/dev/null 2>&1 || { echo "Missing system packages: $NEEDED"; exit 1; }
  fi
  echo "system packages OK"

  say "2/9 Rust (rustup, stable)"
  # Anchor 0.32.3 needs a recent stable rustc; an apt-installed Rust is too old, so always use rustup.
  if ! command -v rustup >/dev/null 2>&1 && [ ! -x "$HOME/.cargo/bin/rustup" ]; then
    curl https://sh.rustup.rs -sSf | sh -s -- -y --profile minimal --default-toolchain stable
  fi
  # shellcheck disable=SC1091
  [ -f "$HOME/.cargo/env" ] && source "$HOME/.cargo/env"
  export PATH="$HOME/.cargo/bin:$PATH"
  rustup toolchain install stable --profile minimal >/dev/null 2>&1 || true
  rustup default stable >/dev/null 2>&1 || true
  rustc --version

  say "3/9 Node 22"
  NODE_MAJOR=$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)
  if [ "$NODE_MAJOR" -lt 20 ]; then
    # user-space install via nvm (no apt, so broken system packages don't matter)
    export NVM_DIR="$HOME/.nvm"
    [ -s "$NVM_DIR/nvm.sh" ] || curl -fsSL https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh | bash
    set +eu
    # shellcheck disable=SC1091
    . "$NVM_DIR/nvm.sh"
    nvm install 22 >/dev/null && nvm use 22 >/dev/null
    set -eu
  fi
  node --version
  [ "$(node -p 'process.versions.node.split(".")[0]')" -ge 20 ] || { echo "Node 20+ is required"; exit 1; }

  say "4/9 Agave (Solana CLI) 2.3.13 + platform-tools v1.48 (downloaded with curl)"
  SOLROOT="$HOME/.local/share/solana/install"
  SOLBIN="$SOLROOT/active_release/bin"
  DL="$HOME/.cache/nazar-dl"
  mkdir -p "$DL"
  if ! "$SOLBIN/solana" --version 2>/dev/null | grep -q "2.3.13"; then
    curl -fL --retry 5 --retry-delay 3 -o "$DL/solana-release.tar.bz2" \
      https://github.com/anza-xyz/agave/releases/download/v2.3.13/solana-release-x86_64-unknown-linux-gnu.tar.bz2
    rm -rf "$SOLROOT/releases/2.3.13" && mkdir -p "$SOLROOT/releases/2.3.13"
    tar xjf "$DL/solana-release.tar.bz2" -C "$SOLROOT/releases/2.3.13"
    rm -rf "$SOLROOT/active_release"
    ln -s "$SOLROOT/releases/2.3.13/solana-release" "$SOLROOT/active_release"
    rm -f "$DL/solana-release.tar.bz2"
  fi
  export PATH="$SOLBIN:$PATH"
  grep -q "active_release/bin" "$HOME/.bashrc" 2>/dev/null || echo "export PATH=\"$SOLBIN:\$PATH\"" >> "$HOME/.bashrc"
  solana --version
  # cargo-build-sbf's own downloader may not reach GitHub; pre-fill its cache with curl.
  PT="$HOME/.cache/solana/v1.48/platform-tools"
  if [ ! -x "$PT/rust/bin/rustc" ]; then
    curl -fL --retry 5 --retry-delay 3 -o "$DL/platform-tools.tar.bz2" \
      https://github.com/anza-xyz/platform-tools/releases/download/v1.48/platform-tools-linux-x86_64.tar.bz2
    rm -rf "$DL/pt" && mkdir -p "$DL/pt"
    tar xjf "$DL/platform-tools.tar.bz2" -C "$DL/pt"
    RUSTC=$(find "$DL/pt" -path '*/rust/bin/rustc' | head -1)
    [ -n "$RUSTC" ] || { echo "platform-tools archive looks wrong"; exit 1; }
    SRC=$(dirname "$(dirname "$(dirname "$RUSTC")")")
    mkdir -p "$(dirname "$PT")" && rm -rf "$PT" && mv "$SRC" "$PT"
    rm -rf "$DL/pt" "$DL/platform-tools.tar.bz2"
  fi
  "$PT/rust/bin/rustc" --version

  say "5/9 Anchor CLI 0.32.3 (first time: ~5 min compile)"
  if ! anchor --version 2>/dev/null | grep -q "0.32.3"; then
    cargo install anchor-cli --version 0.32.3 --locked --force
  fi
  anchor --version

  say "6/9 Repo + wallet"
  if [ -d "$REPO_DIR/.git" ]; then
    # keys sync edits lib.rs/Anchor.toml locally; stash them so the pull applies, keys sync re-applies them below
    git -C "$REPO_DIR" stash -q 2>/dev/null || true
    git -C "$REPO_DIR" pull --ff-only || echo "(could not fast-forward ~/Nazar; using the local copy)"
  else
    git clone "$REPO_URL" "$REPO_DIR"
  fi
  cd "$REPO_DIR"
  # No --verifier given: use the demo phones listed in scripts/demo-verifiers.txt
  if [ ${#VERIFIER_ARGS[@]} -eq 0 ] && [ -f scripts/demo-verifiers.txt ]; then
    while IFS= read -r v; do
      v=$(printf '%s' "$v" | tr -d '\r ')
      case "$v" in ""|\#*) continue;; esac
      VERIFIER_ARGS+=(--verifier "$v")
    done < scripts/demo-verifiers.txt
    echo "verifier phones: ${VERIFIER_ARGS[*]}"
  fi
  npm ci --no-audit --no-fund
  solana config set -u "$RPC" >/dev/null
  [ -f "$HOME/.config/solana/id.json" ] || solana-keygen new --no-bip39-passphrase -s -o "$HOME/.config/solana/id.json"
  ADDR=$(solana address)
  echo "deployer wallet: $ADDR"

  say "7/9 Build the program (pinned SBPF v0, platform-tools v1.48; first time downloads ~500 MB)"
  npm run build:program
  anchor keys sync
  npm run build:program
  PROGRAM_ID=$(solana address -k target/deploy/nazar-keypair.json)
  echo "program ID: $PROGRAM_ID"

  say "8/9 Devnet SOL (need $NEED_SOL) and deploy"
  balance() { solana balance -u "$RPC" 2>/dev/null | awk '{print $1}' || echo 0; }
  enough() { awk -v b="$(balance)" -v n="$1" 'BEGIN{exit !(b>=n)}'; }
  DEPLOYED=0
  solana program show "$PROGRAM_ID" -u "$RPC" >/dev/null 2>&1 && DEPLOYED=1
  if [ "$DEPLOYED" = 0 ]; then
    tries=0
    until enough "$NEED_SOL"; do
      if [ $tries -lt 3 ]; then solana airdrop 2 -u "$RPC" >/dev/null 2>&1 || true; tries=$((tries+1)); fi
      if ! enough "$NEED_SOL"; then
        echo ""
        echo "  Balance: $(balance) SOL. Need $NEED_SOL."
        echo "  Open https://faucet.solana.com  -> paste this address -> Devnet -> 5 SOL:"
        echo "      $ADDR"
        echo "  (waiting; this continues by itself once the SOL arrives)"
        sleep 20
      fi
    done
  fi
  echo "balance: $(balance) SOL"
  if [ "$DEPLOYED" = 0 ] || [ "$REDEPLOY" = 1 ]; then
    solana program deploy target/deploy/nazar.so \
      --program-id target/deploy/nazar-keypair.json -u "$RPC" \
      --with-compute-unit-price 50000 --max-sign-attempts 40 --use-rpc
  else
    echo "already deployed (pass --redeploy to upgrade it)"
  fi
  solana program show "$PROGRAM_ID" -u "$RPC"
  ./scripts/sync-idl.sh
  cp target/idl/nazar.json target/types/nazar.ts "$OUT/idl/"

  say "9/9 Configure devnet (tUSDC, device-token group, config, agent wallets) and run the smoke test"
  export SOLANA_RPC_URL="$RPC"
  npx tsx scripts/setup-devnet.ts "${VERIFIER_ARGS[@]}" | tee "$OUT/setup.log.tmp"
  # Split the setup output: secrets go to secrets.env only.
  grep -vE "SECRET_KEY" "$OUT/setup.log.tmp" > "$OUT/setup.txt" || true
  {
    echo "# PRIVATE. Paste into Vercel -> Settings -> Environment Variables. Never commit or share."
    echo "SOLANA_CLUSTER=devnet"
    echo "SOLANA_RPC_URL=$RPC"
    grep -E "^(NAZAR_PROGRAM_ID|USDC_MINT|DEVICE_TOKEN_GROUP|TREASURY_TOKEN_ACCOUNT)=" "$OUT/setup.log.tmp" || true
    echo "AGENT_SECRET_KEY=$(tr -d ' \n' < .keys/agent.json)"
    echo "ATTESTOR_SECRET_KEY=$(tr -d ' \n' < .keys/attestor.json)"
    echo "READER_SECRET_KEY=$(tr -d ' \n' < .keys/agent-b.json)"
  } > "$OUT/secrets.env"
  rm -f "$OUT/setup.log.tmp"
  chmod 600 "$OUT/secrets.env" 2>/dev/null || true

  SMOKE_OK=1
  npx tsx scripts/smoke-devnet.ts 2>&1 | tee "$OUT/smoke.txt" || SMOKE_OK=0

  {
    echo "Nazar devnet setup, $(date -u +%Y-%m-%dT%H:%MZ)"
    echo "program ID:      $PROGRAM_ID"
    echo "program:         https://explorer.solana.com/address/$PROGRAM_ID?cluster=devnet"
    echo "deployer wallet: $ADDR  (upgrade authority; keep ~/.config/solana/id.json safe)"
    echo "program keypair: $REPO_DIR/target/deploy/nazar-keypair.json  (keep a backup, never commit)"
    echo "smoke test:      $([ $SMOKE_OK = 1 ] && echo passed || echo FAILED, see smoke.txt)"
    echo ""
    echo "---- setup-devnet (no secrets) ----"
    cat "$OUT/setup.txt"
  } > "$OUT/summary.txt"

  say "Done. Results in $OUT"
  cat "$OUT/summary.txt" | head -12
  echo ""
  echo "Next: tell Claude it's done. secrets.env in that folder is PRIVATE (only for Vercel)."
}

main "$@"
