import { Redirect, Stack, useRouter } from 'expo-router'
import { useCallback, useEffect, useRef } from 'react'
import { AppState, Keyboard, Platform } from 'react-native'

import {
  authStore,
  isAppLockEnabled,
  isLockScreenSuppressed,
  isInactiveHeld,
  useAuthStore,
} from '@/stores/auth-store'
import { useIntl } from 'react-intl'
import {
  modalScreenOptions,
  tabScreenOptions,
} from '../../constants/screen-options'

export const unstable_settings = {
  initialRouteName: '(tabs)',
}

export default function AuthLayout() {
  const intl = useIntl()
  const router = useRouter()
  const authorizeResult = useAuthStore((s) => s.authorizeResult)
  const nativeUser = useAuthStore((s) => s.nativeUser)
  const appStateRef = useRef(AppState.currentState)

  const pushLockScreen = useCallback(() => {
    const state = authStore.getState()
    if (state.lockScreenComponentId || state.lockScreenPushPending) return
    authStore.setState({ lockScreenPushPending: true })
    router.push('/app-lock')
    // Safety net: clear the pending flag if the mount never commits (push
    // dropped, layout error, etc.) so future locks can still push.
    setTimeout(() => {
      const next = authStore.getState()
      if (next.lockScreenPushPending && !next.lockScreenComponentId) {
        authStore.setState({ lockScreenPushPending: false })
      }
    }, 2000)
  }, [router])

  // Cold-start: init() in the root layout stamps lockScreenActivatedAt before
  // the auth layout mounts. Trust that stamp — pushing only when it's set
  // means post-login mounts (no stamp) don't re-lock the freshly-authed user.
  useEffect(() => {
    if (!isAppLockEnabled()) {
      return
    }
    if (authStore.getState().lockScreenActivatedAt === undefined) {
      return
    }
    pushLockScreen()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Re-push if the modal gets popped while still locked (deep-link races).
  useEffect(() => {
    return authStore.subscribe((state, prev) => {
      if (
        prev.lockScreenComponentId &&
        !state.lockScreenComponentId &&
        state.lockScreenActivatedAt !== undefined &&
        isAppLockEnabled()
      ) {
        pushLockScreen()
      }
    })
  }, [pushLockScreen])

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextAppState) => {
      const previousAppState = appStateRef.current
      appStateRef.current = nextAppState

      if (!isAppLockEnabled()) {
        return
      }
      if (isLockScreenSuppressed()) return

      // → background: stamp grace clock (once per lock session).
      if (nextAppState === 'background' && previousAppState !== 'background') {
        Keyboard.dismiss()
        if (authStore.getState().lockScreenActivatedAt === undefined) {
          authStore.setState({
            lockScreenActivatedAt: Date.now(),
            biometricAutoPromptedForCurrentLock: false,
          })
        }
        pushLockScreen()
        return
      }

      // iOS-only: stamp + mount on active→inactive (Face ID overlay, Simulator
      // skipping 'background', app-switcher peek). Skipping on Android because
      // 'inactive' there fires for non-backgrounding events (screen
      // transitions, system dialogs) and would re-lock right after unlock.
      if (
        Platform.OS === 'ios' &&
        previousAppState === 'active' &&
        nextAppState === 'inactive'
      ) {
        // The app is still in front: under a dialog it asked for, or as the
        // lock closes.
        if (isInactiveHeld()) {
          return
        }
        if (authStore.getState().lockScreenActivatedAt === undefined) {
          authStore.setState({
            lockScreenActivatedAt: Date.now(),
            biometricAutoPromptedForCurrentLock: false,
          })
        }
        pushLockScreen()
        return
      }

      // → active while still locked: re-push if modal was popped.
      if (
        nextAppState === 'active' &&
        previousAppState !== 'active' &&
        authStore.getState().lockScreenActivatedAt !== undefined
      ) {
        pushLockScreen()
      }
    })

    return () => subscription.remove()
  }, [pushLockScreen])

  // A locked native login has no tokens but stays in, behind the lock.
  if (!authorizeResult && !nativeUser) {
    return <Redirect href="/login" />
  }

  return (
    <Stack>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="onboarding" options={{ headerShown: false }} />
      <Stack.Screen
        name="(modals)/personal-info"
        options={{
          ...modalScreenOptions,
          headerTitle: intl.formatMessage({ id: 'familyDetail.title' }),
        }}
      />
      <Stack.Screen
        name="(modals)/settings"
        options={{
          ...modalScreenOptions,
          headerTitle: intl.formatMessage({ id: 'setting.screenTitle' }),
        }}
      />
      <Stack.Screen
        name="(modals)/edit-phone"
        options={{
          ...modalScreenOptions,
          headerTitle: intl.formatMessage({ id: 'edit.phone.screenTitle' }),
        }}
      />
      <Stack.Screen
        name="(modals)/edit-confirm"
        options={{
          ...modalScreenOptions,
          headerTitle: intl.formatMessage({ id: 'edit.confirm.screenTitle' }),
        }}
      />
      <Stack.Screen
        name="(modals)/edit-email"
        options={{
          ...modalScreenOptions,
          headerTitle: intl.formatMessage({ id: 'edit.email.screenTitle' }),
        }}
      />
      <Stack.Screen
        name="(modals)/edit-bank-info"
        options={{
          ...modalScreenOptions,
          headerTitle: intl.formatMessage({ id: 'edit.bankinfo.screenTitle' }),
        }}
      />
      <Stack.Screen
        name="(modals)/notifications"
        options={{
          ...modalScreenOptions,
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="(modals)/homescreen-options"
        options={{
          ...modalScreenOptions,
          presentation: 'formSheet',
          sheetAllowedDetents: 'fitToContents',
          headerTitle: intl.formatMessage({ id: 'homeOptions.heading.title' }),
        }}
      />
      <Stack.Screen
        name="(modals)/passkey"
        options={{
          ...modalScreenOptions,
          headerTitle: '',
        }}
      />
      <Stack.Screen
        name="(modals)/electronic-id"
        options={{
          ...modalScreenOptions,
          headerTitle: '',
        }}
      />
      <Stack.Screen
        name="(modals)/health-intro"
        options={{
          ...modalScreenOptions,
          headerTitle: '',
        }}
      />
      <Stack.Screen
        name="(modals)/renew-prescription"
        options={{
          ...modalScreenOptions,
          headerTitle: intl.formatMessage({
            id: 'health.prescriptions.renewalModal.title',
          }),
        }}
      />
      <Stack.Screen
        name="(modals)/update-app"
        options={({ route }) => {
          const closable =
            (route.params as { closable?: string } | undefined)?.closable !==
            'false'
          if (closable) {
            return {
              ...modalScreenOptions,
              headerTitle: '',
            }
          }
          return {
            ...modalScreenOptions,
            headerTitle: '',
            headerShown: false,
            gestureEnabled: false,
            sheetGrabberVisible: false,
            presentation: Platform.OS === 'ios' ? 'fullScreenModal' : 'modal',
            unstable_headerRightItems: () => [],
          }
        }}
      />
      <Stack.Screen
        name="app-lock"
        options={{
          headerShown: false,
          presentation: 'fullScreenModal',
          gestureEnabled: false,
          animation: 'none',
        }}
      />
    </Stack>
  )
}
