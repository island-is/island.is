import React, { useEffect, useRef } from 'react'
import { Animated, Easing, TouchableOpacity } from 'react-native'
import { useNetInfo } from '@react-native-community/netinfo'
import styled from 'styled-components/native'
import { Alert, LinkText, token } from '../../ui'
import arrowForward from '../../ui/assets/icons/arrow.png'
import { getIntl } from '@/components/providers/locale-provider'
import { useBiometricType } from '@/hooks/use-biometric-type'
import { useOfflineReconnect } from '@/hooks/use-offline-reconnect'
import { useOfflineActions, useOfflineStore } from '../../stores/offline-store'
import { useUiStore } from '@/stores/ui-store'
import { SafeAreaView } from 'react-native-safe-area-context'

const TranslateYValue = 200

const Host = styled.View`
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  z-index: 9999;
`

const Overlay = styled(SafeAreaView)<{ $isReconnected: boolean }>`
  position: relative;
  left: 0;
  right: 0;
  background-color: ${(props) =>
    token((t) =>
      props.$isReconnected
        ? t.feedback.information.backgroundMinimal
        : t.feedback.warning.background,
    )(props)};
`

export const OfflineBanner = () => {
  const intl = getIntl()
  const { toggleBanner } = useOfflineActions()
  const popAnim = useRef(new Animated.Value(-TranslateYValue)).current
  const bannerVisible = useOfflineStore(({ bannerVisible }) => bannerVisible)
  const isOfflineSession = useOfflineStore(
    ({ isOfflineSession }) => isOfflineSession,
  )
  const netInfo = useNetInfo()
  const { connect, isConnecting } = useOfflineReconnect()
  const { authenticationTypes } = useUiStore()
  const biometricType = useBiometricType(authenticationTypes).text
  // Opened without a connection, and now there is one: the app still shows
  // saved data, until the person connects it. A network that doesn't get
  // through isn't one, as for the icon in the header.
  const isReconnected =
    isOfflineSession && !!netInfo.isConnected && !!netInfo.isInternetReachable
  const offlineTitleId = isOfflineSession
    ? 'offline.sessionTitle'
    : 'offline.title'

  const popIn = () => {
    Animated.timing(popAnim, {
      toValue: 0,
      duration: 350,
      useNativeDriver: true,
      easing: Easing.in(Easing.ease),
    }).start()
  }

  const popOut = () => {
    Animated.timing(popAnim, {
      toValue: -TranslateYValue,
      duration: 250,
      useNativeDriver: true,
      easing: Easing.out(Easing.ease),
    }).start(() => {
      toggleBanner(false)
    })
  }

  useEffect(() => {
    if (bannerVisible) {
      popIn()
    } else {
      popOut()
    }
  }, [bannerVisible])

  // Also after the person closed the banner.
  useEffect(() => {
    if (isReconnected) {
      toggleBanner(true)
    }
  }, [isReconnected])

  return (
    <Host pointerEvents="box-none">
      <Animated.View
        style={{
          transform: [{ translateY: popAnim }],
        }}
      >
        <Overlay edges={['top']} $isReconnected={isReconnected}>
          <Alert
            type={isReconnected ? 'info' : 'warning'}
            title={intl.formatMessage({
              id: isReconnected ? 'offline.reconnectedTitle' : offlineTitleId,
            })}
            message={
              isReconnected
                ? intl.formatMessage(
                    { id: 'offline.reconnectedMessage' },
                    { biometricType },
                  )
                : intl.formatMessage({ id: 'offline.message' })
            }
            action={
              isReconnected ? (
                <TouchableOpacity
                  onPress={connect}
                  disabled={isConnecting}
                  accessibilityRole="button"
                >
                  <LinkText variant="small" icon={arrowForward}>
                    {intl.formatMessage({ id: 'offline.update' })}
                  </LinkText>
                </TouchableOpacity>
              ) : undefined
            }
            hasBottomBorder
            onClose={popOut}
          />
        </Overlay>
      </Animated.View>
    </Host>
  )
}
