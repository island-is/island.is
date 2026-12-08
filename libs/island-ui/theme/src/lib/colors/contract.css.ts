import {
  assignVars,
  createGlobalTheme,
  createGlobalThemeContract,
  globalStyle,
} from '@vanilla-extract/css'
import { darkPalette, lightPalette } from './palette'

export const colorVars = createGlobalThemeContract(
  lightPalette,
  (_value, path) => `island-color-${path.join('-')}`,
)

createGlobalTheme(':root', colorVars, lightPalette)

globalStyle('[data-island-theme="dark"]', {
  vars: assignVars(colorVars, darkPalette),
})

globalStyle('[data-island-theme="system"]', {
  '@media': {
    '(prefers-color-scheme: dark)': {
      vars: assignVars(colorVars, darkPalette),
    },
  },
})

globalStyle('html, body', {
  backgroundColor: colorVars.backgroundInvert,
  color: colorVars.foregroundPrimary,
})
