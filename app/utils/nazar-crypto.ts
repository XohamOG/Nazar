/**
 * Must hash exactly like web/lib/shared.ts and the on-chain program:
 *   evidence_hash = sha256(canonical_json(evidence))
 *   commitment    = sha256(question ‖ verifier ‖ answer ‖ evidence_hash ‖ salt)
 */
import { sha256 as nobleSha256 } from '@noble/hashes/sha256'

export const ANSWER = { NO: 0, YES: 1, CANT_TELL: 2 } as const
export const ANSWER_LABEL: Record<number, string> = { 0: 'NO', 1: 'YES', 2: "CAN'T TELL" }

export interface Evidence {
  photo_sha256: string
  lat_e6: number
  lon_e6: number
  accuracy_m: number
  captured_at: number
  app_version: string
}

const utf8 = (s: string) => new TextEncoder().encode(s)

export function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let o = 0
  for (const p of parts) {
    out.set(p, o)
    o += p.length
  }
  return out
}

export const sha256 = (...parts: Uint8Array[]): Uint8Array => nobleSha256(concat(...parts))

export const toHex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')
export const fromHex = (h: string) => new Uint8Array((h.match(/.{2}/g) ?? []).map((x) => parseInt(x, 16)))

/** JSON with sorted keys, no whitespace. */
export function canonicalJson(obj: object): string {
  const rec = obj as Record<string, unknown>
  const sorted: Record<string, unknown> = {}
  for (const k of Object.keys(rec).sort()) sorted[k] = rec[k]
  return JSON.stringify(sorted)
}

export const evidenceHash = (e: Evidence): Uint8Array => sha256(utf8(canonicalJson(e)))

export const computeCommitment = (
  question: Uint8Array,
  verifier: Uint8Array,
  answer: number,
  evidence: Uint8Array,
  salt: Uint8Array,
): Uint8Array => sha256(question, verifier, new Uint8Array([answer]), evidence, salt)

export const evidenceUploadMessage = (questionPubkey: string, evidenceHashHex: string) =>
  `nazar-evidence:${questionPubkey}:${evidenceHashHex}`

export function randomBytes(n: number): Uint8Array {
  const b = new Uint8Array(n)
  globalThis.crypto.getRandomValues(b)
  return b
}

export function haversineM(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000
  const r = (d: number) => (d * Math.PI) / 180
  const a = Math.sin(r(lat2 - lat1) / 2) ** 2 + Math.cos(r(lat1)) * Math.cos(r(lat2)) * Math.sin(r(lon2 - lon1) / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(a))
}
