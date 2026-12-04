import React, { ReactElement } from 'react'
import {
  Box,
  Button,
  GridContainer,
  Hidden,
  Icon,
  ModalBase,
  Stack,
  Text,
} from '@island.is/island-ui/core'
import { LinkResolver } from '@island.is/portals/my-pages/core'
import {
  GetUserNotificationsOverviewQuery,
  InformationPaths,
  NotificationLine,
} from '@island.is/portals/my-pages/information'
import { sharedMessages } from '@island.is/shared/translations'
import { useLocale } from '@island.is/localization'
import { theme } from '@island.is/island-ui/theme'
import { useWindowSize } from 'react-use'
import { m } from '@island.is/portals/my-pages/core'
import LegacyNotificationLine from './NotificationLine'
import cn from 'classnames'
import * as styles from './Notifications.css'
import * as mStyles from '../Sidemenu/Sidemenu.css'
import { CloseButton } from '../Button/CloseButton/CloseButton'

interface Props {
  closeNotificationMenu: () => void
  sideMenuOpen: boolean
  rightPosition?: number
  data?: GetUserNotificationsOverviewQuery
  isNewNotificationLineEnabled: boolean
}
const NotificationMenu = ({
  closeNotificationMenu,
  sideMenuOpen,
  rightPosition,
  data,
  isNewNotificationLineEnabled,
}: Props): ReactElement | null => {
  const { formatMessage } = useLocale()
  const { width } = useWindowSize()

  const isMobile = width < theme.breakpoints.md
  const isTablet = width < theme.breakpoints.lg && !isMobile

  const onClose = () => {
    closeNotificationMenu()
  }

  const Line = isNewNotificationLineEnabled
    ? NotificationLine
    : LegacyNotificationLine
  const notificationLines = (data?.userNotificationsOverview?.data ?? []).map(
    (item) => (
      <Line
        key={item.notificationId}
        id={item.id}
        onClickCallback={onClose}
        data={item}
      />
    ),
  )

  const content = (
    <Box display="flex" justifyContent="flexEnd">
      <Box
        position="relative"
        background="white"
        padding={isMobile || isTablet ? 0 : 2}
        borderRadius="large"
        display="flex"
        flexDirection="column"
        height={isMobile ? 'full' : undefined}
        className={cn(
          isMobile || isTablet ? mStyles.fullScreen : mStyles.dropdown,
          mStyles.container,
        )}
        style={
          !isMobile && !isTablet
            ? {
                left: rightPosition ?? '75%',
                transform: 'translateX(-100%)',
              }
            : undefined
        }
      >
        <Box display="flex" flexDirection="column" className={mStyles.wrapper}>
          <Box
            display="flex"
            flexDirection="row"
            alignItems="center"
            marginBottom={1}
            marginTop={2}
            marginRight={2}
            marginLeft={2}
          >
            <Box
              borderRadius="full"
              background="blue100"
              display="flex"
              justifyContent="center"
              alignItems="center"
              className={mStyles.overviewIcon}
              marginRight="p2"
            >
              <Icon
                icon="notifications"
                type="outline"
                color="blue400"
                size="small"
              />
            </Box>
            <Text variant="h4">{formatMessage(m.notifications)}</Text>
          </Box>
          <Box className={styles.navWrapper}>
            {isNewNotificationLineEnabled ? (
              <Stack space={1}>{notificationLines}</Stack>
            ) : (
              notificationLines
            )}
            <Box
              paddingTop={3}
              paddingBottom={2}
              textAlign="center"
              width="full"
            >
              <LinkResolver
                className={styles.link}
                href={InformationPaths.Notifications}
              >
                <Button
                  icon="arrowForward"
                  iconType="filled"
                  size="small"
                  type="text"
                  variant="text"
                  unfocusable
                  onClick={onClose}
                >
                  {formatMessage(m.notificationsViewAll)}
                </Button>
              </LinkResolver>
            </Box>
          </Box>
        </Box>
        <Hidden below="md">
          <CloseButton
            onClick={onClose}
            aria-label={formatMessage(sharedMessages.close)}
          />
        </Hidden>
      </Box>
    </Box>
  )

  return isMobile ? (
    <Box display={sideMenuOpen ? 'flex' : 'none'} height="full">
      {content}
    </Box>
  ) : (
    <ModalBase
      baseId="service-portal-notification-menu"
      isVisible={sideMenuOpen}
      hideOnClickOutside={true}
      hideOnEsc={true}
      modalLabel={formatMessage(m.notificationButtonAria)}
      removeOnClose={true}
      preventBodyScroll={false}
      onVisibilityChange={(visibility: boolean) => {
        if (visibility !== sideMenuOpen) {
          onClose()
        }
      }}
    >
      <GridContainer>{content}</GridContainer>
    </ModalBase>
  )
}

export default NotificationMenu
