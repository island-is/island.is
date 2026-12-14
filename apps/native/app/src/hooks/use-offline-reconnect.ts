import { useRef, useState } from 'react'
import { useIntl } from 'react-intl'
import { Alert } from 'react-native'

import {
  getDeviceKeyErrorCode,
  isBiometricKeyInvalidated,
} from '../../modules/device-keys'
import { APP_LOCK_TIMEOUT_MS } from '@/constants/auth'
import { getIasClient } from '@/lib/ias'
import {
  authStore,
  pushLockScreen,
  whileSystemDialog,
} from '@/stores/auth-store'
import { isNetworkError } from '@/utils/errors'
import { endExpiredAppLogin } from '@/utils/logout-to-login'
import { biometricPrompt, isAppLoginGone } from './use-native-unlock'

// Past the grace period, so it asks for an unlock. It just failed with
// biometrics, so it doesn't prompt again by itself.
function showLock() {
  authStore.setState({
    lockScreenActivatedAt: Date.now() - APP_LOCK_TIMEOUT_MS,
    biometricAutoPromptedForCurrentLock: true,
  })
  pushLockScreen()
}

/**
 * Connects an app opened without a connection: biometrics against IAS for
 * new tokens, and then fresh data in place of the saved.
 */
export function useOfflineReconnect() {
  const intl = useIntl()
  const [isConnecting, setIsConnecting] = useState(false)
  // A second tap can come before the state does.
  const isConnectingRef = useRef(false)

  const connect = async () => {
    if (isConnectingRef.current) {
      return
    }
    // The lock is up, e.g. on return after a while: it has its own unlock.
    if (authStore.getState().lockScreenComponentId) {
      return
    }
    const ias = getIasClient()
    // Turned off since, e.g. by an enrolment change: the lock has
    // electronic ID.
    if (!ias.isBiometricsEnabled()) {
      showLock()
      return
    }
    isConnectingRef.current = true
    setIsConnecting(true)
    const { session } = authStore.getState()
    // As for an unlock from the lock: a logout leaves nothing to connect.
    const isCurrent = () => {
      const state = authStore.getState()
      return state.session === session && !!state.nativeUser
    }
    try {
      // The prompt over the app isn't the app leaving.
      const tokens = await whileSystemDialog(() =>
        ias.unlockWithBiometrics(biometricPrompt()),
      )
      if (isCurrent()) {
        authStore.getState().unlockNative(tokens)
      }
    } catch (error) {
      if (!isCurrent()) {
        return
      }
      if (getDeviceKeyErrorCode(error) === 'ERR_DEVICE_KEY_CANCELLED') {
        return
      }
      if (isNetworkError(error)) {
        Alert.alert(
          intl.formatMessage({ id: 'offline.title' }),
          intl.formatMessage({ id: 'offline.connectMessage' }),
        )
        return
      }
      if (isAppLoginGone(error)) {
        await endExpiredAppLogin()
        return
      }
      // Locked out, refused by IAS, or biometrics now off: the lock has
      // electronic ID.
      if (isBiometricKeyInvalidated(error)) {
        // The client turned biometrics off. The lock comes once the alert
        // is gone: iOS can drop a screen presented while one is up.
        Alert.alert(
          intl.formatMessage({ id: 'biometrics.enrollmentChanged.title' }),
          intl.formatMessage({ id: 'biometrics.enrollmentChanged.message' }),
          [{ text: 'OK', onPress: showLock }],
          { cancelable: true, onDismiss: showLock },
        )
        return
      }
      console.warn('Connecting failed', error)
      showLock()
    } finally {
      isConnectingRef.current = false
      setIsConnecting(false)
    }
  }

  return { connect, isConnecting }
}
