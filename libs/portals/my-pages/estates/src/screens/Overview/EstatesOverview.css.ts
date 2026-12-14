import { style } from '@vanilla-extract/css'

import { themeUtils } from '@island.is/island-ui/theme'

export const toggleSwitch = style({
  marginBottom: 0,
  ...themeUtils.responsiveStyle({
    sm: { marginBottom: 11 },
  }),
})
