import { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native'
import { useQuery } from '@tanstack/react-query'
import { router } from 'expo-router'
import * as Notifications from 'expo-notifications'
import * as Haptics from 'expo-haptics'
import { AppPage } from '@/components/app-page'
import { AppText } from '@/components/app-text'
import { AppButton } from '@/components/app-button'
import { api, Job } from '@/utils/nazar-api'
import { fmtCountdown, useLocationFix, useNazarConfig } from './use-nazar'
import { NAZAR } from './theme'

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
})

export function JobsFeature() {
  const fix = useLocationFix()
  const [now, setNow] = useState(Date.now())
  const seen = useRef<Set<string> | null>(null)

  const jobs = useQuery({
    queryKey: ['jobs', fix.data?.lat, fix.data?.lon],
    enabled: !!fix.data,
    queryFn: () => api.nearby(fix.data!.lat, fix.data!.lon, 15),
    refetchInterval: 8000,
  })

  useEffect(() => {
    Notifications.requestPermissionsAsync().catch(() => undefined)
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])

  // Notify when a new job shows up nearby (local notification + haptic).
  useEffect(() => {
    if (!jobs.data) return
    const ids = new Set(jobs.data.map((j) => j.id))
    if (seen.current) {
      for (const j of jobs.data) {
        if (!seen.current.has(j.id) && j.phase === 'commit') {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined)
          Notifications.scheduleNotificationAsync({
            content: {
              title: `New Nazar job · ${j.bounty ?? 0.5} tUSDC`,
              body: `${j.building_name ?? 'A building'}: photograph the nameplate and lock in your answer.`,
              data: { id: j.id },
            },
            trigger: null,
          }).catch(() => undefined)
        }
      }
    }
    seen.current = ids
  }, [jobs.data])

  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((r) => {
      const id = r.notification.request.content.data?.id
      if (typeof id === 'string') router.push(`/job/${id}`)
    })
    return () => sub.remove()
  }, [])

  return (
    <AppPage>
      <ScrollView
        contentContainerStyle={{ gap: 12, paddingBottom: 32 }}
        refreshControl={
          <RefreshControl
            refreshing={jobs.isFetching && !jobs.isLoading}
            onRefresh={() => {
              fix.refetch()
              jobs.refetch()
            }}
          />
        }
      >
        <View style={{ gap: 4, marginTop: 8 }}>
          <AppText type="title">Nearby jobs</AppText>
          <AppText style={{ opacity: 0.7 }}>
            AI agents pay for verified answers. Photograph the nameplate, commit your answer, reveal, get paid.
          </AppText>
        </View>

        {fix.isLoading && <ActivityIndicator />}
        {fix.error && (
          <View style={{ gap: 8 }}>
            <AppText style={{ color: NAZAR.bad }}>{String((fix.error as Error).message)}</AppText>
            <AppButton onPress={() => fix.refetch()}>Allow location</AppButton>
          </View>
        )}
        {jobs.error && <AppText style={{ color: NAZAR.bad }}>{String((jobs.error as Error).message)}</AppText>}
        {jobs.data?.length === 0 && (
          <AppText style={{ opacity: 0.6 }}>No open jobs within 15 km right now. Pull to refresh.</AppText>
        )}
        {jobs.data?.map((j) => <JobCard key={j.id} job={j} now={now} />)}
      </ScrollView>
    </AppPage>
  )
}

function JobCard({ job, now }: { job: Job; now: number }) {
  const demo = useNazarConfig().data?.demoMode === true
  const phaseLabel = job.phase === 'commit' ? 'Taking answers' : job.phase === 'reveal' ? 'Reveal open' : 'Closed'
  const deadline = job.phase === 'commit' ? job.commit_deadline : job.reveal_deadline
  return (
    <Pressable onPress={() => router.push(`/job/${job.id}`)} style={({ pressed }) => [styles.card, pressed && { opacity: 0.7 }]}>
      <View style={styles.row}>
        <AppText type="defaultSemiBold" style={{ flex: 1 }}>
          {job.building_name ?? 'Building check'}
        </AppText>
        <AppText style={{ color: NAZAR.saffron, fontWeight: '700' }}>{job.bounty ?? 0.5} tUSDC</AppText>
      </View>
      <AppText style={{ opacity: 0.75, fontSize: 14 }}>{job.question_text}</AppText>
      <View style={styles.row}>
        <AppText style={styles.meta}>{demo ? 'demo job' : `${Math.round(job.distance_m)} m away`}</AppText>
        <AppText style={styles.meta}>
          {phaseLabel} · {fmtCountdown(deadline, now)}
        </AppText>
        <AppText style={styles.meta}>{job.commits}/3 committed</AppText>
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  card: {
    gap: 6,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: NAZAR.line,
    backgroundColor: NAZAR.card,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  meta: { fontSize: 12, opacity: 0.7 },
})
