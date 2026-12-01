import { style } from '@vanilla-extract/css'
import { theme, themeUtils } from '@island.is/island-ui/theme'

export const floating = style({
  zIndex: theme.zIndex.belowHeader,
})

export const footer = style({
  backgroundColor: theme.color.overlayDefault,
})

export const floatingShadow = style({
  boxShadow: '0px 8px 16px 0px #00003C29',
})

export const grid = style({
  display: 'grid',
  gridTemplateColumns:
    'minmax(min(var(--sticky-footer-label-min-width, 0px), 50%), auto) auto',
  justifyContent: 'start',
  alignItems: 'start',
  paddingTop: theme.spacing[1],
  paddingBottom: theme.spacing[1],
  ...themeUtils.responsiveStyle({
    md: {
      paddingLeft: `var(--sticky-footer-label-indent, ${theme.spacing[2]}px)`,
      paddingRight: theme.spacing[2],
    },
  }),
})

export const cell = style({
  paddingTop: theme.spacing[1],
  paddingBottom: theme.spacing[1],
  paddingLeft: theme.spacing[2],
  paddingRight: theme.spacing[2],
})

export const labelCell = style({
  minWidth: 0,
})

export const valueCell = style({
  whiteSpace: 'nowrap',
})

export const inlineRow = style({
  display: 'grid',
  gridTemplateColumns: 'var(--sticky-footer-value-left, 1fr) auto',
  alignItems: 'center',
  height: theme.spacing[7],
  ...themeUtils.responsiveStyle({
    md: {
      borderTop: `1px solid ${theme.color.blue200}`,
    },
  }),
})

export const inlineLabelCell = style({
  minWidth: 0,
  marginLeft: `var(--sticky-footer-label-left, ${theme.spacing[2]}px)`,
  paddingRight: theme.spacing[2],
})

export const inlineValueCell = style({
  whiteSpace: 'nowrap',
  paddingRight: theme.spacing[2],
})
