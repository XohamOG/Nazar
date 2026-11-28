# Runbook: Android verifier app (P2)

The app is built on Solana Mobile's official **Expo Web3.js Wallet** template (`solana-mobile/templates` → `mobile/expo-web3js-wallet`, Expo SDK 58), so Mobile Wallet Adapter connect + Sign-In With Solana work out of the box. **Judges install the APK and run connect + sign themselves.** Test that flow first, on a phone that has never had the app.

## 0. Setup (once)
- Android Studio + Android SDK, JDK 17, Node 20+.
- Enable USB debugging on both phones. Install a Solana wallet on each (Phantom or Solflare; on a Seeker, Seed Vault Wallet). Switch the wallets to **devnet**.
- Check your environment: `npx -y solana-mobile@latest doctor`

## 1. Configure
```bash
cd app
npm install
echo "EXPO_PUBLIC_API_BASE_URL=https://<project>.vercel.app" > .env
```
The program ID, tUSDC mint and device-token group come from the server's `/api/config`, so a program redeploy doesn't need a new APK.

## 2. Run on a phone (dev build)
```bash
npx expo run:android          # builds, installs and starts the dev client on the USB-connected phone
```

## 3. Get each phone ready to verify
1. Open the app → **Connect wallet & sign in** → approve in the wallet (that's the judges' test).
2. Verifier tab → tap your address to copy it → send it to P1.
3. P1 runs `npx tsx scripts/setup-devnet.ts --verifier <ADDRESS>`: the phone gets 0.05 SOL, 100 tUSDC and a device token.
4. Pull to refresh the Verifier tab → both checks turn green → **Register (stake 1 tUSDC)** → approve.

## 4. Do a job
Jobs tab (grant location) → a job appears with a notification → open it → **Capture** the nameplate → pick YES/NO/CAN'T TELL → **Commit answer on Solana** (you'll approve one signature for the upload, then the transaction) → wait for the commit window → **Reveal my answer** → the result shows when the server resolves.

## 5. Release APK for the submission
**Easiest:** GitHub Actions builds it on every push to `app/` and publishes it at https://github.com/XohamOG/Nazar/releases/tag/apk-latest (workflow `Android APK`; set the repo variable `NAZAR_API_BASE_URL` to the Vercel URL first, then re-run the workflow).

Local build:
```bash
npx expo prebuild -p android --clean
cd android && ./gradlew assembleRelease
# → android/app/build/outputs/apk/release/app-release.apk
```
Expo's generated release build is signed with the debug keystore, which is fine for sideloading. Install it on a clean phone (`adb install -r app-release.apk`) and redo step 3.1 before attaching it to a GitHub Release.
(EAS alternative: `npx eas build -p android --profile preview` produces an APK in the cloud.)

## Troubleshooting
| Symptom | Fix |
|---|---|
| "No wallet found" on connect | Install Phantom/Solflare (or Seed Vault on Seeker). On an emulator, install Solana Mobile's mock wallet ("Fake Wallet") from the MWA repo. |
| Register button disabled | Needs a device token **and** ≥ 1 tUSDC: ask P1 to run the setup script with your address. |
| `InsufficientStake` on commit | That wallet was slashed below the 1 tUSDC minimum stake. Use another test wallet (stake top-up is on the roadmap). |
| Reveal button never appears | The reveal opens when 3 verifiers committed or the commit window ends (default 4 min). |
| Commit fails with `CommitPhaseClosed` | You were too slow; the next job will work. |
| Upload says "bad wallet signature" | Make sure the wallet is on the same account you connected with. |
