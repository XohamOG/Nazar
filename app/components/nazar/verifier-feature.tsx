import { useState } from 'react'
import { ActivityIndicator, Linking, RefreshControl, ScrollView, StyleSheet, View } from 'react-native'
import { useQuery } from '@tanstack/react-query'
import { useMobileWallet } from '@wallet-ui/react-native-web3js'
import Clipboard from '@react-native-clipboard/clipboard'
import { AppPage } from '@/components/app-page'
import { AppText } from '@/components/app-text'
import { AppButton } from '@/components/app-button'
import { api } from '@/utils/nazar-api'
import { buildTx, explorerTx, fetchVerifier, findDeviceToken, registerVerifierIx, tokenBalance } from '@/utils/nazar-program'
import { ellipsify } from '@/utils/ellipsify'
import { currentFix, useNazarConfig } from './use-nazar'
import { NAZAR } from './theme'

const SEEKER_GENESIS_GROUP = 'GT22s89nU4iWFkNXj1Bw6uYhJJWDRPpShHt4Bk8f99Te'

export function VerifierFeature() {
  const { account, connection, signAndSendTransaction } = useMobileWallet()
  const config = useNazarConfig()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [lastTx, setLastTx] = useState<string | null>(null)

  const state = useQuery({
    queryKey: ['verifier-state', account?.address.toBase58(), config.data?.programId],
    enabled: !!account && !!config.data,
    queryFn: async () => {
      const c = config.data!
      const owner = account!.address
      const [verifier, balance, device] = await Promise.all([
        fetchVerifier(connection, c.programIdKey, owner),
        tokenBalance(connection, c.usdcMintKey, owner),
        c.deviceGroupKey ? findDeviceToken(connection, owner, c.deviceGroupKey) : Promise.resolve(null),
      ])
      return { verifier, balance, device }
    },
  })

  async function register() {
    if (!account || !config.data || !state.data?.device) return
    setBusy(true)
    setError(null)
    try {
      const owner = account.address
      const { transaction, latestBlockhash, minContextSlot } = await buildTx(connection, owner, [
        registerVerifierIx({
          programId: config.data.programIdKey,
          authority: owner,
          deviceMint: state.data.device.mint,
          deviceTokenAccount: state.data.device.tokenAccount,
          usdcMint: config.data.usdcMintKey,
        }),
      ])
      const sig = await signAndSendTransaction(transaction, minContextSlot)
      await connection.confirmTransaction({ signature: sig, ...latestBlockhash }, 'confirmed')
      setLastTx(sig)
      const fix = await currentFix().catch(() => null)
      api
        .reportVerifier({ wallet: owner.toBase58(), deviceMint: state.data.device.mint.toBase58(), tx: sig, lat: fix?.lat, lon: fix?.lon })
        .catch(() => undefined)
      await state.refetch()
    } catch (e) {
      setError(String((e as Error).message ?? e))
    } finally {
      setBusy(false)
    }
  }

  if (!account) return null
  const s = state.data
  const group = config.data?.deviceTokenGroup

  return (
    <AppPage>
      <ScrollView
        contentContainerStyle={{ gap: 14, paddingBottom: 32 }}
        refreshControl={
          <RefreshControl
            refreshing={state.isFetching}
            onRefresh={() => {
              state.refetch()
            }}
          />
        }
      >
        <View style={{ gap: 4, marginTop: 8 }}>
          <AppText type="title">Verifier</AppText>
          <AppText style={{ opacity: 0.7 }}>One phone, one verifier. Your device token proves it.</AppText>
        </View>

        {(state.isLoading || config.isLoading) && <ActivityIndicator />}
        {(state.error || config.error) && (
          <AppText style={{ color: NAZAR.bad }}>{String(((state.error ?? config.error) as Error).message)}</AppText>
        )}

        {s?.verifier ? (
          <View style={styles.card}>
            <AppText type="defaultSemiBold" style={{ color: NAZAR.ok }}>
              Registered ✓
            </AppText>
            <View style={styles.grid}>
              <Stat label="stake" value={`${(s.verifier.stake / 1e6).toFixed(2)}`} />
              <Stat label="reputation" value={String(s.verifier.reputation)} />
              <Stat label="jobs done" value={String(s.verifier.jobsDone)} />
              <Stat label="slashed" value={String(s.verifier.jobsFailed)} />
            </View>
            <AppText style={styles.hint}>Device token {ellipsify(s.verifier.deviceMint.toBase58(), 6)}</AppText>
            <AppText style={styles.hint}>Wallet balance: {s.balance.toFixed(2)} tUSDC</AppText>
          </View>
        ) : s ? (
          <View style={styles.card}>
            <AppText type="defaultSemiBold">Register as a verifier</AppText>
            <AppText style={styles.hint}>
              Registration locks a 1 tUSDC stake and claims your device token on-chain, so one phone can never act as two
              verifiers.
            </AppText>
            <Row ok={!!s.device} text={s.device ? `Device token found: ${ellipsify(s.device.mint.toBase58(), 6)}` : 'No device token in this wallet'} />
            <Row ok={s.balance >= 1} text={`tUSDC balance: ${s.balance.toFixed(2)} (needs 1.00 for stake)`} />
            {!s.device && (
              <AppText style={styles.hint}>
                {group === SEEKER_GENESIS_GROUP
                  ? 'Connect the Seed Vault wallet that holds your Seeker Genesis Token.'
                  : 'On devnet the team issues device tokens: send them your address (tap to copy).'}
              </AppText>
            )}
            <AppText style={styles.link} onPress={() => Clipboard.setString(account.address.toBase58())}>
              {account.address.toBase58()}
            </AppText>
            <AppButton variant="filled" disabled={busy || !s.device || s.balance < 1} onPress={() => register()}>
              {busy ? 'Approve in your wallet…' : 'Register (stake 1 tUSDC)'}
            </AppButton>
          </View>
        ) : null}

        {lastTx && config.data && (
          <AppText style={styles.link} onPress={() => Linking.openURL(explorerTx(lastTx, config.data!.cluster))}>
            register_verifier tx ↗
          </AppText>
        )}
        {error && <AppText style={{ color: NAZAR.bad }}>{error}</AppText>}

        {config.data && (
          <View style={styles.card}>
            <AppText type="defaultSemiBold">Network</AppText>
            <AppText style={styles.hint}>Cluster: {config.data.cluster}</AppText>
            <AppText style={styles.hint}>Program: {ellipsify(config.data.programId, 8)}</AppText>
            <AppText style={styles.hint}>
              Device group: {group ? (group === SEEKER_GENESIS_GROUP ? 'Seeker Genesis Token' : `${ellipsify(group, 6)} (devnet mock)`) : 'not required'}
            </AppText>
          </View>
        )}
      </ScrollView>
    </AppPage>
  )
}

function Row({ ok, text }: { ok: boolean; text: string }) {
  return (
    <AppText style={{ color: ok ? NAZAR.ok : NAZAR.muted, fontSize: 14 }}>
      {ok ? '✓' : '○'} {text}
    </AppText>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <AppText style={{ fontWeight: '700', fontSize: 18 }}>{value}</AppText>
      <AppText style={{ fontSize: 11, opacity: 0.6 }}>{label}</AppText>
    </View>
  )
}

const styles = StyleSheet.create({
  card: { gap: 10, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: NAZAR.line, backgroundColor: NAZAR.card },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stat: { flexBasis: '47%', flexGrow: 1, alignItems: 'center', padding: 10, borderRadius: 12, borderWidth: 1, borderColor: NAZAR.line },
  hint: { fontSize: 13, opacity: 0.65 },
  link: { color: NAZAR.iris, fontSize: 12 },
})
