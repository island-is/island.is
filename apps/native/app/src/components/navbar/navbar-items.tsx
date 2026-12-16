import { OfflineIcon } from '../offline/offline-icon'
import { router } from 'expo-router'
import { NativeStackHeaderItem } from '@react-navigation/native-stack'
import { NetworkStatus } from '@apollo/client'
import { headerTintColor } from '../../utils/header-tint'

export const navbarOfflineItem = (
  networkStatus?: NetworkStatus | NetworkStatus[],
): NativeStackHeaderItem => {
  return {
    type: 'custom',
    element: <OfflineIcon networkStatus={networkStatus} />,
    hidesSharedBackground: true,
  }
}

export const navbarCloseItem = (
  onPress: () => void = () => router.back(),
): NativeStackHeaderItem => {
  return {
    type: 'button',
    label: 'Close',
    icon: { type: 'sfSymbol', name: 'xmark' },
    tintColor: headerTintColor(),
    onPress: () => router.back(),
  }
}

export const navbarAndroidOfflineItem = () => {
  return <OfflineIcon />
}
