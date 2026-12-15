import { IntlShape, useIntl } from 'react-intl'
import { Alert as RNAlert, View } from 'react-native'
import { useTheme } from 'styled-components/native'
import { useFeatureFlag } from '@/components/providers/feature-flag-provider'
import {
  GetNotificationSettingsQuery,
  useGetNotificationSettingsQuery,
  useUpdateNotificationCategorySettingsMutation,
} from '@/graphql/types/schema'
import { useLocale } from '@/hooks/use-locale'
import { StatusMessage } from '@/ui'
import { isSingularCount } from '@/utils/is-singular-count'

// Shared by the notification categories list and the per-sender page.

export type SenderSetting = NonNullable<
  GetNotificationSettingsQuery['userNotificationSettings']
>['senders'][number]
export type CategorySetting = SenderSetting['categories'][number]

export const showSettingsError = (intl: IntlShape) =>
  RNAlert.alert(
    intl.formatMessage({
      id: 'settings.communication.newNotificationsErrorTitle',
    }),
    intl.formatMessage({
      id: 'settings.communication.newNotificationsErrorDescription',
    }),
  )

/**
 * No badge when nothing is blocked, a fixed label when everything is, and a
 * count in between. Singular/plural is picked by hand: Hermes has no
 * Intl.PluralRules, so ICU `plural` would render the raw pattern.
 */
export const getBlockedBadgeTitle = (
  intl: IntlShape,
  categories: CategorySetting[],
): string | null => {
  const blockedCount = categories.filter((c) => c.blocked).length
  if (blockedCount === 0) {
    return null
  }
  if (blockedCount === categories.length) {
    return intl.formatMessage({ id: 'notificationsCategories.senderBlocked' })
  }
  return intl.formatMessage(
    {
      id: isSingularCount(blockedCount, intl.locale)
        ? 'notificationsCategories.blockedCountOne'
        : 'notificationsCategories.blockedCountOther',
    },
    { count: blockedCount },
  )
}

/**
 * The settings and notifications screens only link here when this is on.
 * null while flags are loading.
 */
export const useNotificationCategoriesEnabled = () =>
  useFeatureFlag<boolean>(
    'isAppNotificationBlockedCategoriesEnabled',
    false,
    null,
  )

/** Shown when the categories pages are reached with the flag off. */
export const NotificationCategoriesUnavailable = () => {
  const theme = useTheme()
  const intl = useIntl()
  return (
    <View style={{ padding: theme.spacing[2] }}>
      <StatusMessage
        type="no_data"
        title={intl.formatMessage({
          id: 'notificationsCategories.unavailableTitle',
        })}
        message={intl.formatMessage({
          id: 'notificationsCategories.unavailableDescription',
        })}
      />
    </View>
  )
}

export const useNotificationSettings = (skip: boolean) => {
  const locale = useLocale()
  return useGetNotificationSettingsQuery({ variables: { locale }, skip })
}

/** Blocks or unblocks one category, flipping it in the cache right away. */
export const useUpdateCategory = () => {
  const intl = useIntl()
  const locale = useLocale()
  const [updateCategories] = useUpdateNotificationCategorySettingsMutation()

  return (
    allSenders: SenderSetting[],
    sender: SenderSetting,
    category: CategorySetting,
    enabled: boolean,
  ) => {
    const senderId = sender.sender?.id
    if (!senderId) {
      return
    }
    const blocked = !enabled

    // The switch snaps back if the mutation fails.
    updateCategories({
      variables: {
        input: {
          categories: [{ senderId, category: category.category, blocked }],
        },
        locale,
      },
      optimisticResponse: {
        updateNotificationCategorySettings: {
          __typename: 'NotificationSettings',
          senders: allSenders.map((s) => ({
            ...s,
            categories: s.categories.map((c) =>
              c.key === category.key ? { ...c, blocked } : c,
            ),
          })),
        },
      },
      // The API answers a successful save with `senders: []` when it can't
      // read the settings back, so write the saved value directly too.
      update: (cache) => {
        cache.modify({
          id: cache.identify({
            __typename: 'NotificationCategorySetting',
            key: category.key,
          }),
          fields: { blocked: () => blocked },
        })
      },
    }).catch(() => showSettingsError(intl))
  }
}
