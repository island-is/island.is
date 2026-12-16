import { NetworkStatus } from '@apollo/client'
import {
  NativeStackHeaderItem,
  NativeStackHeaderItemProps,
  NativeStackNavigationOptions,
} from '@react-navigation/native-stack'
import { Stack } from 'expo-router'
import { cloneElement, useCallback, useMemo } from 'react'
import {
  Image,
  Platform,
  Text,
  TextStyle,
  TouchableNativeFeedback,
} from 'react-native'
import { navbarCloseItem, navbarOfflineItem } from './navbar/navbar-items'

export type StackScreenOptions = Omit<
  NativeStackNavigationOptions,
  'unstable_headerLeftItems' | 'unstable_headerRightItems'
> & {
  headerRightItems?:
    | NativeStackHeaderItem[]
    | ((props: NativeStackHeaderItemProps) => NativeStackHeaderItem[])
  headerLeftItems?:
    | NativeStackHeaderItem[]
    | ((props: NativeStackHeaderItemProps) => NativeStackHeaderItem[])
}

export type StackScreenProps = {
  closeable?: boolean
  /** Replaces the close item's default `router.back()`. */
  onClose?: () => void
  networkStatus?: NetworkStatus | NetworkStatus[]
  options?: StackScreenOptions
  name?: string
}

const mapAndroidHeaderItem = (
  item: NativeStackHeaderItem | undefined,
  index: number,
) => {
  if (!item) {
    return null
  }

  if (item.type === 'custom') {
    return cloneElement(item.element, { key: index })
  }

  if (item.type === 'button') {
    return (
      <TouchableNativeFeedback
        key={item.identifier ?? index}
        onPress={item.onPress}
      >
        {item.icon ? (
          <Image
            source={item.icon?.type === 'image' ? item.icon.source : undefined}
            style={{
              width: 24,
              height: 24,
              marginHorizontal: 8,
              tintColor: item.tintColor,
            }}
          />
        ) : (
          <Text
            style={{
              fontFamily: item.labelStyle?.fontFamily,
              fontSize: item.labelStyle?.fontSize,
              fontWeight: item.labelStyle
                ?.fontWeight as TextStyle['fontWeight'],
              color: item.tintColor,
            }}
          >
            {item.label}
          </Text>
        )}
      </TouchableNativeFeedback>
    )
  }
}

const callbackOrValue = <T,>(
  callbackOrValue?: T | ((props: NativeStackHeaderItemProps) => T) | undefined,
  props?: NativeStackHeaderItemProps,
): T | undefined => {
  if (typeof callbackOrValue === 'function') {
    return (callbackOrValue as (props?: NativeStackHeaderItemProps) => T)(props)
  }
  return callbackOrValue
}

export const StackScreen = ({
  networkStatus,
  options,
  closeable,
  onClose,
}: StackScreenProps) => {
  const headerLeftItems = useCallback(
    (props?: NativeStackHeaderItemProps) => {
      const currentLeftItems =
        callbackOrValue(options?.headerLeftItems, props) || []
      // On iOS sheets the offline item goes on the left: any custom view among
      // the right items pushes the title off-centre, however narrow it is.
      return [
        ...currentLeftItems,
        closeable && Platform.OS === 'ios'
          ? navbarOfflineItem(networkStatus)
          : undefined,
      ].filter(Boolean) as NativeStackHeaderItem[]
    },
    [options?.headerLeftItems, networkStatus, closeable],
  )

  const headerRightItems = useCallback(
    (props?: NativeStackHeaderItemProps) => {
      const currentRightItems =
        callbackOrValue(options?.headerRightItems, props) || []

      const result = [
        closeable && Platform.OS === 'ios'
          ? undefined
          : navbarOfflineItem(networkStatus),
        ...currentRightItems,
        closeable && Platform.OS === 'ios'
          ? navbarCloseItem(onClose)
          : undefined,
      ].filter(Boolean) as NativeStackHeaderItem[]

      return result
    },
    [options?.headerRightItems, networkStatus, closeable, onClose],
  )

  // Android doesn't support dynamic header items, so we need to compute them here.
  const { headerLeft, headerRight } = useMemo(() => {
    if (Platform.OS === 'ios') {
      return {
        headerLeft: undefined,
        headerRight: undefined,
      }
    }
    const leftItems = headerLeftItems()
      .map(mapAndroidHeaderItem)
      .filter(Boolean)
    const rightItems = headerRightItems()
      .map(mapAndroidHeaderItem)
      .filter(Boolean)
    return {
      headerLeft: leftItems.length > 0 ? () => <>{leftItems}</> : undefined,
      headerRight: rightItems.length > 0 ? () => <>{rightItems}</> : undefined,
    }
  }, [headerLeftItems, headerRightItems])

  return (
    <Stack.Screen
      options={{
        ...((options?.headerLeftItems !== undefined ||
          (closeable && Platform.OS === 'ios')) && {
          unstable_headerLeftItems: headerLeftItems,
        }),
        headerLeft,
        // A screen that supplies its own `headerRight` render opts out of the
        // native `unstable_headerRightItems` API. A wide custom item in that API
        // breaks native title centering on iOS; `headerRight` keeps it centered.
        // The items are explicitly cleared (not just omitted) because these
        // options are applied with `navigation.setOptions`, which merges per
        // key: when a screen toggles from items to `headerRight` (e.g. inbox
        // leaving select mode), an omitted key would leave the stale items in
        // place, and the items API overrides `headerRight`.
        ...(options?.headerRight
          ? { unstable_headerRightItems: undefined }
          : { unstable_headerRightItems: headerRightItems }),
        headerRight,
        ...options,
      }}
    />
  )
}
