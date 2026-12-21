import React from 'react'
import { useIntl } from 'react-intl'
import { TouchableOpacity } from 'react-native'
import {
  initialWindowMetrics,
  useSafeAreaInsets,
} from 'react-native-safe-area-context'
import styled, { useTheme } from 'styled-components/native'

import logo from '@/assets/logo/logo-64w.png'
import { Alert, Button, LinkText, LoadingDots, token, Typography } from '@/ui'

// The scroll view is the root, with the button at the end of its content. In
// a sheet, react-native-screens sizes a scroll view that's nested in another
// view to the whole screen, and over another sheet that moves it out of view.
const Host = styled.ScrollView`
  flex: 1;
  background-color: ${token((t) => t.background.invert)};
`

const Logo = styled.Image`
  width: 40px;
  height: 40px;
  margin-top: ${({ theme }) => theme.spacing[1]}px;
  margin-bottom: ${({ theme }) => theme.spacing[4]}px;
`

const Content = styled.View`
  flex-grow: 1;
  align-items: center;
  padding-horizontal: ${({ theme }) => theme.spacing[2]}px;
  padding-top: ${({ theme }) => theme.spacing[3]}px;
`

const Title = styled(Typography)`
  margin-top: ${({ theme }) => theme.spacing[1]}px;
  margin-bottom: ${({ theme }) => theme.spacing.smallGutter}px;
`

const CodeBox = styled.View`
  align-self: stretch;
  align-items: center;
  margin-top: ${({ theme }) => theme.spacing[5]}px;
  padding-vertical: ${({ theme }) => theme.spacing[3]}px;
  border-radius: ${({ theme }) => theme.border.radius.large};
  background-color: ${token((t) => t.background.brandMinimal)};
`

const Dots = styled.View`
  margin-vertical: ${({ theme }) => theme.spacing[3]}px;
`

const Instructions = styled(Typography)`
  max-width: 300px;
  margin-bottom: ${({ theme }) => theme.spacing[2]}px;
`

const FailureBox = styled.View`
  align-self: stretch;
  margin-top: ${({ theme }) => theme.spacing[5]}px;
`

const Footer = styled.View`
  gap: ${({ theme }) => theme.spacing[1]}px;
  padding-horizontal: ${({ theme }) => theme.spacing[2]}px;
  padding-top: ${({ theme }) => theme.spacing[2]}px;
`

interface ElectronicIdConfirmationProps {
  /**
   * What the person is confirming: logging in, opening the app, turning on
   * biometrics (which then names `biometricType`), or an action that needs
   * a fresh electronic ID (which then names it in `subtitle`).
   */
  purpose: 'login' | 'unlock' | 'enableBiometrics' | 'stepUp'
  /**
   * A whole screen, so it keeps clear of the status bar. Otherwise it's in a
   * sheet. Login is always a whole screen.
   */
  fullScreen?: boolean
  biometricType?: string
  /** For a step-up: what it's for. */
  subtitle?: string
  /** Where the request went: the Auðkenni app, or the phone's SIM (default). */
  method?: 'app' | 'sim'
  /** The code the person compares against the one on their phone. */
  verificationCode: string
  /** Approved, and being finished: too late to cancel. */
  isFinishing?: boolean
  /**
   * The request ended without what it was for, e.g. it was refused on the
   * phone: shown in place of the code, with a way to try again.
   */
  failure?: { title: string; message: string }
  /** With `failure`: starts over with a new request. */
  onRetryPress?(): void
  isRetrying?: boolean
  onCancelPress(): void
  /** Shows the link to confirm in the Auðkenni app instead. */
  onAuthenticatorAppPress?(): void
}

/**
 * Shown while the person approves an electronic ID request on their phone.
 * The caller does the waiting; this only shows the code, a way out and, once
 * the request has failed, a way to try again.
 */
export function ElectronicIdConfirmation({
  purpose,
  fullScreen = false,
  biometricType,
  subtitle,
  method = 'sim',
  verificationCode,
  isFinishing,
  failure,
  onRetryPress,
  isRetrying,
  onCancelPress,
  onAuthenticatorAppPress,
}: ElectronicIdConfirmationProps) {
  const intl = useIntl()
  const theme = useTheme()
  // In a full-screen modal SafeAreaView gets no insets on iOS, so pad with
  // the window's. A sheet starts below the top, so it only needs the bottom.
  const insets = useSafeAreaInsets()
  // Opened from a tab, iOS counts the tab bar in, but the sheet covers it:
  // only the home indicator needs clearing. Android has no window metrics,
  // and its tabs don't add to the insets.
  const bottomInset = initialWindowMetrics?.insets.bottom ?? insets.bottom
  const isFullScreen = fullScreen || purpose === 'login'

  return (
    <Host
      contentContainerStyle={{
        flexGrow: 1,
        paddingTop: isFullScreen ? insets.top : 0,
        // The buttons sit right above the home indicator. A device without
        // one reports 0, so a minimum stands in.
        paddingBottom: Math.max(bottomInset, theme.spacing[2]),
      }}
    >
      <Content>
        <Logo source={logo} resizeMode="contain" />
        <Title variant="heading2" textAlign="center">
          {failure?.title ?? intl.formatMessage({ id: 'electronicId.title' })}
        </Title>
        <Typography textAlign="center">
          {purpose === 'stepUp'
            ? subtitle
            : purpose === 'enableBiometrics'
            ? intl.formatMessage(
                { id: 'electronicId.subtitle.enableBiometrics' },
                { biometricType },
              )
            : intl.formatMessage({
                id:
                  purpose === 'login'
                    ? 'electronicId.subtitle.login'
                    : 'electronicId.subtitle.unlock',
              })}
        </Typography>
        {failure ? (
          <FailureBox accessibilityLiveRegion="polite">
            <Alert type="error" hasBorder message={failure.message} />
          </FailureBox>
        ) : (
          <>
            {/* A step-up can come without a code. Login shows the box
                while its code is on the way. */}
            {(verificationCode !== '' || purpose !== 'stepUp') && (
              <CodeBox
                accessible
                accessibilityLiveRegion="polite"
                // Read digit by digit, not as "four thousand seven hundred…".
                accessibilityLabel={`${intl.formatMessage({
                  id: 'electronicId.codeLabel',
                })}: ${verificationCode.split('').join(' ')}`}
              >
                <Typography variant="body2">
                  {intl.formatMessage({ id: 'electronicId.codeLabel' })}
                </Typography>
                <Typography variant="heading2">{verificationCode}</Typography>
              </CodeBox>
            )}
            <Dots>
              <LoadingDots />
            </Dots>
            <Instructions variant="body3" textAlign="center">
              {intl.formatMessage({
                id:
                  method === 'app'
                    ? 'electronicId.instructions.app'
                    : 'electronicId.instructions',
              })}
            </Instructions>
            {onAuthenticatorAppPress && (
              <TouchableOpacity
                onPress={onAuthenticatorAppPress}
                accessibilityRole="link"
              >
                <LinkText variant="small">
                  {intl.formatMessage({
                    id: 'electronicId.useAuthenticatorApp',
                  })}
                </LinkText>
              </TouchableOpacity>
            )}
          </>
        )}
      </Content>
      <Footer>
        {failure && onRetryPress && (
          <Button
            title={intl.formatMessage({ id: 'electronicId.retry' })}
            onPress={onRetryPress}
            loading={isRetrying}
            disabled={isRetrying}
          />
        )}
        <Button
          isOutlined
          title={intl.formatMessage({
            id: failure ? 'electronicId.back' : 'electronicId.cancel',
          })}
          onPress={onCancelPress}
          disabled={isFinishing}
        />
      </Footer>
    </Host>
  )
}
