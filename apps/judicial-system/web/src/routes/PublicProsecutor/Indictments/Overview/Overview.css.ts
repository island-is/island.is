import { style } from '@vanilla-extract/css'

// A banner can render nothing (e.g. a verdict that has not gone to service),
// and a group left without content would still take a slot in the page's
// stack and leave a gap above the first card.
export const banners = style({
  selectors: {
    '&:empty': {
      display: 'none',
    },
  },
})
