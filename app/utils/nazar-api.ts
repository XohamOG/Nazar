import { API_BASE_URL } from '@/constants/app-config'
import type { Evidence } from './nazar-crypto'

export interface NazarConfig {
  cluster: string
  rpcUrl: string
  programId: string
  usdcMint: string
  deviceTokenGroup: string | null
  /** Server is in demo mode: no location check, every open job is listed. */
  demoMode?: boolean
}

export interface Job {
  id: string
  question_text: string
  building_name: string | null
  subject_url: string
  lat: number
  lon: number
  radius_m: number
  bounty: number | null
  onchain_pubkey: string
  onchain_status: string
  commit_deadline: string
  reveal_deadline: string
  commits: number
  distance_m: number
  phase: 'commit' | 'reveal' | 'closed'
}

export interface LadderEvent {
  id: number
  created_at: string
  step: string
  status: string
  title: string
  detail: Record<string, unknown> | null
  tx_sig: string | null
}

export interface QuestionDetail {
  question: {
    id: string
    stage: string
    question_text: string
    building_name: string | null
    subject_url: string
    lat: number | null
    lon: number | null
    radius_m: number
    bounty: number | null
    answer: number | null
    onchain_pubkey: string | null
    onchain_status: string | null
    commit_deadline: string | null
    reveal_deadline: string | null
    commits: number
    reveals: number
    attested: number
  }
  events: LadderEvent[]
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error((body as { error?: string }).error ?? `${res.status} ${path}`)
  return body as T
}

export const api = {
  config: () => call<NazarConfig>('/api/config'),
  nearby: (lat: number, lon: number, km = 10) =>
    call<{ jobs: Job[] }>(`/api/questions/nearby?lat=${lat}&lon=${lon}&km=${km}`).then((r) => r.jobs),
  question: (id: string) => call<QuestionDetail>(`/api/questions/${id}`),
  uploadEvidence: (b: {
    questionId: string
    verifier: string
    evidence: Evidence
    evidenceHash: string
    photoBase64: string
    signature: string
  }) => call<{ ok: boolean }>('/api/evidence/upload', { method: 'POST', body: JSON.stringify(b) }),
  nudge: (questionId: string) =>
    call<{ ok: boolean; stage?: string }>('/api/evidence/revealed', { method: 'POST', body: JSON.stringify({ questionId }) }),
  reportVerifier: (b: { wallet: string; deviceMint?: string; tx?: string; lat?: number; lon?: number }) =>
    call<{ ok: boolean }>('/api/verifiers', { method: 'POST', body: JSON.stringify(b) }),
}
