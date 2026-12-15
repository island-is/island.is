import {
  NotificationMessage,
  NotificationMetadata,
  NotificationPriorityType,
  NotificationSender,
  NotificationCategory,
} from '@island.is/api/schema'
import { Box, Icon, Text, Tag, toast } from '@island.is/island-ui/core'
import type { IconMapIcon } from '@island.is/island-ui/core'
import { theme } from '@island.is/island-ui/theme'
import { useLocale, useNamespaces } from '@island.is/localization'
import { LinkResolver } from '@island.is/portals/my-pages/core'
import cn from 'classnames'
import { useWindowSize } from 'react-use'
import * as styles from './NotificationLine.css'
import { COAT_OF_ARMS, resolveLink } from '../../utils/notificationLinkResolver'
import { useMarkUserNotificationAsReadMutation } from '../../screens/Notifications/Notifications.generated'
import { mNotificationLine } from '../../lib/messages'
import { dateFormat } from '@island.is/shared/constants'
import format from 'date-fns/format'
import differenceInCalendarDays from 'date-fns/differenceInCalendarDays'
import isValid from 'date-fns/isValid'
import parseISO from 'date-fns/parseISO'

const deadlineTimeZone = 'Atlantic/Reykjavik'
const deadlineCalendarDate = new Intl.DateTimeFormat('en', {
  timeZone: deadlineTimeZone,
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
})

const getDeadlineCalendarDay = (date: Date) => {
  const parts = deadlineCalendarDate.formatToParts(date)
  const part = (type: 'year' | 'month' | 'day') =>
    Number(parts.find((part) => part.type === type)?.value)

  // Count calendar days without using the browser's local midnight.
  return Date.UTC(part('year'), part('month') - 1, part('day')) / 86_400_000
}

const notificationTypeIcons: Record<string, IconMapIcon | undefined> = {
  EVENT: 'calendar',
  MAIL: 'mail',
}

interface Props {
  id: number
  data: {
    metadata: NotificationMetadata
    message: Omit<NotificationMessage, 'body'>
    sender: NotificationSender
    category: NotificationCategory
  }
  onClickCallback?: () => void
  compact?: boolean
  fallbackHref?: string
}

export const NotificationLine = ({
  id,
  data,
  onClickCallback,
  compact = false,
  fallbackHref = '',
}: Props) => {
  useNamespaces('sp.notification-line')
  const { formatMessage, locale } = useLocale()
  const { width } = useWindowSize()

  const [markAsRead, { loading: markingAsRead }] =
    useMarkUserNotificationAsReadMutation()

  const getRelativeDate = (date: string): string => {
    const targetDate = new Date(date)

    if (!isValid(targetDate)) return ''

    const daysAgo = differenceInCalendarDays(new Date(), targetDate)

    if (daysAgo === 0) return formatMessage(mNotificationLine.today)
    if (daysAgo === 1) return formatMessage(mNotificationLine.yesterday)

    return format(targetDate, dateFormat.is)
  }

  const isMobile = width < theme.breakpoints.md

  const date = data.metadata?.created
    ? getRelativeDate(data.metadata.created)
    : ''

  const isRead = data.metadata?.read

  const priorityType =
    data.metadata.priorityType ?? NotificationPriorityType.Informative
  const notificationIcon =
    notificationTypeIcons[data.metadata.sourceType?.toUpperCase() ?? '']

  const getDeadlineLabel = (value: string): string => {
    const targetDate = parseISO(value)
    if (!isValid(targetDate)) return ''

    const now = new Date()
    const expired = targetDate <= now
    const days =
      getDeadlineCalendarDay(targetDate) - getDeadlineCalendarDay(now)

    if (!expired && days === 0) {
      return formatMessage(mNotificationLine.deadlineToday)
    }

    const date = new Intl.DateTimeFormat(locale === 'is' ? 'is-IS' : 'en-US', {
      timeZone: deadlineTimeZone,
      day: 'numeric',
      month: 'long',
    }).format(targetDate)

    return expired
      ? formatMessage(mNotificationLine.deadlineExpired, { date })
      : formatMessage(mNotificationLine.deadlineRemaining, {
          days,
          date,
        })
  }

  const deadline = data.metadata?.deadline
    ? getDeadlineLabel(data.metadata.deadline)
    : ''

  const getTag = () => {
    switch (priorityType) {
      case NotificationPriorityType.Informative:
        return (
          <Tag variant="blue">
            {formatMessage(mNotificationLine.priorityInformative)}
          </Tag>
        )
      case NotificationPriorityType.Important:
        return (
          <Tag variant="warn">
            {formatMessage(mNotificationLine.priorityImportant)}
          </Tag>
        )
      case NotificationPriorityType.Actionable:
        return (
          <Tag variant="red" outlined>
            {formatMessage(mNotificationLine.priorityActionable)}
          </Tag>
        )
      default:
        return ''
    }
  }

  const href = resolveLink(data.message.link) || fallbackHref
  const markAsReadWithoutNavigation = async () => {
    if (markingAsRead) return

    try {
      const { data } = await markAsRead({ variables: { id } })
      if (data?.markNotificationAsRead?.data.metadata.read) return
    } catch {
      // Keep the card unread so the user can try again.
    }

    toast.error(formatMessage(mNotificationLine.markAsReadError))
  }

  const card = (
    <Box
      display="flex"
      position="relative"
      borderWidth="standard"
      borderRadius="large"
      padding={2}
      width="full"
      className={cn(
        priorityType === NotificationPriorityType.Actionable && isRead
          ? styles.lineSeverity.ActionableRead
          : styles.lineSeverity[priorityType],
        priorityType !== NotificationPriorityType.Actionable &&
          (isRead ? styles.read : styles.unread),
      )}
    >
      <Box className={styles.avatarWrapper}>
        <Box
          component="img"
          src={data.sender?.logoUrl ?? COAT_OF_ARMS}
          alt=""
          className={styles.imgV2}
        />
      </Box>

      <Box
        width="full"
        display="flex"
        flexDirection="column"
        paddingLeft={isMobile ? 'p2' : 2}
        minWidth={0}
        rowGap={1}
      >
        {!compact && <Box className={styles.tagWrapper}>{getTag()}</Box>}

        {/* Information line */}
        <Box
          display="flex"
          flexDirection="row"
          flexWrap="wrap"
          alignItems="center"
        >
          {notificationIcon && (
            <Icon
              icon={notificationIcon}
              color="blue400"
              size="small"
              type="outline"
              className={styles.sourceIcon}
            />
          )}
          {data.sender.title && (
            <>
              <Text
                variant={isMobile ? 'medium' : 'small'}
                className={styles.informationValue}
              >
                {data.sender.title}
              </Text>
              <InformationLineSeparator isMobile={isMobile} />
            </>
          )}
          <Text
            variant={isMobile ? 'medium' : 'small'}
            className={styles.informationValue}
          >
            {data.category.label}
          </Text>

          <InformationLineSeparator isMobile={isMobile} />
          <Text
            variant={isMobile ? 'medium' : 'small'}
            className={styles.informationValue}
          >
            {date}
          </Text>
        </Box>

        <Box display="flex" flexDirection="row" justifyContent="spaceBetween">
          <Text
            fontWeight="semiBold"
            variant={isMobile ? 'default' : 'medium'}
            color="currentColor"
            truncate
          >
            {data.message.title}
          </Text>
        </Box>
        {!compact && (
          <Box display="flex" flexDirection="row" justifyContent="spaceBetween">
            <Text
              variant={isMobile ? 'medium' : 'small'}
              className={styles.displayBody}
            >
              {data.message.displayBody}
            </Text>
          </Box>
        )}
        {deadline && (
          <Text
            variant={isMobile ? 'medium' : 'small'}
            color="red600"
            fontWeight="semiBold"
          >
            {deadline}
          </Text>
        )}
      </Box>
      {!href && !isRead && (
        <button
          type="button"
          className={styles.markAsReadButton}
          aria-label={formatMessage(mNotificationLine.markAsRead)}
          aria-disabled={markingAsRead}
          onClick={markAsReadWithoutNavigation}
        />
      )}
    </Box>
  )

  return (
    <Box className={styles.lineWrapper}>
      {href ? (
        <LinkResolver
          className={styles.link}
          href={href}
          callback={() => {
            markAsRead({ variables: { id } })
            onClickCallback?.()
          }}
        >
          {card}
        </LinkResolver>
      ) : (
        card
      )}
    </Box>
  )
}

const InformationLineSeparator = ({ isMobile }: { isMobile: boolean }) => (
  <Text
    className={styles.informationSeparator}
    variant={isMobile ? 'medium' : 'small'}
    aria-hidden="true"
  >
    ·
  </Text>
)

export default NotificationLine
