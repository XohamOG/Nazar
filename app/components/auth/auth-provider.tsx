import { createContext, type PropsWithChildren, use, useMemo } from 'react'
import { useMobileWallet } from '@wallet-ui/react-native-web3js'
import { AppConfig } from '@/constants/app-config'
import { useMutation } from '@tanstack/react-query'

export interface AuthState {
  isAuthenticated: boolean
  signIn: () => Promise<void>
  signOut: () => Promise<void>
}

const Context = createContext<AuthState>({} as AuthState)

export function useAuth() {
  const value = use(Context)
  if (!value) {
    throw new Error('useAuth must be wrapped in a <AuthProvider />')
  }

  return value
}

function isUserDecline(error: unknown): boolean {
  const msg = String((error as { message?: string })?.message ?? error).toLowerCase()
  return msg.includes('declin') || msg.includes('cancel') || msg.includes('reject')
}

function useSignInMutation() {
  const { signIn, connect } = useMobileWallet()

  return useMutation({
    mutationFn: async () => {
      const domain = AppConfig.uri.replace(/^[a-z]+:\/\//i, '').split('/')[0] // RN's URL has no .host
      try {
        // Sign-In With Solana: one wallet prompt that connects and signs a login message.
        await signIn({
          domain,
          uri: AppConfig.uri,
          statement: 'Sign in to Nazar to verify places near you and get paid on Solana devnet.',
        })
      } catch (error) {
        if (isUserDecline(error)) throw error
        // Some wallets approve the connection but don't return a Sign-In-With-Solana result
        // (or reject the sign-in payload). Fall back to a plain Mobile Wallet Adapter connect;
        // every transaction and the evidence upload are still signed in the wallet.
        console.log('signIn failed, falling back to connect()', error)
        await connect()
      }
    },
  })
}

export function AuthProvider({ children }: PropsWithChildren) {
  const { accounts, disconnect } = useMobileWallet()
  const signInMutation = useSignInMutation()

  const value: AuthState = useMemo(
    () => ({
      signIn: async () => await signInMutation.mutateAsync(),
      signOut: async () => await disconnect(),
      isAuthenticated: (accounts?.length ?? 0) > 0,
      isLoading: signInMutation.isPending,
    }),
    [accounts, disconnect, signInMutation],
  )

  return <Context value={value}>{children}</Context>
}
