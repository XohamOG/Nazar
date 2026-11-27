import { useQuery } from '@tanstack/react-query'
import { PublicKey } from '@solana/web3.js'
import * as Location from 'expo-location'
import { api } from '@/utils/nazar-api'

export function useNazarConfig() {
  return useQuery({
    queryKey: ['nazar-config'],
    queryFn: async () => {
      const c = await api.config()
      return {
        ...c,
        programIdKey: new PublicKey(c.programId),
        usdcMintKey: new PublicKey(c.usdcMint),
        deviceGroupKey: c.deviceTokenGroup ? new PublicKey(c.deviceTokenGroup) : null,
      }
    },
    staleTime: 5 * 60_000,
  })
}

export interface Fix {
  lat: number
  lon: number
  accuracy: number
}

export async function currentFix(): Promise<Fix> {
  const perm = await Location.requestForegroundPermissionsAsync()
  if (perm.status !== 'granted') throw new Error('Location permission is needed to find and verify jobs')
  const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High })
  return { lat: p.coords.latitude, lon: p.coords.longitude, accuracy: Math.round(p.coords.accuracy ?? 0) }
}

export function useLocationFix() {
  return useQuery({ queryKey: ['location-fix'], queryFn: currentFix, staleTime: 30_000, retry: 1 })
}

export const fmtCountdown = (iso: string | null | undefined, now: number) => {
  if (!iso) return '—'
  const s = Math.round((new Date(iso).getTime() - now) / 1000)
  if (s <= 0) return 'closed'
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
