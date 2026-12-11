import { Appearance, ColorSchemeName } from 'react-native'
import { DefaultTheme } from 'styled-components'

import { AppearanceMode, ThemeMode } from '../stores/preferences-store'
import { theme } from '../ui'

export const themes = {
  light: {
    isDark: false,
  },
  dark: {
    isDark: true,
  },
}

type ReportedScheme = ColorSchemeName | null | undefined

const isThemeMode = (scheme: unknown): scheme is ThemeMode =>
  scheme === 'light' || scheme === 'dark'

let lastRealScheme: ThemeMode =
  Appearance.getColorScheme() === 'dark' ? 'dark' : 'light'

export function resolveSystemScheme(scheme: ReportedScheme): ThemeMode {
  if (isThemeMode(scheme)) {
    lastRealScheme = scheme
  }
  return lastRealScheme
}

export function getThemeWithPreferences(
  { appearanceMode }: { appearanceMode: AppearanceMode },
  systemScheme: ReportedScheme = Appearance.getColorScheme(),
): DefaultTheme {
  const themeKey = isThemeMode(appearanceMode)
    ? appearanceMode
    : resolveSystemScheme(systemScheme)

  return {
    colorScheme: themeKey,
    ...theme,
    ...themes[themeKey],
    mode: themeKey,
    tokens: theme.tokenModes[themeKey],
  }
}
