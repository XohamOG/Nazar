/**
 * Commit secrets (answer, evidence, salt) stay on the device in secure storage until reveal.
 * Losing them means the verifier can't reveal and gets slashed, so they're written BEFORE the commit tx is sent.
 */
import * as SecureStore from 'expo-secure-store'
import type { Evidence } from './nazar-crypto'

export interface CommitSecret {
  questionPubkey: string
  answer: number
  evidence: Evidence
  evidenceHashHex: string
  saltHex: string
  commitSig?: string
  revealSig?: string
}

const key = (questionPubkey: string) => `nazar_commit_${questionPubkey}`

export async function saveSecret(s: CommitSecret) {
  await SecureStore.setItemAsync(key(s.questionPubkey), JSON.stringify(s))
}

export async function loadSecret(questionPubkey: string): Promise<CommitSecret | null> {
  const v = await SecureStore.getItemAsync(key(questionPubkey))
  return v ? (JSON.parse(v) as CommitSecret) : null
}

export async function updateSecret(questionPubkey: string, patch: Partial<CommitSecret>) {
  const cur = await loadSecret(questionPubkey)
  if (cur) await saveSecret({ ...cur, ...patch })
}
