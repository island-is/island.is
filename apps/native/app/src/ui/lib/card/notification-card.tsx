import React, { isValidElement } from 'react'
import { FormattedDate, useIntl } from 'react-intl'
import { Image, ImageSourcePropType } from 'react-native'
import styled, { useTheme } from 'styled-components/native'
import { token } from '../../utils/dynamic-color'
import { Badge } from '../badge/badge'
import { Strong, Typography } from '../typography/typography'

const Host = styled.TouchableHighlight<{ unread?: boolean }>`
  background-color: ${({ theme, unread }) =>
    unread ? theme.tokens.background.brandMinimal : 'transparent'};
`

const Cell = styled.View`
  padding-horizontal: ${({ theme }) => theme.spacing[2]}px;
  padding-vertical: ${({ theme }) => theme.spacing[3]}px;
  border-bottom-width: ${({ theme }) => theme.border.width.standard}px;
  border-bottom-color: ${token((t) => t.border.primary)};
`

const Container = styled.View`
  flex-direction: row;
  align-items: flex-start;
  justify-content: flex-start;
  column-gap: ${({ theme }) => theme.spacing[2]}px;
`

const Heading = styled.View`
  flex-direction: row;
  justify-content: space-around;
  align-items: flex-start;
`

const Icon = styled.View<{ unread?: boolean; size?: number }>`
  background-color: ${({ theme, unread }) =>
    unread
      ? theme.tokens.background.invert
      : theme.tokens.background.brandMinimal};
  height: ${({ size }) => size ?? 42}px;
  width: ${({ size }) => size ?? 42}px;
  align-items: center;
  justify-content: center;
  border-radius: ${({ theme }) => theme.border.radius.full};
  flex-direction: column;
`

const Row = styled.View`
  flex-direction: column;
  flex: 1;
  row-gap: ${({ theme }) => theme.spacing.smallGutter}px;
`

const MetaRow = styled.View`
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  column-gap: ${({ theme }) => theme.spacing[1]}px;
`

const BadgeWrapper = styled.View`
  align-self: flex-start;
`

const isSameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate()

interface CardProps {
  id: number | string
  icon?: ImageSourcePropType | React.ReactNode
  date?: Date
  title: string
  message: string
  unread?: boolean
  actions?: Array<{ text: string; onPress(id: string | number): void }>
  testID?: string
  /**
   * 'priority' shows the priority badge, the sender and category line with a
   * relative date, and a smaller logo. 'default' is the original layout.
   */
  layout?: 'default' | 'priority'
  /** NotificationPriorityType: 'Actionable' | 'Important' | 'Informative' */
  priority?: string | null
  senderName?: string
  category?: string
  onPress(id: number | string): void
}

export const NotificationCard = ({
  id,
  onPress,
  title,
  message,
  date,
  icon,
  unread,
  testID,
  layout = 'default',
  priority,
  senderName,
  category,
}: CardProps) => {
  const theme = useTheme()
  const intl = useIntl()
  const isPriority = layout === 'priority'

  const badge =
    priority === 'Actionable'
      ? {
          title: intl.formatMessage({
            id: 'notifications.priority.actionable',
          }),
          variant: 'red' as const,
        }
      : priority === 'Important'
      ? {
          title: intl.formatMessage({ id: 'notifications.priority.important' }),
          variant: 'yellow' as const,
        }
      : null

  const renderDate = () => {
    if (!date) return null
    const now = new Date()
    const yesterday = new Date(now)
    yesterday.setDate(now.getDate() - 1)
    if (isSameDay(date, now)) {
      return intl.formatMessage({ id: 'notifications.today' })
    }
    if (isSameDay(date, yesterday)) {
      return intl.formatMessage({ id: 'notifications.yesterday' })
    }
    return (
      <FormattedDate
        value={date}
        day="2-digit"
        month="2-digit"
        year="numeric"
      />
    )
  }

  return (
    <Host
      onPress={() => onPress(id)}
      underlayColor={theme.tokens.app.background.pressed}
      activeOpacity={1}
      unread={unread}
      testID={testID}
    >
      <Cell>
        <Container>
          {icon && isValidElement(icon) ? (
            icon
          ) : icon ? (
            <Icon unread={unread} size={isPriority ? 32 : undefined}>
              <Image
                source={icon as ImageSourcePropType}
                style={
                  isPriority
                    ? { width: 20, height: 20 }
                    : { width: 24, height: 24 }
                }
              />
            </Icon>
          ) : null}
          <Row>
            {isPriority ? (
              <>
                {badge && (
                  <BadgeWrapper>
                    <Badge title={badge.title} variant={badge.variant} />
                  </BadgeWrapper>
                )}
                <MetaRow>
                  <Typography
                    variant="body3"
                    numberOfLines={1}
                    style={{ flexShrink: 1 }}
                  >
                    {senderName && <Strong>{senderName}</Strong>}
                    {senderName && category ? ' | ' : ''}
                    {category}
                  </Typography>
                  {date && (
                    <Typography variant="body3">{renderDate()}</Typography>
                  )}
                </MetaRow>
                <Typography variant="heading5">{title}</Typography>
                <Typography>{message}</Typography>
              </>
            ) : (
              <>
                <Heading>
                  <Typography variant="heading5" style={{ flex: 1 }}>
                    {title}
                  </Typography>
                  {date && (
                    <Typography variant="body3">
                      <FormattedDate value={date} />
                    </Typography>
                  )}
                </Heading>
                <Typography>{message}</Typography>
              </>
            )}
          </Row>
        </Container>
      </Cell>
    </Host>
  )
}
