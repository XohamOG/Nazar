# Nazar verifier app (Android)

Built on Solana Mobile's **Expo Web3.js Wallet** template (`solana-mobile/templates`, `mobile/expo-web3js-wallet`, Expo SDK 58). The template's license is kept in `LICENSE`.

What Nazar adds:
- **Jobs** (`components/nazar/jobs-feature.tsx`): nearby verification jobs, local notification + haptic when a new one appears.
- **Job** (`components/nazar/job-feature.tsx`): camera-only nameplate capture, GPS, evidence hash, wallet-signed private upload, `commit_answer` tx, then `reveal_answer` tx; shows the outcome.
- **Verifier** (`components/nazar/verifier-feature.tsx`): finds your device token (Seeker Genesis Token group on mainnet, mock group on devnet) and registers with a 1 tUSDC stake.
- `utils/nazar-program.ts`: PDAs + instruction builders; `utils/nazar-crypto.ts`: hashing identical to the program and server.

Build and run: [`../docs/RUNBOOK_APP.md`](../docs/RUNBOOK_APP.md). The only config is `EXPO_PUBLIC_API_BASE_URL` in `app/.env`; everything else comes from the server's `/api/config`.
