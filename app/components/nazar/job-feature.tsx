import { useCallback, useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Image, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { CameraView, useCameraPermissions } from 'expo-camera'
import { useQuery } from '@tanstack/react-query'
import { useMobileWallet } from '@wallet-ui/react-native-web3js'
import { PublicKey } from '@solana/web3.js'
import { Base64 } from 'js-base64'
import * as Haptics from 'expo-haptics'
import { AppPage } from '@/components/app-page'
import { AppText } from '@/components/app-text'
import { AppButton } from '@/components/app-button'
import { api } from '@/utils/nazar-api'
import {
  ANSWER,
  ANSWER_LABEL,
  Evidence,
  computeCommitment,
  evidenceHash,
  evidenceUploadMessage,
  fromHex,
  haversineM,
  randomBytes,
  sha256,
  toHex,
} from '@/utils/nazar-crypto'
import { buildTx, commitAnswerIx, explorerTx, revealAnswerIx } from '@/utils/nazar-program'
import { CommitSecret, loadSecret, saveSecret, updateSecret } from '@/utils/nazar-secrets'
import { currentFix, fmtCountdown, useNazarConfig } from './use-nazar'
import { NAZAR } from './theme'

type Busy = null | 'locating' | 'hashing' | 'signing' | 'uploading' | 'committing' | 'revealing'
const BUSY_LABEL: Record<Exclude<Busy, null>, string> = {
  locating: 'Getting your GPS fix…',
  hashing: 'Hashing photo + evidence…',
  signing: 'Approve the upload signature in your wallet…',
  uploading: 'Uploading evidence (private until reveal)…',
  committing: 'Approve the commit transaction…',
  revealing: 'Approve the reveal transaction…',
}

interface Shot {
  uri: string
  base64: string
  capturedAt: number
}

export function JobFeature({ id }: { id: string }) {
  const { account, connection, signMessage, signAndSendTransaction } = useMobileWallet()
  const config = useNazarConfig()
  const demo = config.data?.demoMode === true
  const [permission, requestPermission] = useCameraPermissions()
  const camera = useRef<CameraView>(null)
  const [shot, setShot] = useState<Shot | null>(null)
  const [answer, setAnswer] = useState<number>(ANSWER.YES)
  const [busy, setBusy] = useState<Busy>(null)
  const [error, setError] = useState<string | null>(null)
  const [secret, setSecret] = useState<CommitSecret | null>(null)
  const [here, setHere] = useState<{ lat: number; lon: number } | null>(null)
  const [now, setNow] = useState(Date.now())

  const detail = useQuery({ queryKey: ['question', id], queryFn: () => api.question(id), refetchInterval: 6000 })
  const q = detail.data?.question
  const events = detail.data?.events ?? []

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    currentFix()
      .then((f) => setHere({ lat: f.lat, lon: f.lon }))
      .catch(() => undefined)
    return () => clearInterval(t)
  }, [])

  const refreshSecret = useCallback(async () => {
    if (q?.onchain_pubkey) setSecret(await loadSecret(q.onchain_pubkey))
  }, [q?.onchain_pubkey])
  useEffect(() => {
    refreshSecret()
  }, [refreshSecret])

  if (detail.isLoading || config.isLoading) return <Loading />
  if (!q || !q.onchain_pubkey || !config.data || !account) {
    return (
      <AppPage>
        <AppText>{detail.error ? String((detail.error as Error).message) : 'This job is not on-chain yet.'}</AppText>
      </AppPage>
    )
  }

  const owner = account.address
  const questionKey = new PublicKey(q.onchain_pubkey)
  const commitEnd = q.commit_deadline ? new Date(q.commit_deadline).getTime() : 0
  const revealEnd = q.reveal_deadline ? new Date(q.reveal_deadline).getTime() : 0
  const onchainLive = q.onchain_status === 'open' || q.onchain_status === 'revealing'
  const commitOpen = q.onchain_status === 'open' && now <= commitEnd && q.commits < 3
  const revealOpen = onchainLive && (q.commits >= 3 || now > commitEnd + 3000) && now <= revealEnd
  const distance = here && q.lat != null && q.lon != null ? haversineM(here.lat, here.lon, q.lat, q.lon) : null
  const resolved = q.onchain_status === 'resolved' || q.onchain_status === 'unresolved'

  async function takePhoto() {
    setError(null)
    try {
      const p = await camera.current?.takePictureAsync({ base64: true, quality: 0.4, shutterSound: false })
      if (!p?.base64) throw new Error('camera returned no image')
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined)
      setShot({ uri: p.uri, base64: p.base64, capturedAt: Math.floor(Date.now() / 1000) })
    } catch (e) {
      setError(String((e as Error).message ?? e))
    }
  }

  async function commit() {
    if (!shot || !q?.onchain_pubkey || !config.data) return
    setError(null)
    try {
      setBusy('locating')
      const fix = await currentFix()

      setBusy('hashing')
      const evidence: Evidence = {
        photo_sha256: toHex(sha256(Base64.toUint8Array(shot.base64))),
        lat_e6: Math.round(fix.lat * 1e6),
        lon_e6: Math.round(fix.lon * 1e6),
        accuracy_m: fix.accuracy,
        captured_at: shot.capturedAt,
        app_version: '1.0.0',
      }
      const eh = evidenceHash(evidence)
      const ehHex = toHex(eh)
      const salt = randomBytes(32)
      const commitment = computeCommitment(questionKey.toBytes(), owner.toBytes(), answer, eh, salt)
      // keep the secrets BEFORE anything goes on-chain: without them we can't reveal
      await saveSecret({ questionPubkey: q.onchain_pubkey, answer, evidence, evidenceHashHex: ehHex, saltHex: toHex(salt) })

      setBusy('signing')
      let sig = await signMessage(new TextEncoder().encode(evidenceUploadMessage(q.onchain_pubkey, ehHex)))
      if (sig.length > 64) sig = sig.slice(sig.length - 64) // wallets may return message ‖ signature

      setBusy('uploading')
      await api.uploadEvidence({
        questionId: q.id,
        verifier: owner.toBase58(),
        evidence,
        evidenceHash: ehHex,
        photoBase64: shot.base64,
        signature: Base64.fromUint8Array(sig),
      })

      setBusy('committing')
      const { transaction, latestBlockhash, minContextSlot } = await buildTx(connection, owner, [
        commitAnswerIx({ programId: config.data.programIdKey, question: questionKey, authority: owner, commitment }),
      ])
      const txSig = await signAndSendTransaction(transaction, minContextSlot)
      await connection.confirmTransaction({ signature: txSig, ...latestBlockhash }, 'confirmed')
      await updateSecret(q.onchain_pubkey, { commitSig: txSig })
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined)
      await refreshSecret()
      api.nudge(q.id).catch(() => undefined)
      detail.refetch()
    } catch (e) {
      setError(String((e as Error).message ?? e))
    } finally {
      setBusy(null)
    }
  }

  async function reveal() {
    if (!secret || !config.data) return
    setError(null)
    try {
      setBusy('revealing')
      const { transaction, latestBlockhash, minContextSlot } = await buildTx(connection, owner, [
        revealAnswerIx({
          programId: config.data.programIdKey,
          question: questionKey,
          authority: owner,
          answer: secret.answer,
          evidenceHash: fromHex(secret.evidenceHashHex),
          salt: fromHex(secret.saltHex),
        }),
      ])
      const txSig = await signAndSendTransaction(transaction, minContextSlot)
      await connection.confirmTransaction({ signature: txSig, ...latestBlockhash }, 'confirmed')
      await updateSecret(secret.questionPubkey, { revealSig: txSig })
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined)
      await refreshSecret()
      api.nudge(q!.id).catch(() => undefined)
      detail.refetch()
    } catch (e) {
      setError(String((e as Error).message ?? e))
    } finally {
      setBusy(null)
    }
  }

  return (
    <AppPage>
      <ScrollView contentContainerStyle={{ gap: 14, paddingBottom: 40 }}>
        <View style={{ gap: 4, marginTop: 8 }}>
          <AppText type="subtitle">{q.building_name ?? 'Building check'}</AppText>
          <AppText style={{ opacity: 0.75 }}>{q.question_text}</AppText>
        </View>

        <View style={styles.stats}>
          <Stat label="bounty" value={`${q.bounty ?? 0.5} tUSDC`} color={NAZAR.saffron} />
          {demo ? (
            <Stat label="location" value="demo" />
          ) : (
            <Stat label="distance" value={distance == null ? '—' : `${Math.round(distance)} m`} color={distance != null && distance > q.radius_m ? NAZAR.bad : NAZAR.text} />
          )}
          <Stat label={commitOpen ? 'commit closes' : 'reveal closes'} value={fmtCountdown(commitOpen ? q.commit_deadline : q.reveal_deadline, now)} />
        </View>
        {demo && (
          <AppText style={{ opacity: 0.7, fontSize: 13 }}>Demo mode: the location check is off for this demo. Photo, time and nameplate are still checked.</AppText>
        )}
        {!demo && distance != null && distance > q.radius_m && (
          <AppText style={{ color: NAZAR.bad, fontSize: 13 }}>
            You need to be within {q.radius_m} m of the building. Evidence from farther away fails attestation and is slashed.
          </AppText>
        )}

        {/* 1. capture + commit */}
        {!secret && commitOpen && (
          <View style={styles.card}>
            <AppText type="defaultSemiBold">1 · Photograph the nameplate or gate</AppText>
            <AppText style={styles.hint}>Camera only. GPS and time are sealed into a hash with the photo.</AppText>
            {!permission?.granted ? (
              <AppButton onPress={() => requestPermission()}>Allow camera</AppButton>
            ) : shot ? (
              <Image source={{ uri: shot.uri }} style={styles.preview} />
            ) : (
              <CameraView ref={camera} style={styles.preview} facing="back" />
            )}
            {permission?.granted && (
              <AppButton variant={shot ? 'tinted' : 'filled'} onPress={() => (shot ? setShot(null) : takePhoto())}>
                {shot ? 'Retake' : 'Capture'}
              </AppButton>
            )}

            <AppText type="defaultSemiBold" style={{ marginTop: 10 }}>
              2 · Does the building match “{q.building_name ?? 'the listing'}”?
            </AppText>
            <View style={styles.answers}>
              {[ANSWER.YES, ANSWER.NO, ANSWER.CANT_TELL].map((a) => (
                <Pressable key={a} onPress={() => setAnswer(a)} style={[styles.answer, answer === a && styles.answerOn]}>
                  <AppText style={{ fontWeight: '700', color: answer === a ? '#fff' : NAZAR.text }}>{ANSWER_LABEL[a]}</AppText>
                </Pressable>
              ))}
            </View>
            <AppText style={styles.hint}>
              Your answer is hidden until everyone has committed. If two of you agree and your evidence passes, you're paid.
            </AppText>
            <AppButton variant="filled" disabled={!shot || !!busy} onPress={() => commit()}>
              Commit answer on Solana
            </AppButton>
          </View>
        )}

        {!secret && !commitOpen && !resolved && (
          <AppText style={{ opacity: 0.7 }}>The commit window for this job has closed.</AppText>
        )}

        {/* 2. committed → reveal */}
        {secret && (
          <View style={styles.card}>
            <AppText type="defaultSemiBold">Your answer: {ANSWER_LABEL[secret.answer]}</AppText>
            {secret.commitSig && (
              <AppText style={styles.link} onPress={() => Linking.openURL(explorerTx(secret.commitSig!, config.data!.cluster))}>
                commit tx ↗
              </AppText>
            )}
            {!secret.revealSig && !revealOpen && !resolved && (
              <AppText style={styles.hint}>
                Committed ({q.commits}/3). Reveal opens when 3 verifiers have committed or in {fmtCountdown(q.commit_deadline, now)}.
              </AppText>
            )}
            {!secret.revealSig && revealOpen && (
              <AppButton variant="filled" disabled={!!busy} onPress={() => reveal()}>
                Reveal my answer
              </AppButton>
            )}
            {secret.revealSig && (
              <AppText style={styles.link} onPress={() => Linking.openURL(explorerTx(secret.revealSig!, config.data!.cluster))}>
                revealed ✓ reveal tx ↗
              </AppText>
            )}
            {resolved && <Outcome status={q.onchain_status!} answer={q.answer} mine={secret.answer} revealed={!!secret.revealSig} bounty={q.bounty} />}
          </View>
        )}

        {busy && (
          <View style={styles.busy}>
            <ActivityIndicator color={NAZAR.iris} />
            <AppText style={{ flex: 1 }}>{BUSY_LABEL[busy]}</AppText>
          </View>
        )}
        {error && <AppText style={{ color: NAZAR.bad }}>{error}</AppText>}

        <View style={{ gap: 6 }}>
          <AppText type="defaultSemiBold">Timeline</AppText>
          {events.slice(-8).map((e) => (
            <AppText key={e.id} style={{ fontSize: 13, opacity: 0.8 }}>
              • {e.title}
            </AppText>
          ))}
        </View>
      </ScrollView>
    </AppPage>
  )
}

function Outcome({
  status,
  answer,
  mine,
  revealed,
  bounty,
}: {
  status: string
  answer: number | null
  mine: number
  revealed: boolean
  bounty: number | null
}) {
  if (status === 'unresolved') return <AppText style={styles.hint}>Unresolved: no quorum. The agent was refunded; no one was paid.</AppText>
  if (!revealed) return <AppText style={{ color: NAZAR.bad }}>You didn't reveal in time, so part of your stake was slashed.</AppText>
  if (answer === mine)
    return (
      <AppText style={{ color: NAZAR.ok, fontWeight: '700' }}>
        Resolved {ANSWER_LABEL[answer!]}: you agreed with the quorum. +{bounty ?? 0.5} tUSDC
      </AppText>
    )
  return <AppText style={{ color: NAZAR.bad }}>Resolved {ANSWER_LABEL[answer ?? 2]}: your answer didn't match the quorum.</AppText>
}

function Stat({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View style={styles.stat}>
      <AppText style={{ fontWeight: '700', fontSize: 17, color: color ?? NAZAR.text }}>{value}</AppText>
      <AppText style={{ fontSize: 11, opacity: 0.6 }}>{label}</AppText>
    </View>
  )
}

function Loading() {
  return (
    <AppPage>
      <ActivityIndicator style={{ marginTop: 40 }} />
    </AppPage>
  )
}

const styles = StyleSheet.create({
  card: { gap: 10, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: NAZAR.line, backgroundColor: NAZAR.card },
  preview: { width: '100%', aspectRatio: 3 / 4, borderRadius: 12, overflow: 'hidden', backgroundColor: '#000' },
  hint: { fontSize: 13, opacity: 0.65 },
  answers: { flexDirection: 'row', gap: 8 },
  answer: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 12, borderWidth: 1, borderColor: NAZAR.line },
  answerOn: { backgroundColor: NAZAR.nazar, borderColor: NAZAR.nazar },
  stats: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, alignItems: 'center', padding: 10, borderRadius: 12, borderWidth: 1, borderColor: NAZAR.line },
  busy: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 12, backgroundColor: NAZAR.card },
  link: { color: NAZAR.iris, fontSize: 13 },
})
