#!/usr/bin/env bash
# After `anchor keys sync && anchor build`, copy the IDL + types to the web server.
# (The Android app reads the program ID from the server's /api/config, so it needs no rebuild.)
set -euo pipefail
cd "$(dirname "$0")/.."
cp target/idl/nazar.json web/lib/idl/nazar.json
cp target/types/nazar.ts web/lib/idl/nazar.ts
echo "IDL synced: program $(node -e 'console.log(require("./target/idl/nazar.json").address)')"
