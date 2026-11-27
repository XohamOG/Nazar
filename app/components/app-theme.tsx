import { PropsWithChildren } from 'react'
import { ThemeProvider } from 'expo-router'
import { NazarTheme } from '@/components/nazar/theme'

// Nazar is dark-only: cobalt on deep navy, like the amulet.
export function useAppTheme() {
  return {
    colorScheme: 'dark' as const,
    isDark: true,
    theme: NazarTheme,
  }
}

export function AppTheme({ children }: PropsWithChildren) {
  return <ThemeProvider value={NazarTheme}>{children}</ThemeProvider>
}
