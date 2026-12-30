import {
  AlertMessage,
  Input,
  SkeletonLoader,
  Stack,
  Text,
  toast,
} from '@island.is/island-ui/core'
import { useMemo, useState } from 'react'
import { useLocale } from '@island.is/localization'
import { mNotifications } from '../../../lib/messages'
import {
  UserNotificationSettingsDocument,
  useUserNotificationSettingsQuery,
} from './userNotificationSettings.query.generated'
import { useUpdateNotificationCategorySettingsMutation } from './updateNotificationCategorySettings.mutation.generated'
import { useUpdateUserProfileSettingsMutation } from './updateUserProfileSettings.mutation.generated'
import { useUserProfileSettingsQuery } from './getUserProfile.query.generated'
import { Problem } from '@island.is/react-spa/shared'
import { ActionableOnlySettingsCard } from '../cards/ActionableOnlySettingsCard'
import { NotificationCategorySettings } from '../NotificationCategorySettings'
import { Features, useFeatureFlag } from '@island.is/react/feature-flags'

export const NotificationTypeSettings = () => {
  const { formatMessage } = useLocale()
  const [query, setQuery] = useState('')
  const { locale } = useLocale()

  const { value: isServicePortalOnlyActionablePriorityNotificationsEnabled } =
    useFeatureFlag(
      Features.isServicePortalOnlyActionablePriorityNotificationsEnabled,
      false,
    )
  const { value: isOnlyActionablePriorityNotificationsEnabled } =
    useFeatureFlag(Features.isOnlyActionablePriorityNotificationsEnabled, false)

  const {
    data: userProfileSettings,
    loading: profileLoading,
    error: profileError,
    refetch: refetchUserProfileSettings,
  } = useUserProfileSettingsQuery()

  const {
    data: userNotificationSettings,
    loading: notificationLoading,
    error: notificationError,
  } = useUserNotificationSettingsQuery({
    variables: { locale },
  })

  const [updateUserProfileSettings, { loading: updatingProfile }] =
    useUpdateUserProfileSettingsMutation()

  const [updateNotificationCategorySettings] =
    useUpdateNotificationCategorySettingsMutation({
      refetchQueries: [
        { query: UserNotificationSettingsDocument, variables: { locale } },
      ],
      awaitRefetchQueries: true,
    })

  const handleActionablePriorityChange = async (checked: boolean) => {
    if (updatingProfile || !userProfileSettings?.getUserProfile) {
      return
    }

    try {
      await updateUserProfileSettings({
        variables: {
          input: { onlyActionablePriorityNotifications: checked },
        },
      })
      await refetchUserProfileSettings()
    } catch {
      toast.error(formatMessage(mNotifications.updateError))
    }
  }

  const handleCategoryChange = async (
    senderId: string,
    category: string,
    checked: boolean,
  ) => {
    try {
      await updateNotificationCategorySettings({
        variables: {
          input: {
            categories: [{ senderId, category, blocked: !checked }],
          },
        },
      })
    } catch {
      toast.error(formatMessage(mNotifications.updateError))
    }
  }

  const filteredData = useMemo(() => {
    const normalizedQuery = query.toLowerCase()
    const senderData =
      userNotificationSettings?.userNotificationSettings?.senders ?? []

    return senderData.filter(
      (sender) =>
        sender.sender.title?.toLowerCase().includes(normalizedQuery) ||
        sender.categories.some((category) =>
          category.label.toLowerCase().includes(normalizedQuery),
        ),
    )
  }, [query, userNotificationSettings])

  if (notificationLoading || profileLoading) {
    return <SkeletonLoader borderRadius="large" height={473} />
  }

  if (notificationError || profileError) {
    return <Problem error={notificationError ?? profileError} size="small" />
  }

  const onlyActionablePriorityNotifications =
    userProfileSettings?.getUserProfile?.onlyActionablePriorityNotifications ??
    false

  const isActionablePrioritySettingAvailable =
    isServicePortalOnlyActionablePriorityNotificationsEnabled &&
    isOnlyActionablePriorityNotificationsEnabled

  return (
    <Stack space={4}>
      {isActionablePrioritySettingAvailable && (
        <ActionableOnlySettingsCard
          title={formatMessage(mNotifications.actionablePriorityOnlyTitle)}
          subtitle={formatMessage(
            mNotifications.actionablePriorityOnlyDescription,
          )}
          toggleLabel={formatMessage(
            mNotifications.actionablePriorityOnlyAriaLabel,
          )}
          checked={onlyActionablePriorityNotifications}
          onChange={handleActionablePriorityChange}
        />
      )}

      {isActionablePrioritySettingAvailable &&
      onlyActionablePriorityNotifications ? (
        <AlertMessage
          type="warning"
          title={formatMessage(mNotifications.actionablePriorityOnlyAlertTitle)}
          message={formatMessage(
            mNotifications.actionablePriorityOnlyAlertMessage,
          )}
        />
      ) : (
        <>
          <Stack space={1}>
            <Text variant="h4" as="h2">
              {formatMessage(mNotifications.whatIntroTitle)}
            </Text>
            <Text variant="medium">
              {formatMessage(mNotifications.whatIntro)}
            </Text>
          </Stack>

          <Stack space={2}>
            <Input
              id="data-search"
              name="data-search"
              placeholder={formatMessage(mNotifications.searchPlaceholder)}
              value={query}
              icon={{ name: 'search' }}
              backgroundColor="blue"
              size="sm"
              onChange={(event) => setQuery(event.target.value)}
            />
            <NotificationCategorySettings
              senders={filteredData}
              onCategoryChange={handleCategoryChange}
            />
          </Stack>
        </>
      )}
    </Stack>
  )
}
