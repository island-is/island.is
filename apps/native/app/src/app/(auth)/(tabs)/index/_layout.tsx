import { Stack } from 'expo-router'
import { Platform } from 'react-native'
import { useIntl } from 'react-intl'
import { useTheme } from 'styled-components/native'
import { tabScreenOptions } from '../../../../constants/screen-options'
import { useNotificationsStore } from '../../../../stores/notifications-store'

export default function IndexLayout() {
  const intl = useIntl()
  const theme = useTheme()
  const unseenCount = useNotificationsStore(({ unseenCount }) => unseenCount)
  return (
    <Stack
      initialRouteName="index"
      screenOptions={{
        ...tabScreenOptions,
      }}
    >
      <Stack.Screen
        name="index"
        options={{
          headerTitle: intl.formatMessage({ id: 'home.screenTitle' }),
          headerStyle:
            Platform.OS === 'android' && !theme.isDark
              ? { backgroundColor: theme.tokens.background.brandMinimal }
              : undefined,
        }}
      />
    </Stack>
  )
}
