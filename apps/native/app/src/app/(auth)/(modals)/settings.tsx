import { useApolloClient } from '@apollo/client'
import * as Application from 'expo-application'
import { useFocusEffect, useRouter } from 'expo-router'
import React, { useCallback, useState } from 'react'
import { useIntl } from 'react-intl'
import {
  Image,
  Platform,
  Alert as RNAlert,
  ScrollView,
  Switch,
  TouchableOpacity,
  View,
} from 'react-native'
import { useTheme } from 'styled-components/native'

import { useFeatureFlag } from '@/components/providers/feature-flag-provider'
import { PressableHighlight } from '@/components/pressable-highlight/pressable-highlight'
import {
  UpdateProfileDocument,
  UpdateProfileMutation,
  UpdateProfileMutationVariables,
  useDeletePasskeyMutation,
  useGetProfileQuery,
} from '@/graphql/types/schema'
import { useEnableBiometrics } from '@/hooks/use-enable-biometrics'
import { getIasClient } from '@/lib/ias'
import { authStore } from '@/stores/auth-store'
import {
  Locale,
  preferencesStore,
  usePreferencesStore,
} from '@/stores/preferences-store'
import { useUiStore } from '@/stores/ui-store'
import {
  Alert,
  Icon,
  TableViewAccessory,
  TableViewCell,
  TableViewGroup,
} from '@/ui'
import { useBiometricType } from '../../../hooks/use-biometric-type'
import { testIDs } from '@/utils/test-ids'

import chevronForward from '@/ui/assets/icons/chevron-forward.png'
import chevronUpDown from '@/ui/assets/icons/chevron-up-down.png'
import editIcon from '@/assets/icons/edit.png'
import { StackScreen } from '../../../components/stack-screen'
import { ToastHost } from '@/components/toast'
import { ContextMenu } from 'react-native-platform-components'
import { openBrowserAsync } from 'expo-web-browser'

type MenuCellProps = {
  title: string
  subtitle?: string
  value: string
  options: { id: string; title: string }[]
  selected: string
  onSelect: (id: string) => void
}

// A row that opens a native pull-down menu anchored to it (UIMenu on iOS,
// PopupMenu on Android). The selected option gets a checkmark.
const MenuCell = ({
  title,
  subtitle,
  value,
  options,
  selected,
  onSelect,
}: MenuCellProps) => {
  const theme = useTheme()

  return (
    <ContextMenu
      trigger="tap"
      actions={options.map((option) => ({
        id: option.id,
        title: option.title,
        state: option.id === selected ? 'on' : 'off',
      }))}
      onPressAction={onSelect}
    >
      <TableViewCell
        title={title}
        subtitle={subtitle}
        accessory={
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <TableViewAccessory>{value}</TableViewAccessory>
            <Icon
              source={chevronUpDown}
              width={24}
              height={24}
              tintColor={theme.tokens.foreground.primaryMinimal}
            />
          </View>
        }
      />
    </ContextMenu>
  )
}

export default function SettingsScreen() {
  const router = useRouter()
  const client = useApolloClient()
  const intl = useIntl()
  const theme = useTheme()

  const {
    dismiss,
    dismissed,
    locale,
    setLocale,
    hasCreatedPasskey,
    appearanceMode,
    setAppearanceMode,
  } = usePreferencesStore()

  const isInfoDismissed = dismissed.includes('userSettingsInformational')
  const {
    authenticationTypes,
    isEnrolledBiometrics,
    hasBiometricHardware,
    hasStrongBiometricHardware,
  } = useUiStore()
  const biometricType = useBiometricType(authenticationTypes)
  // Turned off for this app in the phone's settings: turning it on here says
  // where to turn it back on.
  const isBiometricsTurnedOff =
    Platform.OS === 'ios' &&
    authenticationTypes.length > 0 &&
    !hasBiometricHardware
  // Biometrics that can unlock the app: on Android not weak ones only.
  const supportsBiometrics = hasStrongBiometricHardware || isBiometricsTurnedOff
  const isPasskeyEnabled = useFeatureFlag('isPasskeyEnabled', false)
  const isNotificationCategoriesEnabled = useFeatureFlag(
    'isAppNotificationBlockedCategoriesEnabled',
    false,
  )

  // Biometrics are a key registered with IAS.
  const { isEnabling, enableBiometrics } = useEnableBiometrics()
  const [hasBiometricKey, setHasBiometricKey] = useState(() =>
    getIasClient().isBiometricsEnabled(),
  )
  // The key can go while Settings is under the lock, e.g. one that stopped
  // working.
  useFocusEffect(
    useCallback(() => {
      setHasBiometricKey(getIasClient().isBiometricsEnabled())
    }, []),
  )
  const onBiometricsChange = async (value: boolean) => {
    if (value) {
      await enableBiometrics()
    } else {
      await getIasClient()
        .disableBiometrics()
        .catch((error) => console.warn('Turning off biometrics failed', error))
    }
    setHasBiometricKey(getIasClient().isBiometricsEnabled())
  }

  const userProfile = useGetProfileQuery()
  const [deletePasskey] = useDeletePasskeyMutation()

  const onLogoutPress = async () => {
    await authStore.getState().logout()
    router.replace('/login')
  }

  const onRemovePasskeyPress = () => {
    RNAlert.alert(
      intl.formatMessage({ id: 'settings.security.removePasskeyPromptTitle' }),
      intl.formatMessage({
        id: 'settings.security.removePasskeyPromptDescription',
      }),
      [
        {
          text: intl.formatMessage({
            id: 'settings.security.removePasskeyCancelButton',
          }),
          style: 'cancel',
        },
        {
          text: intl.formatMessage({
            id: 'settings.security.removePasskeyButton',
          }),
          style: 'destructive',
          onPress: async () => {
            preferencesStore.setState({
              hasCreatedPasskey: false,
              hasOnboardedPasskeys: false,
              lastUsedPasskey: 0,
            })
            await deletePasskey()
          },
        },
      ],
    )
  }

  const updateLocale = (value: string) => {
    client
      .mutate<UpdateProfileMutation, UpdateProfileMutationVariables>({
        mutation: UpdateProfileDocument,
        // UserProfile is normalized by nationalId, so the result merges in.
        variables: { input: { locale: value } },
      })
      .catch(() => {
        // noop
      })
  }

  return (
    <>
      <ScrollView
        style={{ flex: 1 }}
        testID={testIDs.USER_SCREEN_SETTINGS}
        stickyHeaderIndices={[0]}
        nestedScrollEnabled={true}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingBottom: 32 }}
      >
        <StackScreen closeable networkStatus={[userProfile.networkStatus]} />
        <View>
          <Alert
            type="info"
            visible={!isInfoDismissed}
            message={intl.formatMessage({ id: 'settings.infoBoxText' })}
            onClose={() => dismiss('userSettingsInformational')}
            hideIcon
          />
          <View style={{ height: 32 }} />
        </View>

        {/* User settings */}
        <TableViewGroup
          header={intl.formatMessage({
            id: 'settings.usersettings.groupTitle',
          })}
        >
          <TableViewCell
            title={intl.formatMessage({
              id: 'settings.usersettings.telephone',
            })}
            subtitle={
              userProfile.data?.getUserProfile?.mobilePhoneNumber ?? '-'
            }
            accessory={
              <TouchableOpacity
                onPress={() => router.navigate('/edit-phone')}
                style={{
                  paddingLeft: 16,
                  paddingBottom: 10,
                  paddingTop: 10,
                  paddingRight: 16,
                  marginRight: -16,
                }}
              >
                <Image
                  source={editIcon as any}
                  style={{
                    tintColor: theme.tokens.foreground.brand,
                    width: 19,
                    height: 19,
                  }}
                />
              </TouchableOpacity>
            }
          />
          <TableViewCell
            title={intl.formatMessage({ id: 'settings.usersettings.email' })}
            subtitle={userProfile.data?.getUserProfile?.email ?? '-'}
            accessory={
              <TouchableOpacity
                onPress={() => router.navigate('/edit-email')}
                style={{
                  paddingLeft: 16,
                  paddingBottom: 10,
                  paddingTop: 10,
                  paddingRight: 16,
                  marginRight: -16,
                }}
              >
                <Image
                  source={editIcon as any}
                  style={{
                    tintColor: theme.tokens.foreground.brand,
                    width: 19,
                    height: 19,
                  }}
                />
              </TouchableOpacity>
            }
          />
          <TableViewCell
            title={intl.formatMessage({
              id: 'settings.usersettings.bankinfo',
            })}
            subtitle={userProfile.data?.getUserProfile?.bankInfo ?? '-'}
            accessory={
              <TouchableOpacity
                onPress={() => router.navigate('/edit-bank-info')}
                style={{
                  paddingLeft: 16,
                  paddingBottom: 10,
                  paddingTop: 10,
                  paddingRight: 16,
                  marginRight: -16,
                }}
              >
                <Image
                  source={editIcon as any}
                  style={{
                    tintColor: theme.tokens.foreground.brand,
                    width: 19,
                    height: 19,
                  }}
                />
              </TouchableOpacity>
            }
          />
        </TableViewGroup>

        {/* Communication */}
        <TableViewGroup
          header={intl.formatMessage({
            id: 'settings.communication.groupTitle',
          })}
        >
          <PressableHighlight
            onPress={() => router.navigate('/notifications-channels-settings')}
          >
            <TableViewCell
              title={intl.formatMessage({
                id: 'settings.communication.channelLinkLabel',
              })}
              subtitle={intl.formatMessage({
                id: 'settings.communication.channelLinkDescription',
              })}
              accessory={
                <Image
                  source={chevronForward}
                  style={{ width: 24, height: 24 }}
                />
              }
            />
          </PressableHighlight>
          {isNotificationCategoriesEnabled && (
            <PressableHighlight
              onPress={() =>
                router.navigate('/notifications-categories-settings')
              }
            >
              <TableViewCell
                title={intl.formatMessage({
                  id: 'settings.communication.categoriesLinkLabel',
                })}
                subtitle={intl.formatMessage({
                  id: 'settings.communication.categoriesLinkDescription',
                })}
                accessory={
                  <Image
                    source={chevronForward}
                    style={{ width: 24, height: 24 }}
                  />
                }
              />
            </PressableHighlight>
          )}
        </TableViewGroup>

        {/* Security */}
        <TableViewGroup
          header={intl.formatMessage({ id: 'settings.security.groupTitle' })}
        >
          <TableViewCell
            title={intl.formatMessage(
              { id: 'settings.security.enableBiometricsLabel' },
              { biometricType: biometricType.text },
            )}
            subtitle={
              !supportsBiometrics
                ? intl.formatMessage({
                    id: 'onboarding.biometrics.noAuthenticationTypes',
                  })
                : isEnrolledBiometrics || isBiometricsTurnedOff
                ? intl.formatMessage(
                    { id: 'settings.security.enableBiometricsDescription' },
                    { biometricType: biometricType.text },
                  )
                : intl.formatMessage(
                    {
                      id:
                        Platform.OS === 'android'
                          ? 'onboarding.biometrics.strongNotEnrolled'
                          : 'onboarding.biometrics.notEnrolled',
                    },
                    { biometricType: biometricType.text },
                  )
            }
            accessory={
              <View>
                <Switch
                  onValueChange={(value) => void onBiometricsChange(value)}
                  // Without biometrics set up, a tap says where to do it.
                  disabled={!supportsBiometrics || isEnabling}
                  value={hasBiometricKey}
                  thumbColor={Platform.select({
                    android: theme.tokens.app.background.neutral,
                  })}
                  trackColor={{
                    false: theme.tokens.app.border.neutral,
                    true: theme.tokens.interactive.background.primary,
                  }}
                />
              </View>
            }
          />
          {isPasskeyEnabled && (
            <PressableHighlight
              onPress={() => {
                hasCreatedPasskey
                  ? onRemovePasskeyPress()
                  : router.navigate('/passkey')
              }}
            >
              <TableViewCell
                title={intl.formatMessage({
                  id: hasCreatedPasskey
                    ? 'settings.security.removePasskeyLabel'
                    : 'settings.security.createPasskeyLabel',
                })}
                subtitle={intl.formatMessage({
                  id: hasCreatedPasskey
                    ? 'settings.security.removePasskeyDescription'
                    : 'settings.security.createPasskeyDescription',
                })}
                accessory={
                  <Image
                    source={chevronForward}
                    style={{
                      tintColor: theme.isDark
                        ? theme.tokens.foreground.primaryMinimal
                        : undefined,
                      width: 24,
                      height: 24,
                    }}
                  />
                }
              />
            </PressableHighlight>
          )}
          <PressableHighlight
            onPress={() =>
              openBrowserAsync(
                'https://island.is/personuverndarstefna-stafraent-islands',
              )
            }
          >
            <TableViewCell
              title={intl.formatMessage({
                id: 'settings.security.privacyTitle',
              })}
              subtitle={intl.formatMessage({
                id: 'settings.security.privacySubTitle',
              })}
              accessory={
                <Image
                  source={chevronForward}
                  style={{
                    tintColor: theme.isDark
                      ? theme.tokens.foreground.primaryMinimal
                      : undefined,
                    width: 24,
                    height: 24,
                  }}
                />
              }
            />
          </PressableHighlight>
        </TableViewGroup>

        {/* Appearance */}
        <TableViewGroup
          header={intl.formatMessage({
            id: 'settings.accessibilityLayout.groupTitle',
          })}
        >
          <TableViewCell
            title={intl.formatMessage({
              id: 'settings.accessibilityLayout.sytemDarkMode',
            })}
            accessory={
              <View>
                <Switch
                  onValueChange={(value) =>
                    setAppearanceMode(
                      value ? 'automatic' : theme.isDark ? 'dark' : 'light',
                    )
                  }
                  value={appearanceMode === 'automatic'}
                  thumbColor={Platform.select({
                    android: theme.tokens.app.background.neutral,
                  })}
                  trackColor={{
                    false: theme.tokens.app.border.neutral,
                    true: theme.tokens.interactive.background.primary,
                  }}
                />
              </View>
            }
          />
          <TableViewCell
            title={intl.formatMessage({
              id: 'settings.accessibilityLayout.darkMode',
            })}
            disabled={appearanceMode === 'automatic'}
            accessory={
              <View>
                <Switch
                  onValueChange={(value) =>
                    setAppearanceMode(value ? 'dark' : 'light')
                  }
                  disabled={appearanceMode === 'automatic'}
                  value={theme.isDark}
                  thumbColor={Platform.select({
                    android: theme.tokens.app.background.neutral,
                  })}
                  trackColor={{
                    false: theme.tokens.app.border.neutral,
                    true: theme.tokens.interactive.background.primary,
                  }}
                />
              </View>
            }
          />
        </TableViewGroup>

        {/* About */}
        <TableViewGroup
          header={intl.formatMessage({ id: 'settings.about.groupTitle' })}
        >
          <MenuCell
            title={intl.formatMessage({
              id: 'settings.accessibilityLayout.language',
            })}
            value={locale === 'is-IS' ? 'Íslenska' : 'English'}
            options={[
              { id: 'is-IS', title: 'Íslenska' },
              { id: 'en-US', title: 'English' },
            ]}
            selected={locale}
            onSelect={(id) => {
              setLocale(id as Locale)
              updateLocale(id === 'is-IS' ? 'is' : 'en')
            }}
          />

          <TableViewCell
            title={intl.formatMessage({ id: 'settings.about.versionLabel' })}
            subtitle={`${Application.nativeApplicationVersion} build ${Application.nativeBuildVersion}`}
          />
          <PressableHighlight
            onPress={onLogoutPress}
            testID={testIDs.USER_SETTINGS_LOGOUT_BUTTON}
          >
            <TableViewCell
              title={intl.formatMessage({ id: 'settings.about.logoutLabel' })}
              subtitle={intl.formatMessage({
                id: 'settings.about.logoutDescription',
              })}
            />
          </PressableHighlight>
        </TableViewGroup>
      </ScrollView>
      <ToastHost />
    </>
  )
}
