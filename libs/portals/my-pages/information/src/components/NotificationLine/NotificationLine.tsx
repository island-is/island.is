import {
  NotificationMessage,
  NotificationMetadata,
  NotificationPriorityType,
  NotificationSender,
  NotificationCategory,
} from '@island.is/api/schema'
import { Box, Icon, Text, Tag } from '@island.is/island-ui/core'
import type { IconMapIcon } from '@island.is/island-ui/core'
import { theme } from '@island.is/island-ui/theme'
import { AvatarImage, LinkResolver } from '@island.is/portals/my-pages/core'
// import {
//   COAT_OF_ARMS,
//   resolveLink,
//   useMarkUserNotificationAsReadMutation,
// } from '@island.is/portals/my-pages/information'
import cn from 'classnames'
import { useWindowSize } from 'react-use'
import * as styles from './NotificationLine.css'
import { useLocale } from '@island.is/localization'
import { COAT_OF_ARMS, resolveLink } from '../../utils/notificationLinkResolver'
import { useMarkUserNotificationAsReadMutation } from '../../screens/Notifications/Notifications.generated'
import { dateFormat } from '@island.is/shared/constants'
import format from 'date-fns/format'
import differenceInCalendarDays from 'date-fns/differenceInCalendarDays'
import isValid from 'date-fns/isValid'

type NotificationType = 'general' | 'mail' | 'event'

const notificationTypeIcons: Record<NotificationType, IconMapIcon | undefined> =
  {
    general: undefined,
    mail: 'mail',
    event: 'calendar',
  }

interface Props {
  id: number
  data: {
    metadata: NotificationMetadata
    message: Omit<NotificationMessage, 'body'>
    sender: NotificationSender
    category: NotificationCategory
  }
  onClickCallback: () => void
  compact?: boolean
}

export const NotificationLine = ({
  id,
  data,
  onClickCallback,
  compact = false,
}: Props) => {
  const { width } = useWindowSize()
  const { formatDateFns } = useLocale()

  const [markAsRead] = useMarkUserNotificationAsReadMutation()

  const getSmartDate = (date: string): string => {
    const targetDate = new Date(date)

    if (!isValid(targetDate)) return ''

    const daysAgo = differenceInCalendarDays(new Date(), targetDate)

    if (daysAgo === 0) return 'Í dag'
    if (daysAgo === 1) return 'Í gær'

    return format(targetDate, dateFormat.is)
  }

  const isMobile = width < theme.breakpoints.md

  // const date = data.metadata?.created
  //   ? formatDateFns(new Date(data.metadata.created), 'd. MMM')
  //   : ''
  const date = data.metadata?.created ? getSmartDate(data.metadata.created) : ''

  const sender = data.sender.title ? data.sender.title : data.sender.id

  const isRead = data.metadata?.read

  const priorityType =
    data.metadata.priorityType ?? NotificationPriorityType.Informative
  const notificationType: NotificationType = 'mail'
  const notificationIcon = notificationTypeIcons[notificationType]

  const getTag = () => {
    switch (priorityType) {
      case NotificationPriorityType.Informative:
        return <Tag variant="blue">Upplýsingar</Tag>
      case NotificationPriorityType.Important:
        return <Tag variant="warn">Mikilvægt</Tag>
      case NotificationPriorityType.Actionable:
        return (
          <Tag variant="red" outlined>
            Krefst aðgerðar
          </Tag>
        )
      default:
        return ''
    }
  }

  return (
    <Box className={styles.lineWrapper}>
      <LinkResolver
        className={styles.link}
        href={resolveLink(data.message?.link)}
        callback={() => {
          markAsRead({ variables: { id } })
          onClickCallback()
        }}
      >
        <Box
          display="flex"
          position="relative"
          borderWidth="standard"
          borderRadius="large"
          padding={2}
          width="full"
          className={cn(
            styles.lineSeverity[priorityType],
            priorityType !== NotificationPriorityType.Actionable &&
              (isRead ? styles.read : styles.unread),
          )}
        >
          <Box className={styles.avatarWrapper}>
            <AvatarImage
              img={data.sender?.logoUrl ?? COAT_OF_ARMS}
              background={
                priorityType === NotificationPriorityType.Actionable
                  ? 'white'
                  : 'blue100'
              }
              as="div"
              imageClass={styles.imgV2}
            />
            {/* {notificationIcon && (
              <Box
                className={styles.avatarRing}
                background="blue100"
                borderRadius="full"
                display="flex"
                alignItems="center"
                justifyContent="center"
              >
                <Icon icon={notificationIcon} color="blue400" size="small" />
              </Box>
            )} */}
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
            <Box display="flex" flexDirection="row" alignItems="center">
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
                  <Text variant={isMobile ? 'medium' : 'small'}>
                    {data.sender.title}
                  </Text>
                  <InformationLineSeparator isMobile={isMobile} />
                </>
              )}
              <Text variant={isMobile ? 'medium' : 'small'}>
                {data.category.label}
              </Text>

              <InformationLineSeparator isMobile={isMobile} />
              <Text variant={isMobile ? 'medium' : 'small'}>{date}</Text>
            </Box>

            <Box
              display="flex"
              flexDirection="row"
              justifyContent="spaceBetween"
            >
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
              <Box
                display="flex"
                flexDirection="row"
                justifyContent="spaceBetween"
              >
                <Text
                  variant={isMobile ? 'medium' : 'small'}
                  className={styles.displayBody}
                >
                  {data.message.displayBody}
                </Text>
              </Box>
            )}
          </Box>
        </Box>
      </LinkResolver>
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
