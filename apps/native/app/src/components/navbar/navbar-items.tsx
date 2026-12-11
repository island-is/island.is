import { OfflineIcon } from '../offline/offline-icon'
import { router } from 'expo-router'
import { NativeStackHeaderItem } from '@react-navigation/native-stack'
import { NetworkStatus } from '@apollo/client'
import { headerTintColor } from '../../utils/header-tint'

export function navbarOfflineItem(
  networkStatus?: NetworkStatus | NetworkStatus[],
): NativeStackHeaderItem {
  return {
    type: 'custom',
    element: <OfflineIcon networkStatus={networkStatus} />,
    hidesSharedBackground: true,
  }
}

export function navbarCloseItem(): NativeStackHeaderItem {
  return {
    type: 'button',
    label: 'Close',
    icon: { type: 'sfSymbol', name: 'xmark' },
    tintColor: headerTintColor(),
    onPress: () => router.back(),
  }
}

export function navbarAndroidOfflineItem() {
  return <OfflineIcon />
}
