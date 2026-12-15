import { Platform, Switch, View } from 'react-native'
import { useTheme } from 'styled-components/native'

type NotificationSwitchProps = {
  value: boolean
  disabled?: boolean
  onValueChange: (value: boolean) => void
}

// Same look as the other settings switches. thumbColor is Android-only: iOS
// keeps its native white thumb.
export const NotificationSwitch = ({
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
