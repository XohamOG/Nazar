import { clusterApiUrl } from '@solana/web3.js'
import { Cluster } from '@/components/cluster/cluster'
import { ClusterNetwork } from '@/components/cluster/cluster-network'

/** Nazar server (the web/ app on Vercel). Everything else (program ID, mint, device group) comes from /api/config. */
export const API_BASE_URL = (process.env.EXPO_PUBLIC_API_BASE_URL ?? 'https://nazar-plum.vercel.app').replace(/\/$/, '')

export class AppConfig {
  static name = 'Nazar'
  // Sign-In-With-Solana domain shown in the wallet
  static uri = API_BASE_URL
  static clusters: Cluster[] = [
    {
      id: 'solana:devnet',
      name: 'Devnet',
      endpoint: process.env.EXPO_PUBLIC_SOLANA_RPC_URL ?? clusterApiUrl('devnet'),
      network: ClusterNetwork.Devnet,
    },
  ]
}
