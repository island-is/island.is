import { globalStyle, style } from '@vanilla-extract/css'
import { theme, themeUtils } from '@island.is/island-ui/theme'

const TABLE_MIN_WIDTH = 700

export const tableWrapper = style({})

globalStyle(`${tableWrapper} table`, {
  tableLayout: 'fixed',
  width: '100%',
  minWidth: TABLE_MIN_WIDTH,
})

globalStyle(`${tableWrapper} th`, {
  height: theme.spacing[7],
  padding: theme.spacing[2],
})

globalStyle(`${tableWrapper} td`, {
  height: theme.spacing[7],
  padding: `${theme.spacing.p2}px ${theme.spacing[2]}px`,
  overflowWrap: 'break-word',
})

globalStyle(`${tableWrapper} [data-column-index="0"]:not(:first-child)`, {
  paddingLeft: theme.spacing[1],
})

globalStyle(`${tableWrapper} input:not([type="checkbox"])`, {
  fontSize: 12,
  padding: theme.spacing[1],
  ...themeUtils.responsiveStyle({
    md: {
      fontSize: 14,
    },
  }),
})

globalStyle(`${tableWrapper} div:has(> input:not([type="checkbox"]))`, {
  padding: 0,
})

globalStyle(`${tableWrapper} div:has(> div > input:not([type="checkbox"]))`, {
  background: theme.color.white,
})

globalStyle(`${tableWrapper} div:has(> div > input:disabled)`, {
  background: 'transparent',
})

export const truncatedText = style({
  display: 'block',
  minWidth: 0,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
})

export const expandableCell = style({})

globalStyle(`${expandableCell} > *`, {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  width: '100%',
})

globalStyle(`${expandableCell} svg`, {
  flexShrink: 0,
})

export const checkboxColumnStyle = { width: theme.spacing[7] }
export const inputColumnHeaderStyle = { width: 155 }

export const mobileCardHeader = style({})

globalStyle(`${mobileCardHeader} label > div:first-child`, {
  marginRight: 0,
})

export const mobileInputCell = style({})

globalStyle(`${tableWrapper} ${mobileInputCell} div:has(> div > input)`, {
  height: 32,
  borderRadius: 4,
})

globalStyle(`${tableWrapper} ${mobileInputCell} div:has(> input)`, {
  height: '100%',
})

globalStyle(`${tableWrapper} ${mobileInputCell} input:not([type="checkbox"])`, {
  height: '100%',
  padding: 6,
})

export const footerRowTestId = 'interactive-table-footer-row'

globalStyle(`${tableWrapper} tr[data-testid="${footerRowTestId}"] td`, {
  borderBottomWidth: 0,
})

export const line = style({
  borderLeft: `2px solid ${theme.color.blue400}`,
  width: 0,
  height: 'calc(100% + 1px)',
  left: 0,
  top: 0,
  zIndex: theme.zIndex.above,
  position: 'absolute',
})

export const expandedTable = style({})

globalStyle(`${expandedTable} > div`, {
  scrollbarWidth: 'none',
  msOverflowStyle: 'none',
})

globalStyle(`${expandedTable} > div::-webkit-scrollbar`, {
  display: 'none',
})

globalStyle(`${tableWrapper} ${expandedTable} table`, {
  tableLayout: 'fixed',
  width: '100%',
})

const expandedCell = {
  height: 'auto',
  padding: `${theme.spacing.p2}px ${theme.spacing[2]}px`,
  fontSize: 14,
  lineHeight: '18px',
} as const

globalStyle(`${tableWrapper} ${expandedTable} th`, {
  ...expandedCell,
  fontWeight: theme.typography.semiBold,
})

globalStyle(`${tableWrapper} ${expandedTable} td`, {
  ...expandedCell,
  fontWeight: theme.typography.regular,
})

globalStyle(`${tableWrapper} ${expandedTable} tbody tr:last-child td`, {
  borderBottomWidth: 0,
})

export const invoiceLinkButton = style({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '100%',
  border: 'none',
  background: 'transparent',
  padding: 0,
  cursor: 'pointer',
})

export const pairs = style({
  display: 'grid',
  gridTemplateColumns: '150px minmax(0, 1fr)',
  columnGap: theme.spacing[2],
  rowGap: theme.spacing[1],
  alignItems: 'center',
})

globalStyle(`${pairs} dd`, {
  margin: 0,
  overflowWrap: 'anywhere',
})

globalStyle(`${pairs} ${invoiceLinkButton}`, {
  justifyContent: 'flex-start',
  width: 'auto',
})

export const bleed = style({
  marginLeft: 'calc(50% - 50vw)',
  marginRight: 'calc(50% - 50vw)',
})
