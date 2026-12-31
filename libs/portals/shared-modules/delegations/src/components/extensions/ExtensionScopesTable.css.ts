import { globalStyle, style } from '@vanilla-extract/css'

import { theme } from '@island.is/island-ui/theme'

/** Six columns, one of them a date picker, have to fit the modal width. */
export const table = style({})

globalStyle(`${table} th, ${table} td`, {
  paddingLeft: theme.spacing[1] + theme.spacing.smallGutter,
  paddingRight: theme.spacing[1] + theme.spacing.smallGutter,
})
