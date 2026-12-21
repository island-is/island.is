import { useNavigationState } from '@react-navigation/native'
import React from 'react'
import {
  Image,
  Platform,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native'
import { useTheme } from 'styled-components'

import { useAuthStore } from '@/stores/auth-store'
import splashImage from '../../../assets/images/island_is/splashscreen.png'

const SPLASH_IMAGE_SIZE = 200

/**
 * Looks like the splash screen. The lock shows it until the check on return
 * decides, and it covers the app until the lock is up.
 */
export function LockSplash({ style }: { style?: StyleProp<ViewStyle> }) {
  const theme = useTheme()
  return (
    <View
      style={[
        {
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: theme.tokens.background.invert,
        },
        style,
      ]}
    >
      <Image
        source={splashImage}
        style={{ width: SPLASH_IMAGE_SIZE, height: SPLASH_IMAGE_SIZE }}
        resizeMode="contain"
      />
    </View>
  )
}

function LockCover({
  children,
  routeKey,
}: {
  children: React.ReactElement
  routeKey: string
}) {
  const isLocked = useAuthStore((s) => s.lockScreenActivatedAt !== undefined)
  // The lock, and what opens over it like the electronic ID sheet, stay
  // uncovered.
  const isUnderLock = useNavigationState((state) => {
    const lockIndex = state.routes.findIndex((r) => r.name === 'app-lock')
    return (
      lockIndex === -1 ||
      state.routes.findIndex((r) => r.key === routeKey) < lockIndex
    )
  })
  return (
    <>
      {children}
      {isLocked && isUnderLock ? (
        <LockSplash style={StyleSheet.absoluteFill} />
      ) : null}
    </>
  )
}

/**
 * A stack's screenLayout: covers its screens while the app is locked. It shows
 * as the in-app browser closes for the lock, as iOS puts the lock up only once
 * the browser has gone. A sheet is presented over everything outside it, so
 * each stack with sheets uses this.
 */
export function coverWhenLocked({
  children,
  route,
}: {
  children: React.ReactElement
  route: { key: string }
}) {
  if (Platform.OS !== 'ios') {
    return children
  }
  return <LockCover routeKey={route.key}>{children}</LockCover>
}
