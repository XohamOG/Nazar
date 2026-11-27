import { Tabs } from 'expo-router'
import React from 'react'
import { UiIconSymbol } from '@/components/ui/ui-icon-symbol'

export default function TabLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Jobs',
          tabBarIcon: ({ color }) => <UiIconSymbol size={28} name="eye.fill" color={color as string} />,
        }}
      />
      <Tabs.Screen
        name="verifier"
        options={{
          title: 'Verifier',
          tabBarIcon: ({ color }) => <UiIconSymbol size={28} name="checkmark.seal.fill" color={color as string} />,
        }}
      />
      <Tabs.Screen
        name="account"
        options={{
          title: 'Wallet',
          tabBarIcon: ({ color }) => <UiIconSymbol size={28} name="wallet.pass.fill" color={color as string} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          tabBarIcon: ({ color }) => <UiIconSymbol size={28} name="gearshape.fill" color={color as string} />,
        }}
      />
    </Tabs>
  )
}
