import { Stack } from 'expo-router'
import { useIntl } from 'react-intl'
import { Platform } from 'react-native'
import {
  sheetHeaderTitleOptions,
  tabScreenOptions,
} from '@/constants/screen-options'

export default function NotificationCategoriesSettingsLayout() {
  const intl = useIntl()
  return (
    <Stack>
      <Stack.Screen
        name="index"
        options={{
          ...tabScreenOptions,
          ...sheetHeaderTitleOptions,
          headerTitle: intl.formatMessage({
            id: 'notificationsCategories.title',
          }),
          // Sheet root: dismissed with the close item, so no back chevron.
          ...(Platform.OS === 'ios' && {
            unstable_headerLeftItems: () => [],
          }),
        }}
      />
      {/* Title is set by the page to the sender's name */}
      <Stack.Screen
        name="[senderId]"
        options={{ ...tabScreenOptions, ...sheetHeaderTitleOptions }}
      />
    </Stack>
  )
}
