import { Platform, Switch, View } from 'react-native'
import { useTheme } from 'styled-components/native'

type NotificationSwitchProps = {
  value: boolean
  disabled?: boolean
  onValueChange: (value: boolean) => void
  /** The setting's localized title, read out by screen readers. */
  accessibilityLabel?: string
}

// Same look as the other settings switches. thumbColor is Android-only: iOS
// keeps its native white thumb.
export const NotificationSwitch = ({
  value,
  disabled,
  onValueChange,
  accessibilityLabel,
}: NotificationSwitchProps) => {
  const theme = useTheme()

  return (
    <View>
      <Switch
        onValueChange={onValueChange}
        disabled={disabled}
        value={value}
        accessibilityLabel={accessibilityLabel}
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
