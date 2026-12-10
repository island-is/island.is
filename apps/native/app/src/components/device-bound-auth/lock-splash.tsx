import React from 'react'
import { Image, StyleProp, View, ViewStyle } from 'react-native'

import splashImage from '../../../assets/images/island_is/splashscreen.png'

// The native splash screen's, from app.config.js: it's white in dark mode too.
const SPLASH_BACKGROUND = '#ffffff'
const SPLASH_IMAGE_SIZE = 200

/**
 * Looks like the splash screen. The lock shows it until the check on return
 * decides, and it covers the app until the lock is up.
 */
export function LockSplash({ style }: { style?: StyleProp<ViewStyle> }) {
  return (
    <View
      style={[
        {
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: SPLASH_BACKGROUND,
        },
        style,
      ]}
    >
      <Image
        source={splashImage}
        style={{ width: SPLASH_IMAGE_SIZE, height: SPLASH_IMAGE_SIZE }}
        resizeMode="contain"
      />
    </View>
  )
}
