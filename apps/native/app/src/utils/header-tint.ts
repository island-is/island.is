import { Appearance, ColorValue, DynamicColorIOS, Platform } from 'react-native'

import { preferencesStore } from '../stores/preferences-store'
import { theme } from '../ui'
import { resolveSystemScheme } from './get-theme-with-preferences'

const light = theme.tokenModes.light.interactive.foreground.primary
const dark = theme.tokenModes.dark.interactive.foreground.primary

export function headerTintColor(): ColorValue {
  if (Platform.OS === 'ios') {
    return DynamicColorIOS({ light, dark })
  }

  const { appearanceMode } = preferencesStore.getState()
  const scheme =
    appearanceMode === 'automatic'
      ? resolveSystemScheme(Appearance.getColorScheme())
      : appearanceMode

  return scheme === 'dark' ? dark : light
}
