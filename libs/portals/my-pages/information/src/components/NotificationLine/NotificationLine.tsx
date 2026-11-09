import {
  NotificationMessage,
  NotificationMetadata,
  NotificationSender,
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

type NotificationSeverity = 'info' | 'warning' | 'error'
type NotificationType = 'general' | 'document' | 'event'

const notificationTypeIcons: Record<NotificationType, IconMapIcon | undefined> =
  {
    general: undefined,
    document: 'document',
    event: 'calendar',
  }

interface Props {
  id: number
  data: {
    metadata: NotificationMetadata
    message: Omit<NotificationMessage, 'body'>
    sender: NotificationSender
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

  const sender = data.sender.name ? data.sender.name : data.sender.id

  const isRead = data.metadata?.read

  const severity: NotificationSeverity = 'info'
  const notificationType: NotificationType = 'document'
  const notificationIcon = notificationTypeIcons[notificationType]

  const getTag = () => {
    switch (severity) {
      case 'info':
        return <Tag variant="blue">Upplýsingar</Tag>
      case 'warning':
        return <Tag variant="warn">Mikilvægt</Tag>
      case 'error':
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
          className={styles.lineSeverity[severity]}
        >
          <Box className={styles.avatarWrapper}>
            <AvatarImage
              img={data.sender?.logoUrl ?? COAT_OF_ARMS}
              background={severity === 'error' ? 'red100' : 'white'}
              as="div"
              imageClass={styles.imgV2}
            />
            {notificationIcon && (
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
            )}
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
            <Box display="flex" flexDirection="row">
              {sender && (
                <>
                  <Text variant={isMobile ? 'medium' : 'small'}>{sender}</Text>
                  <InformationLineSeparator isMobile={isMobile} />
                </>
              )}
              <Text variant={isMobile ? 'medium' : 'small'}>Flokkur</Text>

              <InformationLineSeparator isMobile={isMobile} />
              <Text variant={isMobile ? 'medium' : 'small'}>{date}</Text>
            </Box>

            <Box
              display="flex"
              flexDirection="row"
              justifyContent="spaceBetween"
            >
              <Text
                fontWeight={isRead ? 'regular' : 'semiBold'}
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
