import {
  Badge,
  ListItemSkeleton,
  SearchBar,
  StatusMessage,
  TableViewCell,
  TableViewGroup,
  Typography,
} from '@/ui'
import { router } from 'expo-router'
import { useMemo, useRef, useState } from 'react'
import { FormattedMessage, useIntl } from 'react-intl'
import { FlatList, Image, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTheme } from 'styled-components/native'
import {
  getBlockedBadgeTitle,
  NotificationCategoriesUnavailable,
  SenderSetting,
  showSettingsError,
  useNotificationCategoriesEnabled,
  useNotificationSettings,
} from '@/components/notification-categories'
import { NotificationSwitch } from '@/components/notification-switch'
import { PressableHighlight } from '@/components/pressable-highlight/pressable-highlight'
import { useFeatureFlag } from '@/components/providers/feature-flag-provider'
import { StackScreen } from '@/components/stack-screen'
import {
  useGetProfileQuery,
  useUpdateProfileMutation,
} from '@/graphql/types/schema'
import chevronForward from '@/ui/assets/icons/chevron-forward.png'

// Case- and accent-insensitive, so "kopa" matches "Kópavogsbær". þ, æ and ð
// have no decomposition and still have to be typed as such.
const normalize = (text: string) =>
  text.toLocaleLowerCase('is').normalize('NFD').replace(/[̀-ͯ]/g, '')

const SenderRow = ({ senderSetting }: { senderSetting: SenderSetting }) => {
  const theme = useTheme()
  const intl = useIntl()
  const senderId = senderSetting.sender?.id
  const badgeTitle = getBlockedBadgeTitle(intl, senderSetting.categories)

  return (
    <PressableHighlight
      onPress={() =>
        senderId &&
        router.navigate({
          pathname: '/notifications-categories-settings/[senderId]',
          params: { senderId },
        })
      }
    >
      <TableViewCell
        title={senderSetting.sender?.title ?? ''}
        accessory={
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: theme.spacing[1],
            }}
          >
            {badgeTitle && <Badge title={badgeTitle} variant="red" />}
            <Image source={chevronForward} style={{ width: 24, height: 24 }} />
          </View>
        }
      />
    </PressableHighlight>
  )
}

export default function NotificationCategoriesSettingsScreen() {
  const theme = useTheme()
  const intl = useIntl()
  const { bottom } = useSafeAreaInsets()
  const [query, setQuery] = useState('')

  const isEnabled = useNotificationCategoriesEnabled()

  const {
    data: settingsData,
    loading: settingsLoading,
    error: settingsError,
    networkStatus,
  } = useNotificationSettings(isEnabled !== true)

  const { data: profileData, error: profileError } = useGetProfileQuery({
    skip: isEnabled !== true,
  })
  const profile = profileData?.getUserProfile
  // No profile to edit, so show the error instead of a switch reading "off".
  const profileFailed = !profile && !!profileError
  const [updateProfile] = useUpdateProfileMutation()
  // One save at a time, so an older response can't land last and overwrite
  // the user's final choice. The ref drops taps before the re-render.
  const savingRef = useRef(false)
  const [saving, setSaving] = useState(false)

  const actionableAvailable = useFeatureFlag(
    'isOnlyActionablePriorityNotificationsEnabled',
    false,
  )

  const onlyActionable =
    actionableAvailable && !!profile?.onlyActionablePriorityNotifications

  const senders = useMemo(
    () =>
      (settingsData?.userNotificationSettings?.senders ?? []).filter((s) =>
        s.sender?.title?.trim(),
      ),
    [settingsData],
  )

  const normalizedQuery = normalize(query.trim())
  // Like the web portal: match on the institution or any of its categories.
  const filteredSenders = useMemo(
    () =>
      normalizedQuery
        ? senders.filter(
            (s) =>
              normalize(s.sender?.title ?? '').includes(normalizedQuery) ||
              s.categories.some((c) =>
                normalize(c.label).includes(normalizedQuery),
              ),
          )
        : senders,
    [senders, normalizedQuery],
  )

  const onOnlyActionableChange = (checked: boolean) => {
    if (!profile || savingRef.current) {
      return
    }
    savingRef.current = true
    setSaving(true)
    updateProfile({
      variables: { input: { onlyActionablePriorityNotifications: checked } },
      optimisticResponse: {
        updateProfile: {
          __typename: 'UserProfile',
          nationalId: profile.nationalId,
          mobilePhoneNumber: profile.mobilePhoneNumber,
          locale: profile.locale,
          email: profile.email,
          documentNotifications: profile.documentNotifications,
          canNudge: profile.canNudge,
          smsNotifications: profile.smsNotifications,
          onlyActionablePriorityNotifications: checked,
        },
      },
    })
      .catch(() => showSettingsError(intl))
      .finally(() => {
        savingRef.current = false
        setSaving(false)
      })
  }

  if (isEnabled === null) {
    return <StackScreen closeable />
  }

  if (!isEnabled) {
    return (
      <>
        <StackScreen closeable />
        <NotificationCategoriesUnavailable />
      </>
    )
  }

  const actionableOnlyTitle = intl.formatMessage({
    id: 'notificationsCategories.actionableOnlyTitle',
  })

  const header = (
    <>
      {actionableAvailable && profileFailed && (
        <View style={{ paddingHorizontal: theme.spacing[2] }}>
          {profileError && <StatusMessage error={profileError} />}
        </View>
      )}
      {actionableAvailable && !profileFailed && (
        <TableViewGroup>
          <TableViewCell
            title={actionableOnlyTitle}
            subtitle={intl.formatMessage({
              id: 'notificationsCategories.actionableOnlyDescription',
            })}
            accessory={
              <NotificationSwitch
                value={onlyActionable}
                accessibilityLabel={actionableOnlyTitle}
                disabled={!profile || saving}
                onValueChange={onOnlyActionableChange}
              />
            }
          />
        </TableViewGroup>
      )}
      {!onlyActionable && (
        <View
          style={{
            paddingHorizontal: theme.spacing[2],
            gap: theme.spacing[1],
          }}
        >
          <Typography>
            <FormattedMessage
              id="notificationsCategories.description"
              defaultMessage="Veldu frá hvaða stofnun eða flokki þú vilt fá tilkynningar."
            />
          </Typography>
          <Typography>
            <FormattedMessage
              id="notificationsCategories.disclaimer"
              defaultMessage="Hér birtast aðeins stofnanir og flokkar sem þú hefur þegar fengið skilaboð frá."
            />
          </Typography>
        </View>
      )}
      {!onlyActionable && (
        <View
          style={{
            flexDirection: 'row',
            marginBottom: theme.spacing[2],
            paddingHorizontal: theme.spacing[2],
            marginTop: theme.spacing[4],
          }}
        >
          <SearchBar
            value={query}
            onChangeText={setQuery}
            placeholder={intl.formatMessage({
              id: 'notificationsCategories.searchPlaceholder',
            })}
          />
        </View>
      )}
    </>
  )

  const renderEmpty = () => {
    if (onlyActionable) {
      return (
        <StatusMessage
          type="no_data"
          title={intl.formatMessage({
            id: 'notificationsCategories.actionableOnlyActiveTitle',
          })}
          message={intl.formatMessage({
            id: 'notificationsCategories.actionableOnlyActiveDescription',
          })}
        />
      )
    }
    if (settingsLoading) {
      return <ListItemSkeleton />
    }
    if (settingsError) {
      return <StatusMessage error={settingsError} />
    }
    if (senders.length > 0 && normalizedQuery) {
      return (
        <StatusMessage
          type="no_data"
          title={intl.formatMessage({
            id: 'notificationsCategories.noResultsTitle',
          })}
          message={intl.formatMessage({
            id: 'notificationsCategories.noResultsDescription',
          })}
        />
      )
    }
    return (
      <StatusMessage
        type="no_data"
        title={intl.formatMessage({ id: 'notificationsCategories.emptyTitle' })}
        message={intl.formatMessage({
          id: 'notificationsCategories.emptyDescription',
        })}
      />
    )
  }

  return (
    <>
      <StackScreen closeable networkStatus={networkStatus} />
      <FlatList
        data={onlyActionable ? [] : filteredSenders}
        keyExtractor={(item, index) => item.sender?.id ?? String(index)}
        ListHeaderComponent={header}
        ListEmptyComponent={
          <View style={{ paddingHorizontal: theme.spacing[2] }}>
            {renderEmpty()}
          </View>
        }
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingBottom: bottom + theme.spacing[4] }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        renderItem={({ item }) => <SenderRow senderSetting={item} />}
      />
    </>
  )
}
