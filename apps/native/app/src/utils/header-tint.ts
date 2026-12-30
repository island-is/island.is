import { Appearance, ColorValue, DynamicColorIOS, Platform } from 'react-native'

import { preferencesStore } from '../stores/preferences-store'
import { theme } from '../ui'
import { resolveSystemScheme } from './get-theme-with-preferences'

function currentTokens() {
  const { appearanceMode } = preferencesStore.getState()
  const scheme =
    appearanceMode === 'automatic'
      ? resolveSystemScheme(Appearance.getColorScheme())
      : appearanceMode

  return theme.tokenModes[scheme]
}

export function headerTintColor(): ColorValue {
  if (Platform.OS === 'ios') {
    return DynamicColorIOS({
      light: theme.tokenModes.light.interactive.foreground.primary,
      dark: theme.tokenModes.dark.interactive.foreground.primary,
    })
  }

  return currentTokens().interactive.foreground.primary
}

export function sheetHeaderBackgroundColor(): string {
  if (Platform.OS === 'ios') {
    return DynamicColorIOS({
      light: theme.tokenModes.light.background.invert,
      dark: theme.tokenModes.dark.background.invert,
    }) as unknown as string
  }

  return currentTokens().background.invert
}

export function neutralHeaderBackgroundColor(): string {
  if (Platform.OS === 'ios') {
    return DynamicColorIOS({
      light: theme.tokenModes.light.app.background.neutral,
      dark: theme.tokenModes.dark.app.background.neutral,
    }) as unknown as string
  }

  return currentTokens().app.background.neutral
}
