import {
  Box,
  Icon,
  SkeletonLoader,
  Stack,
  Text,
} from '@island.is/island-ui/core'
import { useLocale, useNamespaces } from '@island.is/localization'
import { AvatarImage, LinkResolver, m } from '@island.is/portals/my-pages/core'
import { RequestDelegationButton } from '@island.is/portals/core'
import { useUserInfo } from '@island.is/react-spa/bff'
import { Problem } from '@island.is/react-spa/shared'
import {
  hasNotificationScopes,
  notificationScopes,
} from '@island.is/auth/scopes'
import {
  useGetUserNotificationsOverviewQuery,
  useMarkUserNotificationAsReadMutation,
} from '../../screens/Notifications/Notifications.generated'
import { InformationPaths } from '../../lib/paths'
import { mInformationNotifications } from '../../lib/messages'
import { COAT_OF_ARMS, resolveLink } from '../../utils/notificationLinkResolver'
import * as styles from './NotificationsBox.css'
import { NotificationLine } from '../NotificationLine/NotificationLine'

interface Props {
  limit: number
  title?: string
  showViewAllArrow?: boolean
}

/* Problem doesn't fit here: its custom no_data layout renders
   side-by-side (too wide for this card) and requires a body message.
   This mirrors the empty-state styling of DocumentsEmpty instead. */
const StateMessage = ({
  title,
  text,
  imgSrc,
}: {
  title: string
  text?: string
  imgSrc: string
}) => (
  <Box
    display="flex"
    flexDirection="column"
    alignItems="center"
    paddingTop={2}
    rowGap={2}
    paddingX={[4, 4, 0]}
  >
    <Text variant="h4" textAlign="center">
      {title}
    </Text>
    {text && (
      <Text textAlign="center" whiteSpace="preLine">
        {text}
      </Text>
    )}
    <Box paddingTop={2}>
      <img src={imgSrc} alt="" className={styles.stateImage} />
    </Box>
  </Box>
)

export const NotificationsBox = ({
  limit,
  title,
  showViewAllArrow = true,
}: Props) => {
  useNamespaces('sp.information-notifications')
  const { formatMessage, lang } = useLocale()
  const userInfo = useUserInfo()
  const hasDelegationAccess = hasNotificationScopes(userInfo?.scopes)

  const [markAsRead] = useMarkUserNotificationAsReadMutation()

  const { data, loading, error } = useGetUserNotificationsOverviewQuery({
    variables: {
      input: { limit: limit, before: '', after: '' },
      locale: lang,
    },
    skip: !hasDelegationAccess,
  })

  console.log('has delegation access', hasDelegationAccess)

  const notifications = data?.userNotificationsOverview?.data ?? []

  const handleNotificationClick = (id: number) =>
    markAsRead({ variables: { id } })

  return (
    <Box
      position="relative"
      background="white"
      borderRadius="large"
      borderWidth="standard"
      borderColor="blue200"
      paddingTop={3}
      paddingBottom={3}
      paddingX={[0, 0, 4]}
    >
      {!loading && !hasDelegationAccess && (
        <span className={styles.lock} aria-hidden="true">
          <Icon icon="lockClosed" type="outline" color="blue600" size="small" />
        </span>
      )}

      <Box
        display="flex"
        justifyContent="spaceBetween"
        alignItems="center"
        marginBottom={2}
        paddingX={[2, 2, 0]}
      >
        <LinkResolver
          href={InformationPaths.Notifications}
          className={styles.headerLink}
        >
          <Box
            display="flex"
            alignItems="center"
            columnGap={2}
            overflow="hidden"
          >
            <Icon
              icon="notifications"
              type="outline"
              color="blue400"
              size="medium"
            />
            <Text variant="h4" as="h2" color="blue400" truncate>
              {title ?? formatMessage(m.notifications)}
            </Text>
          </Box>
        </LinkResolver>
        {hasDelegationAccess && showViewAllArrow && (
          <LinkResolver
            href={InformationPaths.Notifications}
            aria-label={formatMessage(m.notificationsViewAll)}
            className={styles.headerLink}
          >
            <Icon
              icon="arrowForward"
              type="filled"
              color="blue400"
              size="medium"
            />
          </LinkResolver>
        )}
      </Box>

      {loading && (
        <Box marginTop={4} paddingX={[2, 2, 0]}>
          <SkeletonLoader
            space={2}
            repeat={4}
            display="block"
            width="full"
            height={56}
          />
        </Box>
      )}

      {!loading && !hasDelegationAccess && (
        <>
          <StateMessage
            title={formatMessage(m.accessNeeded)}
            text={formatMessage(m.accessDeniedText)}
            imgSrc="./assets/images/jobsGrid.svg"
          />
          <Box display="flex" justifyContent="center" paddingTop={2}>
            <RequestDelegationButton scopes={notificationScopes} />
          </Box>
        </>
      )}

      {!loading && hasDelegationAccess && error && (
        <StateMessage
          title={formatMessage(mInformationNotifications.fetchErrorTitle)}
          imgSrc="./assets/images/nodata.svg"
        />
      )}

      {!loading &&
        hasDelegationAccess &&
        !error &&
        notifications.length === 0 && (
          <Problem type="no_data" size="small" noBorder />
        )}

      {!loading && hasDelegationAccess && !error && (
        <Stack space={1}>
          {notifications.map((item) => (
            <NotificationLine
              key={item.metadata.created ?? i}
              id={item.id}
              onClickCallback={handleNotificationClick}
              data={item}
              compact
            />
          ))}
        </Stack>

        // {!loading &&
        //   hasDelegationAccess &&
        //   !error &&
        //   notifications.map((item) => (
        // {
        //   const href =
        //     resolveLink(item.message.link) || InformationPaths.Notifications

        //   const unread = !item.metadata.read
        //   const content = (
        //     <Box
        //       display="flex"
        //       alignItems="center"
        //       columnGap={2}
        //       paddingY={2}
        //       paddingLeft={[1, 1, 2]}
        //       paddingRight={2}
        //       borderTopWidth="standard"
        //       borderColor="blue200"
        //       className={unread ? styles.unreadRow : undefined}
        //     >
        //       <AvatarImage
        //         img={item.sender?.logoUrl ?? COAT_OF_ARMS}
        //         background={unread ? 'white' : 'blue100'}
        //         imageClass={styles.notificationSenderLogoImage}
        //         as="div"
        //       />
        //       <Box flexGrow={1} overflow="hidden">
        //         <Text>Ble</Text>
        //         <Box
        //           display="flex"
        //           justifyContent="spaceBetween"
        //           alignItems="center"
        //           columnGap={2}
        //         >
        //           <Box overflow="hidden">
        //             <Text variant="medium" truncate>
        //               {item.message.title}
        //             </Text>
        //           </Box>
        //           {item.metadata.created && (
        //             <Box flexShrink={0}>
        //               <Text variant="medium" color="dark400">
        //                 {new Date(item.metadata.created).toLocaleDateString(
        //                   lang,
        //                   { day: '2-digit', month: '2-digit', year: 'numeric' },
        //                 )}
        //               </Text>
        //             </Box>
        //           )}
        //         </Box>
        //         {item.message.displayBody && (
        //           <Text
        //             color="blue400"
        //             fontWeight={unread ? 'medium' : 'regular'}
        //             truncate
        //           >
        //             {item.message.displayBody}
        //           </Text>
        //         )}
        //       </Box>
        //     </Box>
        //   )

        //   return (
        //     <LinkResolver
        //       key={item.notificationId}
        //       href={href}
        //       className={styles.notificationLink}
        //       callback={() => handleNotificationClick(item.id)}
        //     >
        //       {content}
        //     </LinkResolver>
        //   )
        // }
        //   <NotificationLineThin
        //     key={item.metadata.created ?? i}
        //     id={item.id}
        //     onClickCallback={handleNotificationClick}
        //     data={item}
        //   />
        // )
      )}
    </Box>
  )
}

export default NotificationsBox
