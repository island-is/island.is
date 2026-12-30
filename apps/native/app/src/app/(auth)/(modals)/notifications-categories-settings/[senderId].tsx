import {
  ListItemSkeleton,
  StatusMessage,
  TableViewCell,
  TableViewGroup,
  Typography,
} from '@/ui'
import { useLocalSearchParams, useNavigation } from 'expo-router'
import { useCallback } from 'react'
import { useIntl } from 'react-intl'
import { Platform, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTheme } from 'styled-components/native'
import {
  NotificationCategoriesUnavailable,
  useNotificationCategoriesEnabled,
  useNotificationSettings,
  useUpdateCategory,
} from '@/components/notification-categories'
import { NotificationSwitch } from '@/components/notification-switch'
import { StackScreen } from '@/components/stack-screen'
import { blueBackItem } from '@/constants/screen-options'

export default function NotificationSenderCategoriesScreen() {
  const theme = useTheme()
  const intl = useIntl()
  const { bottom } = useSafeAreaInsets()
  const { senderId } = useLocalSearchParams<{ senderId: string }>()
  const navigation = useNavigation()
  // This page is pushed inside the sheet's own stack, so the close item has
  // to dismiss the parent (the sheet), not just pop back to the list.
  const closeSheet = useCallback(
    () => navigation.getParent()?.goBack(),
    [navigation],
  )

  const isEnabled = useNotificationCategoriesEnabled()
  // Already in the cache from the list page, so this doesn't refetch.
  const { data, loading, error, networkStatus } = useNotificationSettings(
    isEnabled !== true,
  )
  const updateCategory = useUpdateCategory()

  const allSenders = data?.userNotificationSettings?.senders ?? []
  const senderSetting = allSenders.find((s) => s.sender?.id === senderId)

  if (isEnabled === null) {
    return <StackScreen closeable onClose={closeSheet} />
  }

  if (!isEnabled) {
    return (
      <>
        <StackScreen closeable onClose={closeSheet} />
        <NotificationCategoriesUnavailable />
      </>
    )
  }

  const renderContent = () => {
    if (senderSetting) {
      return (
        <TableViewGroup>
          {senderSetting.categories.map((category) => (
            <TableViewCell key={category.key} title="">
              {/* Own row layout: as an accessory the switch doesn't line up
                  with a title-only row. */}
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: theme.spacing[2],
                  paddingHorizontal: theme.spacing[2],
                }}
              >
                <Typography weight="400" style={{ flex: 1 }}>
                  {category.label}
                </Typography>
                <NotificationSwitch
                  value={!category.blocked}
                  accessibilityLabel={category.label}
                  onValueChange={(enabled) =>
                    updateCategory(allSenders, senderSetting, category, enabled)
                  }
                />
              </View>
            </TableViewCell>
          ))}
        </TableViewGroup>
      )
    }

    let status
    if (loading) {
      status = <ListItemSkeleton />
    } else if (error) {
      status = <StatusMessage error={error} />
    } else {
      // Stale or deep-linked id that isn't in the user's settings.
      status = (
        <StatusMessage
          type="no_data"
          title={intl.formatMessage({
            id: 'notificationsCategories.emptyTitle',
          })}
          message={intl.formatMessage({
            id: 'notificationsCategories.emptyDescription',
          })}
        />
      )
    }
    return <View style={{ padding: theme.spacing[2] }}>{status}</View>
  }

  return (
    <>
      <StackScreen
        closeable
        onClose={closeSheet}
        networkStatus={networkStatus}
        options={{
          title: senderSetting?.sender?.title ?? '',
          // closeable replaces the left items on iOS; keep the back chevron.
          // Android keeps the native back arrow.
          headerLeftItems: Platform.OS === 'ios' ? blueBackItem : undefined,
        }}
      />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{
          paddingTop: theme.spacing[2],
          paddingBottom: bottom + theme.spacing[4],
        }}
      >
        {renderContent()}
      </ScrollView>
    </>
  )
}
