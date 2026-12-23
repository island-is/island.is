import { useId } from 'react'
import { NotificationSenderSetting } from '@island.is/api/schema'
import {
  AccordionCard,
  Box,
  Stack,
  Tag,
  Text,
  ToggleSwitchButton,
} from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import { mNotifications } from '../../lib/messages'
import * as styles from './cards/SettingsCard/SettingsCard.css'

interface NotificationCategorySettingsProps {
  senders: NotificationSenderSetting[]
  labelUse?: 'h3' | 'h4'
  onCategoryChange: (
    senderId: string,
    category: string,
    checked: boolean,
  ) => void
}

export const NotificationCategorySettings = ({
  senders,
  labelUse,
  onCategoryChange,
}: NotificationCategorySettingsProps) => {
  const { formatMessage } = useLocale()
  const id = useId()

  return (
    <Stack space={1}>
      {senders.map(({ sender: { id: senderId, title }, categories }) => {
        if (!senderId || !title?.trim()) {
          return null
        }

        const blockedCount = categories.filter(
          (category) => category.blocked,
        ).length

        return (
          <AccordionCard
            key={senderId}
            id={`notification-type-settings-${id}-${senderId}`}
            labelUse={labelUse}
            label={
              <Box
                component="span"
                display="flex"
                justifyContent="spaceBetween"
                zIndex={10}
                width="full"
              >
                <Text as="span" variant="h4">
                  {title}
                </Text>
                {blockedCount > 0 && (
                  <Tag variant="rose" outlined>
                    {formatMessage(mNotifications.categoriesBlockedCount, {
                      count: blockedCount,
                    })}
                  </Tag>
                )}
              </Box>
            }
          >
            <Box paddingY={2} paddingBottom={1}>
              {categories.map((category, index) => (
                <Box
                  key={category.key}
                  background={index % 2 === 0 ? 'blue100' : 'white'}
                  padding={2}
                >
                  <Box
                    display="flex"
                    alignItems="center"
                    justifyContent="spaceBetween"
                    columnGap={2}
                  >
                    <Text>{category.label}</Text>
                    <ToggleSwitchButton
                      label={category.label}
                      checked={!category.blocked}
                      hiddenLabel
                      className={styles.toggleButton}
                      onChange={(checked) =>
                        onCategoryChange(senderId, category.category, checked)
                      }
                    />
                  </Box>
                </Box>
              ))}
            </Box>
          </AccordionCard>
        )
      })}
    </Stack>
  )
}
