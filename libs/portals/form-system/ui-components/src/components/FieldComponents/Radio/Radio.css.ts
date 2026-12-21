import { theme } from '@island.is/island-ui/theme'
import { style, styleVariants } from '@vanilla-extract/css'

export const control = style({
  width: theme.spacing[3],
  flexShrink: 0,
})

export const option = styleVariants({
  double: {
    width: '100%',
    '@media': {
      [`screen and (min-width: ${theme.breakpoints.lg}px)`]: {
        width: '50%',
      },
    },
  },
  single: {
    width: '100%',
  },
})
