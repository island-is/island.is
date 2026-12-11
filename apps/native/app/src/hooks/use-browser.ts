import { Passkey } from 'react-native-passkey'
import {
  authStore,
  clearLockScreenSuppression,
  isAppLockEnabled,
  suppressLockScreen,
} from '@/stores/auth-store'
import { useFeatureFlag } from '@/components/providers/feature-flag-provider'
import { preferencesStore } from '@/stores/preferences-store'
import { router } from 'expo-router'
import { useAuthenticatePasskey } from '../lib/passkeys/useAuthenticatePasskey'
import {
  addPasskeyAsLoginHint,
  doesUrlSupportPasskey,
} from '../lib/passkeys/helpers'
import { AppState } from 'react-native'
import * as WebBrowser from 'expo-web-browser'
import { APP_LOCK_TIMEOUT_MS } from '@/constants/auth'
import { isDeviceUnlocked } from '@/utils/device-unlock-canary'

// How long the app has to stay active before a return within the time limit
// counts. With Always-On Display, iOS says 'active' for a moment while the
// phone is locked.
const RETURN_CONFIRM_MS = 500

// On iOS the browser is part of the app, and time in it counts as time in the
// app. On Android openBrowserAsync resolves as soon as the tab opens: the tab
// is a separate app, and the app's own lock applies.
export const openAndSuppressBrowser = async (url: string) => {
  // When the app left with the browser open. A return within the time limit
  // clears it, so time spent in the browser doesn't count as time away.
  let leftAt: number | null = null
  let isClosed = false
  let returnTimer: ReturnType<typeof setTimeout> | undefined
  // Counts AppState changes, so a check still running from an earlier return
  // can't clear a later departure.
  let changes = 0

  const confirmReturn = async () => {
    const change = changes
    if (!(await isDeviceUnlocked())) {
      return
    }
    // The browser may have closed, or the app left again, during the check.
    if (isClosed || change !== changes) {
      return
    }
    leftAt = null
  }

  // The lock goes up below once the browser has closed: iOS can't show it
  // over the browser. Stamped first, so the tabs are covered by the time the
  // browser slides away.
  const closeForLock = (lockedAt: number) => {
    authStore.setState({ lockScreenActivatedAt: lockedAt })
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (!isClosed) {
          void WebBrowser.dismissBrowser()?.catch(() => void 0)
        }
      })
    })
  }

  const comeBack = () => {
    if (leftAt === null) {
      return
    }
    // Back later than the time limit, the browser closes, as the rest of the
    // app locks. At once, even on a false 'active': the lock checks for
    // itself before it asks.
    if (isAppLockEnabled() && Date.now() - leftAt >= APP_LOCK_TIMEOUT_MS) {
      closeForLock(leftAt)
      return
    }
    returnTimer = setTimeout(() => void confirmReturn(), RETURN_CONFIRM_MS)
  }

  const sub = AppState.addEventListener('change', (state) => {
    changes += 1
    clearTimeout(returnTimer)
    if (state === 'background' && leftAt === null) {
      leftAt = Date.now()
    }
    if (state === 'active') {
      comeBack()
    }
  })
  suppressLockScreen()
  try {
    await WebBrowser.dismissBrowser()?.catch((e) => void 0)
    await WebBrowser.openBrowserAsync(url, {
      presentationStyle: WebBrowser.WebBrowserPresentationStyle.CURRENT_CONTEXT,
    })
  } catch (error) {
    console.error('Error opening browser:', error)
  } finally {
    isClosed = true
    clearTimeout(returnTimer)
    sub.remove()
    clearLockScreenSuppression()
    // iOS' SFSafariViewController doesn't toggle host AppState on close, so
    // the AuthLayout listener won't fire — push the lock ourselves. Only
    // when there's a login to lock: logged out, the lock would never mount
    // and its pending push would block every lock after the next login.
    if (leftAt !== null && isAppLockEnabled()) {
      authStore.setState({
        lockScreenActivatedAt: leftAt,
        biometricAutoPromptedForCurrentLock: false,
      })
      const state = authStore.getState()
      if (!state.lockScreenComponentId && !state.lockScreenPushPending) {
        authStore.setState({ lockScreenPushPending: true })
        router.push('/app-lock')
      }
    }
  }
}

export const useBrowser = () => {
  const { authenticatePasskey } = useAuthenticatePasskey()
  const isPasskeyEnabled = useFeatureFlag('isPasskeyEnabled', false)

  const openBrowser = async (url: string, options?: any) => {
    const passkeysSupported: boolean = Passkey.isSupported()

    const { hasOnboardedPasskeys, hasCreatedPasskey } =
      preferencesStore.getState()
    const urlSupportsPasskey = doesUrlSupportPasskey(url)

    // If url includes minarsidur or umsoknir we need authentication so we check for passkeys
    if (passkeysSupported && isPasskeyEnabled && urlSupportsPasskey) {
      if (hasCreatedPasskey) {
        // Open passkey flow to authenticate
        suppressLockScreen()
        const authenticationResponse = await authenticatePasskey()
        clearLockScreenSuppression()
        if (authenticationResponse) {
          const urlWithLoginHint = addPasskeyAsLoginHint(
            url,
            authenticationResponse,
          )
          if (urlWithLoginHint) {
            await openAndSuppressBrowser(urlWithLoginHint)
            return
          }
        }
        // If something goes wrong we fail silently and open the browser normally
        await openAndSuppressBrowser(url)
      } else if (hasOnboardedPasskeys) {
        // Has gone through onboarding but does not have a passkey, open url without passkeys
        await openAndSuppressBrowser(url)
      } else if (!hasOnboardedPasskeys) {
        // Open passkey onboarding screen
        router.navigate({ pathname: '/passkey', params: { url } })
      }
    } else {
      await openAndSuppressBrowser(url)
    }
  }
  return { openBrowser }
}
