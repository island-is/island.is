import { theme } from '@island.is/island-ui/theme'
import { style } from '@vanilla-extract/css'

export const link = style({
  display: 'block',
  height: '100%',
  borderRadius: theme.border.radius.large,
  ':focus-visible': {
    outline: `3px solid ${theme.color.mint400}`,
    outlineOffset: 0,
  },
})

export const card = style({
  height: '100%',
  selectors: {
    [`${link}:hover &`]: {
      borderColor: theme.color.blue400,
    },
  },
})

export const logo = style({
  width: 48,
  height: 48,
  flexShrink: 0,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  overflow: 'hidden',
  borderRadius: '50%',
  border: `1px solid ${theme.color.blue200}`,
  backgroundColor: theme.color.blue100,
})

export const logoWithImage = style({
  backgroundColor: theme.color.white,
})

export const logoImage = style({
  width: '70%',
  height: '70%',
  objectFit: 'contain',
})
