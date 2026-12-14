import { useEffect, useRef, useState } from 'react'
import { useIntl } from 'react-intl'
import { Alert, AppState } from 'react-native'
import NetInfo from '@react-native-community/netinfo'

import {
  getDeviceKeyErrorCode,
  isBiometricKeyInvalidated,
} from '../../modules/device-keys'
import type { ElectronicIdError } from '@/components/device-bound-auth/device-lock'
import {
  getIasClient,
  getIasErrorCode,
  isAppLoginRemoved,
  isTooManyElectronicIdRequests,
} from '@/lib/ias'
import { getSystemIntl } from '@/components/providers/locale-provider'
import { authStore } from '@/stores/auth-store'
import { offlineStore } from '@/stores/offline-store'
import { isCancelled, isNetworkError } from '@/utils/errors'
import { useElectronicIdUnlock } from './use-electronic-id-unlock'

export type NativeUnlockStatus =
  | 'idle'
  | 'prompting'
  | 'failed'
  // Too many failed attempts: the phone has turned biometrics off for now.
  | 'lockedOut'
  | 'electronicId'

// How long Android's temporary lockout lasts.
const TEMPORARY_LOCKOUT_MS = 30_000

/** The system's biometric prompt: its own text is in the phone's language. */
export const biometricPrompt = () => ({
  title: 'Ísland.is',
  cancel: getSystemIntl().formatMessage({ id: 'biometrics.close' }),
})

/** IAS no longer has the app login: logged out elsewhere, or idle too long. */
export const isAppLoginGone = (error: unknown) =>
  isAppLoginRemoved(error) || getIasErrorCode(error) === 'unknown_user_id'

/**
 * Unlocks a native login: biometrics with the device key, or electronic ID
 * with a verification code. Either way the app gets new tokens.
 */
export function useNativeUnlock({
  onUnlocked,
  onAppLoginGone,
}: {
  /** `by`: biometric unlocks finish as their prompt closes. */
  onUnlocked(by: 'biometrics' | 'electronicId'): void
  /** The person has to log in again. */
  onAppLoginGone(): void
}) {
  const intl = useIntl()
  const [status, setStatus] = useState<NativeUnlockStatus>('idle')
  const [electronicIdError, setElectronicIdError] =
    useState<ElectronicIdError>()
  // The phone can be on a network that doesn't get through, e.g. a wifi
  // without internet: only the request knows.
  const [isUnreachable, setIsUnreachable] = useState(false)
  // Shown by the lock in place of itself: a screen pushed over the lock,
  // itself a modal, would end up behind it.
  const electronicId = useElectronicIdUnlock('unlock', { inline: true })
  const ias = getIasClient()
  const lockoutTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  // Outlasts the electronic ID tried meanwhile, which has its own status.
  const isLockedOut = useRef(false)
  // Where electronic ID leaves the lock when it doesn't open the app.
  const statusAfterElectronicId = () =>
    isLockedOut.current ? 'lockedOut' : 'idle'
  // A native key read: when the lock opens, each time the app comes back,
  // before each prompt, and after an unlock may have changed it.
  const [isBiometricsEnabled, setIsBiometricsEnabled] = useState(() =>
    ias.isBiometricsEnabled(),
  )
  // What the lock offers now. The lock opens as the app leaves, so this can
  // be from long before it's used.
  const offersBiometrics = useRef(isBiometricsEnabled)
  const setOffersBiometrics = (enabled: boolean) => {
    offersBiometrics.current = enabled
    setIsBiometricsEnabled(enabled)
  }

  // Biometrics the lock offered can be gone by the time they're used, though
  // nothing in the app turned them off: then the lock stops offering them,
  // says why, and it's reported.
  const checkBiometrics = () => {
    if (ias.isBiometricsEnabled()) {
      return true
    }
    if (offersBiometrics.current) {
      console.error('The biometric key the lock offered is gone')
      Alert.alert(
        intl.formatMessage({ id: 'biometrics.enrollmentChanged.title' }),
        intl.formatMessage({ id: 'biometrics.unavailable.message' }),
      )
    }
    setOffersBiometrics(false)
    return false
  }
  // The auto-prompt and a tap can come together.
  const isUnlockingWithBiometrics = useRef(false)
  // Logging out from the lock while an unlock is out leaves nothing to open,
  // also while the logout is still running, or once someone else logged in.
  const watchSession = () => {
    const { session } = authStore.getState()
    return () => {
      const state = authStore.getState()
      return state.session === session && !!state.nativeUser
    }
  }

  // Biometrics are offered again once the lockout may be over: the phone was
  // unlocked with its passcode while the app was away, or Android's 30
  // seconds have passed. If it isn't, a tap says so without a prompt.
  const endLockout = () => {
    clearTimeout(lockoutTimer.current)
    isLockedOut.current = false
    setStatus((current) => (current === 'lockedOut' ? 'idle' : current))
  }

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        endLockout()
        // An attempt that's out sorts out its own key, and says so.
        if (!isUnlockingWithBiometrics.current) {
          checkBiometrics()
        }
      }
    })
    return () => {
      subscription.remove()
      clearTimeout(lockoutTimer.current)
    }
  }, [])

  // A request that didn't get through says nothing once the connection is
  // back: then the lock offers IAS again.
  useEffect(
    () =>
      NetInfo.addEventListener((network) => {
        if (network.isConnected && network.isInternetReachable) {
          setIsUnreachable(false)
        }
      }),
    [],
  )

  // What a biometric prompt that didn't open the app leaves on the lock.
  const onBiometricsFailed = (error: unknown) => {
    if (getDeviceKeyErrorCode(error) === 'ERR_DEVICE_KEY_CANCELLED') {
      setStatus('idle')
      return
    }
    if (isBiometricKeyInvalidated(error)) {
      // The client turned biometrics off.
      Alert.alert(
        intl.formatMessage({ id: 'biometrics.enrollmentChanged.title' }),
        intl.formatMessage({ id: 'biometrics.enrollmentChanged.message' }),
      )
      setStatus('idle')
      return
    }
    const code = getDeviceKeyErrorCode(error)
    if (
      code === 'ERR_DEVICE_KEY_LOCKOUT' ||
      code === 'ERR_DEVICE_KEY_LOCKOUT_TEMPORARY'
    ) {
      isLockedOut.current = true
      setStatus('lockedOut')
      if (code === 'ERR_DEVICE_KEY_LOCKOUT_TEMPORARY') {
        lockoutTimer.current = setTimeout(endLockout, TEMPORARY_LOCKOUT_MS)
      }
      return
    }
    // IAS refused the key, or anything else: electronic ID still works.
    console.warn('Biometric unlock failed', error)
    setStatus('failed')
  }

  const unlockWithBiometrics = async () => {
    if (
      isUnlockingWithBiometrics.current ||
      electronicId.isPending() ||
      !checkBiometrics()
    ) {
      return
    }
    isUnlockingWithBiometrics.current = true
    const isCurrent = watchSession()
    setElectronicIdError(undefined)
    setIsUnreachable(false)
    setStatus('prompting')
    try {
      const tokens = await ias.unlockWithBiometrics(biometricPrompt())
      if (!isCurrent()) {
        return
      }
      authStore.getState().unlockNative(tokens)
      setStatus('idle')
      onUnlocked('biometrics')
    } catch (error) {
      if (!isCurrent()) {
        return
      }
      if (isAppLoginGone(error)) {
        onAppLoginGone()
        return
      }
      if (isNetworkError(error)) {
        setIsUnreachable(true)
        setStatus('idle')
        return
      }
      onBiometricsFailed(error)
    } finally {
      isUnlockingWithBiometrics.current = false
      // An invalidated key is gone now, and the person was told.
      setOffersBiometrics(ias.isBiometricsEnabled())
    }
  }

  // Biometrics on the phone only: the app opens with what it has saved, and
  // asks IAS once the person connects.
  const unlockOffline = async () => {
    if (
      isUnlockingWithBiometrics.current ||
      electronicId.isPending() ||
      !checkBiometrics()
    ) {
      return
    }
    isUnlockingWithBiometrics.current = true
    const isCurrent = watchSession()
    setStatus('prompting')
    try {
      await ias.checkBiometricsOffline(biometricPrompt())
      if (!isCurrent()) {
        return
      }
      offlineStore.setState({ isOfflineSession: true, bannerVisible: true })
      setIsUnreachable(false)
      setStatus('idle')
      onUnlocked('biometrics')
    } catch (error) {
      if (!isCurrent()) {
        return
      }
      onBiometricsFailed(error)
    } finally {
      isUnlockingWithBiometrics.current = false
      setOffersBiometrics(ias.isBiometricsEnabled())
    }
  }

  // The lock's own prompt, as it comes up. Without a connection, asking IAS
  // first would only keep the person waiting for it to give up.
  const unlockAutomatically = async () => {
    const network = await NetInfo.fetch().catch(() => undefined)
    if (
      network?.isConnected === false ||
      network?.isInternetReachable === false
    ) {
      return unlockOffline()
    }
    return unlockWithBiometrics()
  }

  const unlockWithElectronicId = async () => {
    // One unlock at a time: each replaces the tokens.
    if (electronicId.isPending() || isUnlockingWithBiometrics.current) {
      return
    }
    const isCurrent = watchSession()
    setElectronicIdError(undefined)
    setIsUnreachable(false)
    setStatus('electronicId')
    try {
      const tokens = await electronicId.unlock()
      if (!isCurrent()) {
        return
      }
      authStore.getState().unlockNative(tokens)
      setStatus('idle')
      // Approved while the app isn't in front: the lock stays until it's
      // back, so the code goes now. In front, it stays up as the lock closes.
      if (AppState.currentState !== 'active') {
        electronicId.close()
      }
      // Closes the lock along with the sheet on top of it.
      onUnlocked('electronicId')
    } catch (error) {
      if (!isCurrent()) {
        return
      }
      if (isAppLoginGone(error)) {
        onAppLoginGone()
        return
      }
      if (isNetworkError(error)) {
        setIsUnreachable(true)
      } else if (!isCancelled(error)) {
        console.warn('Electronic ID unlock failed', error)
        setElectronicIdError(
          isTooManyElectronicIdRequests(error) ? 'tooManyRequests' : 'failed',
        )
      }
      setStatus(statusAfterElectronicId())
    }
  }

  return {
    status,
    /** Why the last electronic ID attempt failed; cleared on the next try. */
    electronicIdError,
    /** The last try didn't reach IAS; cleared on the next try. */
    isUnreachable,
    isBiometricsEnabled,
    /** Shown while electronic ID waits; undefined until IAS sends it. */
    verificationCode: electronicId.verificationCode,
    unlockWithBiometrics,
    unlockOffline,
    unlockAutomatically,
    unlockWithElectronicId,
    cancelElectronicId: electronicId.cancel,
  }
}
