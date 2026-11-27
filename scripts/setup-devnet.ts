/**
 * One-time devnet setup (idempotent: safe to re-run).
 *
 *   npx tsx scripts/setup-devnet.ts [--verifier <PUBKEY> ...]
 *
 * - creates the tUSDC test mint (6 decimals) and the treasury account
 * - creates a mock device-token group (stand-in for the Seeker Genesis Token group)
 * - initializes (or updates) the Nazar config
 * - funds the server "agent" wallet with SOL + tUSDC
 * - for each --verifier pubkey (your test phones' wallets): sends 0.05 SOL, 100 tUSDC
 *   and one device token, so they can register in the app
 * - prints the values to paste into .env files
 */
import * as anchor from "@coral-xyz/anchor";
import { BN } from "@coral-xyz/anchor";
import { LAMPORTS_PER_SOL, PublicKey, SystemProgram, Transaction, sendAndConfirmTransaction } from "@solana/web3.js";
import { createMint, getOrCreateAssociatedTokenAccount, mintTo } from "@solana/spl-token";
import { connect, namedKeypair, readState, writeState, CLUSTER, RPC_URL } from "./lib/env";
import { Pdas, createDeviceGroup, explorerAddr, mintDeviceToken } from "./lib/nazar";

const USDC = (n: number) => new BN(Math.round(n * 1_000_000));

async function main() {
  const { connection, admin, program, programId } = connect();
  const pdas = new Pdas(programId);
  const state = readState();
  const verifierArgs = process.argv.flatMap((a, i, all) => (a === "--verifier" ? [all[i + 1]] : []));

  console.log(`RPC ${RPC_URL}\nadmin ${admin.publicKey.toBase58()}\nprogram ${programId.toBase58()}`);
  const bal = await connection.getBalance(admin.publicKey);
  console.log(`admin balance ${(bal / LAMPORTS_PER_SOL).toFixed(3)} SOL`);
  if (!(await connection.getAccountInfo(programId))) {
    throw new Error("Program not deployed on this cluster. Run `anchor deploy --provider.cluster devnet` first.");
  }

  const attestor = namedKeypair("attestor");
  const agent = namedKeypair("agent");
  const agentB = namedKeypair("agent-b"); // second agent that buys Facts in the demo

  // 1. tUSDC mint + treasury
  if (!state.usdcMint) {
    state.usdcMint = (await createMint(connection, admin, admin.publicKey, null, 6)).toBase58();
    console.log(`created tUSDC mint ${state.usdcMint}`);
  }
  const usdcMint = new PublicKey(state.usdcMint);
  const treasury = (await getOrCreateAssociatedTokenAccount(connection, admin, usdcMint, admin.publicKey)).address;
  state.treasury = treasury.toBase58();

  // 2. mock device-token group
  if (!state.deviceGroup) {
    state.deviceGroup = (await createDeviceGroup(connection, admin)).toBase58();
    console.log(`created mock device group ${state.deviceGroup}`);
  }
  const deviceGroup = new PublicKey(state.deviceGroup);
  writeState(state);

  // 3. config
  const params = {
    attestor: attestor.publicKey,
    sgtGroup: deviceGroup,
    requireSgt: true,
    minStake: USDC(1),
    slashBps: 5000,
    feeBps: 0,
    royaltyBps: 8000,
    maxVerifiers: 3,
    quorum: 2,
    attestGraceSecs: new BN(600),
  };
  const configExists = await connection.getAccountInfo(pdas.config());
  if (!configExists) {
    const sig = await program.methods
      .initializeConfig(params as any)
      .accounts({ usdcMint, treasury, admin: admin.publicKey } as any)
      .rpc();
    console.log(`config initialized ${sig}`);
  } else {
    const sig = await program.methods
      .updateConfig(params as any)
      .accounts({ treasury, admin: admin.publicKey } as any)
      .rpc();
    console.log(`config updated ${sig}`);
  }

  // 4. fund agent + attestor (SOL for fees) and agent tUSDC for bounties
  const sendSol = async (to: PublicKey, sol: number) => {
    const have = await connection.getBalance(to);
    if (have >= sol * LAMPORTS_PER_SOL) return;
    await sendAndConfirmTransaction(
      connection,
      new Transaction().add(SystemProgram.transfer({ fromPubkey: admin.publicKey, toPubkey: to, lamports: Math.round(sol * LAMPORTS_PER_SOL) })),
      [admin],
    );
  };
  await sendSol(agent.publicKey, 0.5);
  await sendSol(attestor.publicKey, 0.1);
  await sendSol(agentB.publicKey, 0.1);
  const agentAta = await getOrCreateAssociatedTokenAccount(connection, admin, usdcMint, agent.publicKey);
  await mintTo(connection, admin, usdcMint, agentAta.address, admin, 1_000 * 1_000_000);
  const agentBAta = await getOrCreateAssociatedTokenAccount(connection, admin, usdcMint, agentB.publicKey);
  await mintTo(connection, admin, usdcMint, agentBAta.address, admin, 50 * 1_000_000);
  state.attestor = attestor.publicKey.toBase58();
  state.agent = agent.publicKey.toBase58();

  // 5. test phones
  state.verifiers ??= {};
  for (const v of verifierArgs) {
    const owner = new PublicKey(v);
    await sendSol(owner, 0.05);
    const ata = await getOrCreateAssociatedTokenAccount(connection, admin, usdcMint, owner);
    await mintTo(connection, admin, usdcMint, ata.address, admin, 100 * 1_000_000);
    if (!state.verifiers[v]) {
      const d = await mintDeviceToken(connection, admin, deviceGroup, owner);
      state.verifiers[v] = { deviceMint: d.mint.toBase58(), deviceTokenAccount: d.tokenAccount.toBase58() };
    }
    console.log(`verifier ${v} funded; device token ${state.verifiers[v].deviceMint}`);
  }
  state.programId = programId.toBase58();
  writeState(state);

  console.log("\n# ---- paste into web/.env.local and app/.env ----");
  console.log(`NAZAR_PROGRAM_ID=${programId.toBase58()}`);
  console.log(`USDC_MINT=${usdcMint.toBase58()}`);
  console.log(`DEVICE_TOKEN_GROUP=${deviceGroup.toBase58()}`);
  console.log(`TREASURY_TOKEN_ACCOUNT=${treasury.toBase58()}`);
  console.log(`AGENT_SECRET_KEY=$(cat .keys/agent.json)   # paste the JSON array`);
  console.log(`ATTESTOR_SECRET_KEY=$(cat .keys/attestor.json)`);
  console.log(`READER_SECRET_KEY=$(cat .keys/agent-b.json)`);
  console.log(`EXPO_PUBLIC_NAZAR_PROGRAM_ID=${programId.toBase58()}`);
  console.log(`EXPO_PUBLIC_USDC_MINT=${usdcMint.toBase58()}`);
  console.log(`\nprogram: ${explorerAddr(programId, CLUSTER)}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
