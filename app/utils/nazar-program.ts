/**
 * Minimal Nazar program client for React Native: PDAs, the three instructions a verifier
 * signs (register, commit, reveal), the device-token lookup and Verifier decoding.
 * Discriminators and account order come from target/idl/nazar.json.
 */
import {
  Connection,
  PublicKey,
  SystemProgram,
  TransactionInstruction,
  TransactionMessage,
  VersionedTransaction,
} from '@solana/web3.js'
import {
  TOKEN_2022_PROGRAM_ID,
  TOKEN_PROGRAM_ID,
  getAssociatedTokenAddressSync,
  getMint,
  getTokenGroupMemberState,
} from '@solana/spl-token'
import { Buffer } from 'buffer'
import { concat } from './nazar-crypto'

const DISC = {
  registerVerifier: Uint8Array.from([67, 234, 172, 169, 184, 188, 145, 156]),
  commitAnswer: Uint8Array.from([119, 52, 56, 79, 116, 29, 97, 31]),
  revealAnswer: Uint8Array.from([238, 203, 43, 175, 46, 127, 5, 50]),
  verifierAccount: Uint8Array.from([195, 177, 185, 71, 72, 61, 77, 112]),
}

const enc = (s: string) => new TextEncoder().encode(s)

export function pdas(programId: PublicKey) {
  const find = (seeds: Uint8Array[]) => PublicKey.findProgramAddressSync(seeds, programId)[0]
  return {
    config: () => find([enc('config')]),
    verifier: (a: PublicKey) => find([enc('verifier'), a.toBytes()]),
    sgtClaim: (mint: PublicKey) => find([enc('sgt'), mint.toBytes()]),
    stakeVault: (a: PublicKey) => find([enc('stake'), a.toBytes()]),
    commitment: (q: PublicKey, v: PublicKey) => find([enc('commit'), q.toBytes(), v.toBytes()]),
  }
}

const meta = (pubkey: PublicKey, isWritable = false, isSigner = false) => ({ pubkey, isWritable, isSigner })

export function registerVerifierIx(a: {
  programId: PublicKey
  authority: PublicKey
  deviceMint: PublicKey
  deviceTokenAccount: PublicKey
  usdcMint: PublicKey
}): TransactionInstruction {
  const p = pdas(a.programId)
  return new TransactionInstruction({
    programId: a.programId,
    keys: [
      meta(p.config()),
      meta(p.verifier(a.authority), true),
      meta(p.sgtClaim(a.deviceMint), true),
      meta(a.deviceMint),
      meta(a.deviceTokenAccount),
      meta(p.stakeVault(a.authority), true),
      meta(getAssociatedTokenAddressSync(a.usdcMint, a.authority), true),
      meta(a.usdcMint),
      meta(a.authority, true, true),
      meta(TOKEN_PROGRAM_ID),
      meta(SystemProgram.programId),
    ],
    data: Buffer.from(DISC.registerVerifier),
  })
}

export function commitAnswerIx(a: {
  programId: PublicKey
  question: PublicKey
  authority: PublicKey
  commitment: Uint8Array
}): TransactionInstruction {
  const p = pdas(a.programId)
  return new TransactionInstruction({
    programId: a.programId,
    keys: [
      meta(p.config()),
      meta(a.question, true),
      meta(p.verifier(a.authority), true),
      meta(p.commitment(a.question, a.authority), true),
      meta(a.authority, true, true),
      meta(SystemProgram.programId),
    ],
    data: Buffer.from(concat(DISC.commitAnswer, a.commitment)),
  })
}

export function revealAnswerIx(a: {
  programId: PublicKey
  question: PublicKey
  authority: PublicKey
  answer: number
  evidenceHash: Uint8Array
  salt: Uint8Array
}): TransactionInstruction {
  const p = pdas(a.programId)
  return new TransactionInstruction({
    programId: a.programId,
    keys: [meta(a.question, true), meta(p.commitment(a.question, a.authority), true), meta(a.authority, false, true)],
    data: Buffer.from(concat(DISC.revealAnswer, new Uint8Array([a.answer]), a.evidenceHash, a.salt)),
  })
}

export async function buildTx(connection: Connection, payer: PublicKey, ixs: TransactionInstruction[]) {
  const {
    context: { slot: minContextSlot },
    value: latestBlockhash,
  } = await connection.getLatestBlockhashAndContext()
  const message = new TransactionMessage({
    payerKey: payer,
    recentBlockhash: latestBlockhash.blockhash,
    instructions: ixs,
  }).compileToLegacyMessage()
  return { transaction: new VersionedTransaction(message), latestBlockhash, minContextSlot }
}

/**
 * Finds a Token-2022 device token owned by `owner` whose mint is a member of `group`
 * (Seeker Genesis Token group on mainnet, the Nazar mock group on devnet).
 */
export async function findDeviceToken(
  connection: Connection,
  owner: PublicKey,
  group: PublicKey,
): Promise<{ mint: PublicKey; tokenAccount: PublicKey } | null> {
  const res = await connection.getParsedTokenAccountsByOwner(owner, { programId: TOKEN_2022_PROGRAM_ID })
  for (const { pubkey, account } of res.value) {
    const info = (account.data as { parsed?: { info?: { mint: string; tokenAmount?: { amount: string; decimals: number } } } })
      .parsed?.info
    if (!info || info.tokenAmount?.amount !== '1' || info.tokenAmount?.decimals !== 0) continue
    const mint = new PublicKey(info.mint)
    try {
      const m = await getMint(connection, mint, 'confirmed', TOKEN_2022_PROGRAM_ID)
      const member = getTokenGroupMemberState(m)
      if (member?.group && member.group.equals(group)) return { mint, tokenAccount: pubkey }
    } catch {
      // not a mint we can parse; skip
    }
  }
  return null
}

export interface VerifierAccount {
  authority: PublicKey
  deviceMint: PublicKey
  stake: number
  reputation: number
  jobsDone: number
  jobsFailed: number
  activeCommits: number
}

export async function fetchVerifier(
  connection: Connection,
  programId: PublicKey,
  authority: PublicKey,
): Promise<VerifierAccount | null> {
  const info = await connection.getAccountInfo(pdas(programId).verifier(authority), 'confirmed')
  if (!info) return null
  const d = Buffer.from(info.data)
  if (!DISC.verifierAccount.every((b, i) => d[i] === b)) return null
  let o = 8
  const authorityKey = new PublicKey(Uint8Array.from(d.subarray(o, (o += 32))))
  const deviceMint = new PublicKey(Uint8Array.from(d.subarray(o, (o += 32))))
  const stake = Number(d.readBigUInt64LE(o))
  o += 8
  const reputation = d.readInt32LE(o)
  o += 4
  const jobsDone = d.readUInt32LE(o)
  o += 4
  const jobsFailed = d.readUInt32LE(o)
  o += 4
  const activeCommits = d.readUInt16LE(o)
  return { authority: authorityKey, deviceMint, stake, reputation, jobsDone, jobsFailed, activeCommits }
}

export async function tokenBalance(connection: Connection, mint: PublicKey, owner: PublicKey): Promise<number> {
  try {
    const r = await connection.getTokenAccountBalance(getAssociatedTokenAddressSync(mint, owner), 'confirmed')
    return Number(r.value.uiAmount ?? 0)
  } catch {
    return 0
  }
}

export const explorerTx = (sig: string, cluster = 'devnet') => `https://explorer.solana.com/tx/${sig}?cluster=${cluster}`
