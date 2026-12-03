import { createContainer, style } from '@vanilla-extract/css'
import { theme } from '@island.is/island-ui/theme'

const card = createContainer()
// Container queries measure the content box, so subtract padding and border
const cardInset = theme.spacing[3] * 2 + 2
const sideBySide = `${card} (min-width: ${520 - cardInset}px)`
const withImage = `${card} (min-width: ${720 - cardInset}px)`

export const container = style({
  containerName: card,
  containerType: 'inline-size',
})

export const columns = style({
  display: 'flex',
  flexDirection: 'column',
  rowGap: theme.spacing[2],
  flexGrow: 1,
  minWidth: 0,
  '@container': {
    [sideBySide]: {
      display: 'grid',
      gridAutoFlow: 'column',
      gridAutoColumns: 'minmax(0, 1fr)',
      columnGap: theme.spacing[3],
      rowGap: 0,
    },
  },
})

export const column = style({
  display: 'flex',
  flexDirection: 'column',
  rowGap: theme.spacing[1],
  minWidth: 0,
  margin: 0,
  '@container': {
    [sideBySide]: {
      display: 'grid',
      gridTemplateRows: 'subgrid',
      rowGap: 0,
    },
  },
})

export const columnDivided = style({
  borderTop: `1px solid ${theme.color.blue200}`,
  paddingTop: theme.spacing[2],
  '@container': {
    [sideBySide]: {
      borderTop: 'none',
      paddingTop: 0,
      paddingLeft: theme.spacing[3],
    },
  },
})

export const item = style({
  paddingTop: theme.spacing[1],
  paddingBottom: theme.spacing[1],
  '@container': {
    [sideBySide]: {
      display: 'grid',
      gridTemplateRows: 'subgrid',
      gridRow: 'span 2',
    },
  },
})

export const itemDivided = style({
  position: 'relative',
  '@container': {
    [sideBySide]: {
      selectors: {
        '&::before': {
          content: '""',
          position: 'absolute',
          top: theme.spacing[1],
          bottom: theme.spacing[1],
          left: -theme.spacing[3],
          width: 1,
          backgroundColor: theme.color.blue200,
        },
      },
    },
  },
})

export const value = style({
  marginLeft: 0,
})

export const image = style({
  flexShrink: 0,
  display: 'none',
  '@container': {
    [withImage]: {
      display: 'block',
      marginRight: theme.spacing[3],
    },
  },
})
