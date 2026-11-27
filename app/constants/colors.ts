/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://reactnativeunistyles.vercel.app), etc.
 */

const tintColorLight = '#0a7ea4'

export const Colors = {
  light: {
    background: '#fff',
    border: '#e0e0e0',
    icon: '#687076',
    tabIconDefault: '#687076',
    tabIconSelected: tintColorLight,
    text: '#11181C',
    tint: tintColorLight,
  },
  // Nazar palette (cobalt on deep navy)
  dark: {
    background: '#0a1024',
    border: 'rgba(160,182,255,0.18)',
    icon: '#9aa6d6',
    tabIconDefault: '#9aa6d6',
    tabIconSelected: '#5fa8ff',
    text: '#e8ecff',
    tint: '#2f6bff',
  },
}
