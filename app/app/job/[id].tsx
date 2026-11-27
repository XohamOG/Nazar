import { Stack, useLocalSearchParams } from 'expo-router'
import { JobFeature } from '@/components/nazar/job-feature'

export default function JobScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return (
    <>
      <Stack.Screen options={{ headerShown: true, title: 'Verify' }} />
      <JobFeature id={String(id)} />
    </>
  )
}
