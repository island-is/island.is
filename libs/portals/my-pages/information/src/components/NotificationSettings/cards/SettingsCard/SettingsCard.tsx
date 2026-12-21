import { Box, Text, ToggleSwitchButton } from '@island.is/island-ui/core'

import * as styles from './SettingsCard.css'

interface SettingsCardProps {
  title: string
  subtitle: string
  toggleLabel?: string
  checked: boolean
  onChange(active: boolean): void
  variant?: 'default' | 'card'
  disabled?: boolean
  titleAs?: 'h2' | 'h3' | 'h4'
}

export const SettingsCard = ({
  title,
  subtitle,
  toggleLabel,
  checked,
  onChange,
  variant = 'default',
  disabled = false,
  titleAs = 'h4',
}: SettingsCardProps) => {
  return (
    <Box
      display="flex"
      alignItems="center"
      justifyContent="spaceBetween"
      columnGap={3}
      border={variant === 'card' ? 'standard' : undefined}
      borderRadius={variant === 'card' ? 'large' : undefined}
      padding={variant === 'card' ? 3 : undefined}
    >
      <div>
        <Text variant="h5" as={titleAs} marginBottom={1}>
          {title}
        </Text>
        <Text variant="medium">{subtitle}</Text>
      </div>

      <ToggleSwitchButton
        label={toggleLabel || title}
        checked={checked}
        onChange={onChange}
        disabled={disabled}
        hiddenLabel
        className={styles.toggleButton}
      />
    </Box>
  )
}
