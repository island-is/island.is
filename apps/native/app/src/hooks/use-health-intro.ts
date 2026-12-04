import AsyncStorage from '@react-native-async-storage/async-storage'
import { useIsFocused, useNavigation } from '@react-navigation/native'
import { router } from 'expo-router'
import { useEffect, useState } from 'react'

import { useFeatureFlag } from '@/components/providers/feature-flag-provider'
import { useAuthStore } from '@/stores/auth-store'

// Who has seen it, by their `sub`, which says nothing about who they are. Its
// own key: a logout clears the preferences, and this has to outlast it.
const SEEN_KEY = 'health_intro_seen'

// Lets anything else this screen opens as it appears go first, e.g. the
// update wall or a link the person tapped.
const HEALTH_INTRO_DELAY_MS = 500

// A failed read throws: not knowing who has seen it isn't nobody having seen
// it, and saving over it would forget them.
async function readSeen(): Promise<string[]> {
  const stored = await AsyncStorage.getItem(SEEN_KEY)
  try {
    const seen = JSON.parse(stored ?? '[]')
    return Array.isArray(seen) ? seen : []
  } catch {
    return []
  }
}

async function markSeen(sub: string) {
  const seen = await readSeen()
  if (!seen.includes(sub)) {
    await AsyncStorage.setItem(SEEN_KEY, JSON.stringify([...seen, sub]))
  }
}

/**
 * Introduces the health data on the home screen, once for each person, when
 * any of the health services is on.
 */
export function useHealthIntro() {
  const navigation = useNavigation()
  const isFocused = useIsFocused()
  // Never over the lock.
  const isUnlocked = useAuthStore(
    ({ authorizeResult, lockScreenActivatedAt }) =>
      !!authorizeResult && lockScreenActivatedAt === undefined,
  )
  const sub = useAuthStore(
    ({ nativeUser, userInfo }) => nativeUser?.sub ?? userInfo?.sub,
  )
  // Unknown until read: then it waits.
  const [isSeen, setIsSeen] = useState<boolean>()
  const isHealthMessagesEnabled = useFeatureFlag(
    'isAppHealthMessagesEnabled',
    false,
  )
  const isQuestionnaireEnabled = useFeatureFlag('isQuestionnaireEnabled', false)
  const isAppointmentsEnabled = useFeatureFlag('isAppointmentsEnabled', false)
  const isPrescriptionsEnabled = useFeatureFlag('isPrescriptionsEnabled', false)
  const isMedicineDelegationEnabled = useFeatureFlag(
    'isMedicineDelegationEnabled',
    false,
  )
  const isHealthEnabled =
    isHealthMessagesEnabled ||
    isQuestionnaireEnabled ||
    isAppointmentsEnabled ||
    isPrescriptionsEnabled ||
    isMedicineDelegationEnabled

  useEffect(() => {
    setIsSeen(undefined)
    if (!sub) {
      return
    }
    let isCurrent = true
    void readSeen()
      .then((seen) => {
        if (isCurrent) {
          setIsSeen(seen.includes(sub))
        }
      })
      .catch(() => {
        // Not knowing, it's left out rather than shown twice.
      })
    return () => {
      isCurrent = false
    }
  }, [sub])

  useEffect(() => {
    if (
      !isFocused ||
      !isUnlocked ||
      !sub ||
      isSeen !== false ||
      !isHealthEnabled
    ) {
      return
    }
    const timer = setTimeout(() => {
      if (!navigation.isFocused()) {
        return
      }
      setIsSeen(true)
      void markSeen(sub).catch((error) =>
        console.warn('Could not save that the health intro was seen', error),
      )
      router.push('/health-intro')
    }, HEALTH_INTRO_DELAY_MS)
    return () => clearTimeout(timer)
  }, [isFocused, isUnlocked, sub, isSeen, isHealthEnabled, navigation])
}
