import React, { useRef } from 'react'
import { FormattedMessage, useIntl } from 'react-intl'
import {
  Linking,
  Platform,
  Alert as RNAlert,
  ScrollView,
  Switch,
  View,
} from 'react-native'
import { useTheme } from 'styled-components/native'

import { useFeatureFlag } from '@/components/providers/feature-flag-provider'
import {
  UpdateProfileMutation,
  UpdateUserProfileInput,
  useGetProfileQuery,
  useUpdateProfileMutation,
} from '@/graphql/types/schema'
import { SectionHeader, TableViewCell, TableViewGroup, Typography } from '@/ui'
import { NotificationsPermissionAlert } from '@/components/notifications-permission-alert'
import { useNotificationsPermission } from '@/hooks/use-notifications-permission'
import { ensureNotificationsPermission } from '@/utils/permissions'

type NotificationSwitchProps = {
  value: boolean
  disabled: boolean
  onValueChange: (value: boolean) => void
}

// Same look as the other settings switches. thumbColor is Android-only: iOS
// keeps its native white thumb.
const NotificationSwitch = ({
  value,
  disabled,
  onValueChange,
}: NotificationSwitchProps) => {
  const theme = useTheme()

  return (
    <View>
      <Switch
        onValueChange={onValueChange}
        disabled={disabled}
        value={value}
        thumbColor={Platform.select({
          android: theme.tokens.app.background.neutral,
        })}
        trackColor={{
          false: theme.tokens.app.border.neutral,
          true: theme.tokens.interactive.background.primary,
        }}
      />
    </View>
  )
}

export default function NotificationChannelSettingsScreen() {
  const intl = useIntl()
  const theme = useTheme()

  const { data, loading } = useGetProfileQuery()
  const [updateProfileMutation] = useUpdateProfileMutation()
  const isSmsNotificationEnabled = useFeatureFlag(
    'isSmsNotificationEnabled',
    false,
    null,
  )

  // Read straight from the cache. An optimistic response writes the new value
  // there synchronously, so the Switch flips at once and snaps back on error.
  const profile = data?.getUserProfile
  const documentNotifications = !!profile?.documentNotifications
  const emailNotifications = !!profile?.canNudge
  const smsNotifications = !!profile?.smsNotifications

  // Ignores taps while a mutation is in flight: every response carries the
  // whole profile, so an older one arriving last would overwrite newer values.
  // A ref, not state, because two taps can land before a re-render. The
  // switches are deliberately not disabled meanwhile: a disabled Switch is
  // drawn dimmed, so all of them would flicker on every tap. An ignored tap
  // just snaps back, since its `value` prop never changed.
  const updatePendingRef = useRef(false)
  const switchesDisabled = loading && !data

  const {
    status: osNotificationsStatus,
    refresh: refreshNotificationsPermission,
  } = useNotificationsPermission()

  // The toggle is only a preference, so warn when the OS disagrees: `denied` can
  // only be undone in system settings, `undetermined` can still be prompted for.
  const notificationsBlockedByOs =
    documentNotifications && osNotificationsStatus === 'denied'
  const notificationsNotEnabledYet =
    documentNotifications && osNotificationsStatus === 'undetermined'

  // Returns false when the update was not started.
  const updateProfile = (input: UpdateUserProfileInput) => {
    if (updatePendingRef.current || !profile) {
      return false
    }

    const optimisticProfile: NonNullable<
      UpdateProfileMutation['updateProfile']
    > = {
      __typename: 'UserProfile',
      nationalId: profile.nationalId,
      mobilePhoneNumber: profile.mobilePhoneNumber,
      locale: profile.locale,
      email: profile.email,
      documentNotifications:
        input.documentNotifications ?? profile.documentNotifications,
      canNudge: input.canNudge ?? profile.canNudge,
      smsNotifications: input.smsNotifications ?? profile.smsNotifications,
      onlyActionablePriorityNotifications:
        profile.onlyActionablePriorityNotifications,
    }

    updatePendingRef.current = true

    updateProfileMutation({
      variables: { input },
      optimisticResponse: { updateProfile: optimisticProfile },
    })
      .catch(() => {
        RNAlert.alert(
          intl.formatMessage({
            id: 'settings.communication.newNotificationsErrorTitle',
          }),
          intl.formatMessage({
            id: 'settings.communication.newNotificationsErrorDescription',
          }),
        )
      })
      .finally(() => {
        updatePendingRef.current = false
      })

    return true
  }

  const onNotificationsBlockedPress = () => {
    Linking.openSettings()
  }

  const onAllowNotificationsPress = async () => {
    try {
      await ensureNotificationsPermission()
    } catch {
      // Nothing to tell the user: the refresh below leaves the banner showing
      // whatever the OS actually reports.
    } finally {
      refreshNotificationsPermission()
    }
  }

  const onDocumentNotificationsChange = async (value: boolean) => {
    // Turning it off cannot revoke the OS permission, so there is nothing to do.
    if (!updateProfile({ documentNotifications: value }) || !value) {
      return
    }

    try {
      const outcome = await ensureNotificationsPermission()

      // No prompt is possible, so offer system settings instead.
      if (outcome === 'blocked') {
        RNAlert.alert(
          intl.formatMessage({
            id: 'settings.communication.notificationsBlockedAlertTitle',
          }),
          intl.formatMessage({
            id: 'settings.communication.notificationsBlockedAlertDescription',
          }),
          [
            {
              text: intl.formatMessage({
                id: 'settings.communication.notificationsBlockedAlertCancelButton',
              }),
              style: 'cancel',
            },
            {
              text: intl.formatMessage({
                id: 'settings.communication.notificationsBlockedAlertOpenSettingsButton',
              }),
              onPress: onNotificationsBlockedPress,
            },
          ],
        )
      }
    } catch {
      // Reading or requesting the permission failed; the banner stays in sync
      // with the OS through the refresh below.
    } finally {
      refreshNotificationsPermission()
    }
  }

  return (
    <ScrollView>
      <View
        style={{
          marginHorizontal: theme.spacing[2],
          marginBottom: theme.spacing[2],
        }}
      >
        <SectionHeader>
          <FormattedMessage
            id="notificationsChannels.title"
            defaultMessage="Samskiptaleiðir"
          />
        </SectionHeader>
        <Typography>
          <FormattedMessage
            id="notificationsChannels.description"
            defaultMessage="Veldu hvernig þú vilt fá tilkynningar frá stofnunum."
          />
        </Typography>
      </View>
      <TableViewGroup>
        {notificationsNotEnabledYet && (
          <NotificationsPermissionAlert
            titleId="settings.communication.notificationsNotEnabledTitle"
            messageId="settings.communication.notificationsNotEnabledDescription"
            linkTextId="settings.communication.notificationsNotEnabledLinkText"
            onPress={onAllowNotificationsPress}
          />
        )}
        {notificationsBlockedByOs && (
          <NotificationsPermissionAlert
            titleId="settings.communication.notificationsBlockedTitle"
            messageId="settings.communication.notificationsBlockedDescription"
            linkTextId="settings.communication.notificationsBlockedLinkText"
            onPress={onNotificationsBlockedPress}
          />
        )}
        <TableViewCell
          title={intl.formatMessage({
            id: 'settings.communication.newNotificationsEmailLabel',
          })}
          subtitle={intl.formatMessage({
            id: 'settings.communication.newNotificationsEmailDescription',
          })}
          accessory={
            <NotificationSwitch
              value={emailNotifications}
              disabled={switchesDisabled}
              onValueChange={(value) => updateProfile({ canNudge: value })}
            />
          }
        />
        <TableViewCell
          title={intl.formatMessage({
            id: 'settings.communication.newNotificationsInAppLabel',
          })}
          subtitle={intl.formatMessage({
            id: 'settings.communication.newNotificationsInAppDescription',
          })}
          accessory={
            <NotificationSwitch
              value={documentNotifications}
              disabled={switchesDisabled}
              onValueChange={onDocumentNotificationsChange}
            />
          }
        />
        {/* null until the flag resolves, so the cell never flashes in and out. */}
        {isSmsNotificationEnabled && (
          <TableViewCell
            title={intl.formatMessage({
              id: 'settings.communication.newNotificationsSmsLabel',
            })}
            subtitle={intl.formatMessage({
              id: 'settings.communication.newNotificationsSmsDescription',
            })}
            accessory={
              <NotificationSwitch
                value={smsNotifications}
                disabled={switchesDisabled}
                onValueChange={(value) =>
                  updateProfile({ smsNotifications: value })
                }
              />
            }
          />
        )}
      </TableViewGroup>
    </ScrollView>
  )
}
