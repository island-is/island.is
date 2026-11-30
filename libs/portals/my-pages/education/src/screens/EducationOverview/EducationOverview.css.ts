import { style } from '@vanilla-extract/css'
import { themeUtils } from '@island.is/island-ui/theme'

export const contactField = style({
  width: '100%',
  maxWidth: 432,
})

export const contactEdit = style({
  display: 'flex',
  alignSelf: 'flex-start',
  ...themeUtils.responsiveStyle({
    lg: {
      alignSelf: 'flex-end',
      marginBottom: 12,
    },
  }),
})
