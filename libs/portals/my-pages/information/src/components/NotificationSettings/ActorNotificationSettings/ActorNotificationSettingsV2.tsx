import {
  AccordionCard,
  AlertMessage,
  Box,
  Hidden,
  SkeletonLoader,
  Stack,
  Text,
  toast,
} from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import { Features, useFeatureFlag } from '@island.is/react/feature-flags'

import { mNotifications } from '../../../lib/messages'
import { ActionableOnlySettingsCard } from '../cards/ActionableOnlySettingsCard'
import { ActorProfileSettingsCard } from '../cards/ActorProfileSettingsCard'
import { NotificationCategorySettings } from '../NotificationCategorySettings'

import { Problem } from '@island.is/react-spa/shared'
import { ActorProfileEmails } from '../ActorProfileEmails/ActorProfileEmails'
import * as styles from './ActorNotificationSettings.css'
import { useActorNotificationCategorySettingsQuery } from './actorNotificationCategorySettings.query.generated'
import { useUpdateActorNotificationCategorySettingsMutation } from './updateActorNotificationCategorySettings.mutation.generated'
import { useUserProfileActorProfilesQuery } from './userProfileActorProfiles.query.generated'
import {
  UserProfile,
  useUserProfile,
} from '@island.is/portals/my-pages/graphql'

export const ActorNotificationSettingsV2 = () => {
  const { formatMessage, locale } = useLocale()
  const { value: isServicePortalOnlyActionablePriorityNotificationsEnabled } =
    useFeatureFlag(
      Features.isServicePortalOnlyActionablePriorityNotificationsEnabled,
      false,
    )
  const { value: isOnlyActionablePriorityNotificationsEnabled } =
    useFeatureFlag(Features.isOnlyActionablePriorityNotificationsEnabled, false)
  const isActionablePrioritySettingAvailable =
    isServicePortalOnlyActionablePriorityNotificationsEnabled &&
    isOnlyActionablePriorityNotificationsEnabled
  const { data, loading, error } = useUserProfileActorProfilesQuery()
  const {
    data: categoryData,
    loading: categoryLoading,
    error: categoryError,
    refetch: refetchCategorySettings,
  } = useActorNotificationCategorySettingsQuery({
    variables: { locale },
    // Both queries read the same list. Keep category results from replacing
    // the cached actor rows that contain the email fields.
    fetchPolicy: 'no-cache',
  })
  const {
    data: userProfile,
    loading: userLoading,
    error: userProfileError,
  } = useUserProfile()
  const [updateActorNotificationCategorySettings] =
    useUpdateActorNotificationCategorySettingsMutation()

  const refreshCategorySettings = async () => {
    try {
      await refetchCategorySettings()
    } catch {
      toast.error(formatMessage(mNotifications.refreshError))
    }
  }

  const handleActionablePriorityChange = async (
    fromNationalId: string,
    checked: boolean,
  ) => {
    try {
      await updateActorNotificationCategorySettings({
        variables: {
          input: {
            fromNationalId,
            onlyActionablePriorityNotifications: checked,
          },
        },
      })
    } catch {
      toast.error(formatMessage(mNotifications.updateError))
      return
    }

    await refreshCategorySettings()
  }

  const handleCategoryChange = async (
    fromNationalId: string,
    senderId: string,
    category: string,
    checked: boolean,
  ) => {
    try {
      await updateActorNotificationCategorySettings({
        variables: {
          input: {
            fromNationalId,
            categories: [{ senderId, category, blocked: !checked }],
          },
        },
      })
    } catch {
      toast.error(formatMessage(mNotifications.updateError))
      return
    }

    await refreshCategorySettings()
  }

  const categorySettingsByActor = new Map(
    categoryData?.userProfileActorProfiles.data.map((profile) => [
      profile.fromNationalId,
      profile.notificationSettings,
    ]),
  )

  const getCategoryContent = (fromNationalId: string) => {
    if (categoryLoading) {
      return <SkeletonLoader borderRadius="large" height={88} />
    }

    if (categoryError) {
      return <Problem error={categoryError} size="small" />
    }

    const settings = categorySettingsByActor.get(fromNationalId)
    const onlyActionable =
      settings?.onlyActionablePriorityNotifications ?? false

    return (
      <>
        {isActionablePrioritySettingAvailable && settings && (
          <ActionableOnlySettingsCard
            title={formatMessage(mNotifications.actionablePriorityOnlyTitle)}
            subtitle={formatMessage(
              mNotifications.actionablePriorityOnlyDescription,
            )}
            toggleLabel={formatMessage(
              mNotifications.actionablePriorityOnlyAriaLabel,
            )}
            checked={onlyActionable}
            onChange={(checked) =>
              handleActionablePriorityChange(fromNationalId, checked)
            }
          />
        )}
        {isActionablePrioritySettingAvailable && onlyActionable ? (
          <AlertMessage
            type="warning"
            title={formatMessage(
              mNotifications.actionablePriorityOnlyAlertTitle,
            )}
            message={formatMessage(
              mNotifications.actionablePriorityOnlyAlertMessage,
            )}
          />
        ) : settings?.senders.length ? (
          <NotificationCategorySettings
            senders={settings.senders}
            labelUse="h4"
            onCategoryChange={(senderId, category, checked) =>
              handleCategoryChange(fromNationalId, senderId, category, checked)
            }
          />
        ) : (
          <AlertMessage
            type="info"
            message={formatMessage(mNotifications.actorNoCategories)}
          />
        )}
      </>
    )
  }

  const getContent = () => {
    if (loading) {
      return <SkeletonLoader borderRadius="large" height={206} />
    }

    if (error) {
      return <Problem error={error} size="small" />
    }

    if (data?.userProfileActorProfiles.data.length === 0) {
      return (
        <Box
          display="flex"
          justifyContent="spaceBetween"
          alignItems="center"
          flexDirection="row"
          paddingLeft={[2, 4, 4, 10]}
          paddingRight={[2, 4, 4, 12]}
          paddingY={2}
          border="standard"
          borderRadius="large"
        >
          <Box flexGrow={1}>
            <Text variant="h4" as="h5" paddingBottom={1}>
              {formatMessage(mNotifications.noDelegationsTitle)}
            </Text>
            <Text>
              {formatMessage(mNotifications.noDelegationsDescriptions)}
            </Text>
          </Box>
          <Hidden below="lg">
            <Box
              className={styles.imageWrap}
              alignItems="center"
              justifyContent="flexEnd"
              display="flex"
            >
              <img src={'./assets/images/company.svg'} alt="" />
            </Box>
          </Hidden>
        </Box>
      )
    }

    return (
      <Stack space={2} component="ul">
        {data?.userProfileActorProfiles.data.map((actorProfile) => (
          <AccordionCard
            label={actorProfile.fromName}
            key={actorProfile.fromNationalId}
            id={`accordion-${actorProfile.fromNationalId}`}
          >
            <Box display="flex" flexDirection="column" rowGap={3}>
              <Box
                border="standard"
                paddingX={2}
                paddingTop={3}
                paddingBottom={3}
                borderRadius="large"
              >
                <ActorProfileSettingsCard profile={actorProfile} />
              </Box>
              {getCategoryContent(actorProfile.fromNationalId)}
              {userLoading ? (
                <SkeletonLoader borderRadius="large" height={88} />
              ) : userProfileError ? (
                <Problem error={userProfileError} size="small" />
              ) : userProfile ? (
                <ActorProfileEmails
                  actorProfile={actorProfile}
                  userProfile={userProfile as UserProfile}
                />
              ) : null}
            </Box>
          </AccordionCard>
        ))}
      </Stack>
    )
  }

  return (
    <Box dataTestId="actor-profile-settings-list">
      <Text variant="h4" as="h2" paddingTop={6} paddingBottom={1}>
        {formatMessage(mNotifications.delegations)}
      </Text>
      <Text as="p" paddingBottom={[2, 3]}>
        {formatMessage(mNotifications.delegationsDescription)}
      </Text>
      {getContent()}
    </Box>
  )
}
