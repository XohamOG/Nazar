import { DarkTheme } from 'expo-router'

export const NAZAR = {
  ink: '#0a1024',
  card: '#141c3d',
  line: 'rgba(160,182,255,0.18)',
  text: '#e8ecff',
  muted: '#9aa6d6',
  nazar: '#2f6bff',
  iris: '#bfe3ff',
  saffron: '#ffb547',
  ok: '#3ddc97',
  bad: '#ff6b81',
}

export const NazarTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: NAZAR.nazar,
    background: NAZAR.ink,
    card: '#0f1630',
    text: NAZAR.text,
    border: NAZAR.line,
    notification: NAZAR.saffron,
  },
}
