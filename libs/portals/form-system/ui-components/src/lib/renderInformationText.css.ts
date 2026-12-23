import { theme } from '@island.is/island-ui/theme'
import { style } from '@vanilla-extract/css'

export const link = style({
  color: 'inherit',
  transition: 'color .2s',
  ':hover': {
    color: theme.color.blueberry400,
    textDecoration: 'none',
  },
})

export const icon = style({
  marginInlineStart: '0.25em',
  verticalAlign: '-0.125em',
})
