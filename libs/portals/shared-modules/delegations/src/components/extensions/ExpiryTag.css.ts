import { globalStyle, style } from '@vanilla-extract/css'

import { theme } from '@island.is/island-ui/theme'

/** island-ui has no Tag variant on yellow300, which the design uses for expiry tags. */
export const expiringTag = style({})

globalStyle(`${expiringTag} > span`, {
  backgroundColor: theme.color.yellow300,
})

export const indicator = style({
  display: 'inline-flex',
  padding: 0,
  border: 0,
  background: 'none',
  cursor: 'default',
})

globalStyle(`${indicator} svg`, {
  width: 20,
  height: 20,
})
