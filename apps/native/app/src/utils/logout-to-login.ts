import { router } from 'expo-router'
import { Alert } from 'react-native'

import { clearPendingDeepLink } from '@/app/+native-intent'
import { getIntl } from '@/components/providers/locale-provider'
import { authStore } from '@/stores/auth-store'

/** Logs out and shows the login screen, with nothing left to open after it. */
export async function logoutToLogin() {
  await authStore.getState().logout()
  authStore.setState({
    lockScreenActivatedAt: undefined,
    biometricAutoPromptedForCurrentLock: false,
  })
  clearPendingDeepLink()
  router.replace('/login')
}

/** IAS no longer has the app login: says so, and the person logs in again. */
export function endExpiredAppLogin() {
  const intl = getIntl()
  Alert.alert(
    intl.formatMessage({ id: 'login.expiredTitle' }),
    intl.formatMessage({ id: 'login.expiredMessage' }),
  )
  return logoutToLogin()
}
