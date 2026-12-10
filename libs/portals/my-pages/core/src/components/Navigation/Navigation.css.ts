import {
  createVar,
  fallbackVar,
  style,
  styleVariants,
  keyframes,
} from '@vanilla-extract/css'
import { theme } from '@island.is/island-ui/theme'

export const divider = style({
  width: '100%',
  height: 1,
})

export const largerClickableArea = style({
  ':after': {
    position: 'absolute',
    display: 'inline-block',
    cursor: 'pointer',
    left: 0,
    right: 0,
    bottom: 0,
    top: 0,
    content: '""',
    margin: -10,
  },
})

export const root = style({
  transition: 'background-color 150ms',
})

export const ul = style({
  borderLeftWidth: 1,
  borderLeftStyle: 'solid',
  borderLeftColor: theme.color.transparent,
})

export const colorScheme = styleVariants({
  blue: {},
  purple: {},
  darkBlue: {},
})

export const text = style({
  position: 'relative',
})

export const textNarrower = style({
  width: 'calc(100% - 34px)',
})

export const link = style({
  position: 'relative',
  ':hover': {
    textDecoration: 'none',
    cursor: 'pointer',
  },
})

export const level = styleVariants({
  1: {
    padding: 0,
  },
  2: {
    marginTop: theme.spacing[1],
    marginBottom: theme.spacing[1],
    marginLeft: theme.spacing[3],
    marginRight: theme.spacing[3],
  },
})

// Shared by the menu button and the open dialog's header so the dialog opens
// exactly over the button. Side padding matches the GridContainer gutter.
export const menuRow = style({
  position: 'relative',
  padding: `${theme.spacing['p2']}px ${theme.spacing[2]}px`,
  '@media': {
    [`screen and (min-width: ${theme.breakpoints.sm}px)`]: {
      paddingLeft: theme.spacing[3],
      paddingRight: theme.spacing[3],
    },
  },
})

// Same easing as the sticky bar's clip-path in the my-pages Layout
const menuEase = '300ms cubic-bezier(0.25, 0.46, 0.45, 0.94)'

// How far the row content slides out when the button sticks full width.
// Unset (0) everywhere else, including the dialog header.
const menuShift = createVar()
const shift = fallbackVar(menuShift, '0px')

// Transform only, so the slide is paint-only on low-end phones
export const menuRowTitle = style({
  transform: `translateX(calc(-1 * ${shift}))`,
  transition: `transform ${menuEase}`,
})

export const menuRowAction = style({
  top: '50%',
  transform: `translateY(-50%) translateX(${shift})`,
  transition: `transform ${menuEase}`,
})

export const menuBtn = style({
  width: '100%',
  cursor: 'pointer',
  outline: 'none',
  transition: `box-shadow ${menuEase}, color ${menuEase}, background-color ${menuEase}`,
  willChange: 'box-shadow',
  // No scale-on-press: at full width it visibly pulls both edges in
  ':focus-visible': {
    // Inset — an outer ring gets clipped at the screen edges
    boxShadow: `inset 0 0 0 3px ${theme.color.blue400}`,
  },
})

// Matches the gutter the sticky bar drops when it sticks
export const menuBtnStuck = style({
  vars: { [menuShift]: `${theme.spacing[2]}px` },
  '@media': {
    [`screen and (min-width: ${theme.breakpoints.sm}px)`]: {
      vars: { [menuShift]: `${theme.spacing[3]}px` },
    },
  },
})

export const listItem = style({
  position: 'relative',
})

const compactFromMd = `screen and (min-width: ${theme.breakpoints.md}px)`

export const itemLevel = styleVariants({
  1: {
    '@media': {
      [compactFromMd]: {
        paddingTop: 2,
        paddingBottom: 2,
      },
    },
  },
  2: {
    paddingTop: theme.spacing.smallGutter,
    paddingBottom: theme.spacing.smallGutter,
    '@media': {
      [compactFromMd]: {
        paddingTop: 2,
        paddingBottom: 2,
      },
    },
  },
})

const translate = 'translateX(-50%) translateY(-50%)'

export const icon = style({
  position: 'absolute',
  left: '50%',
  top: '50%',
  opacity: 1,
  transform: `${translate} rotateZ(0deg)`,
  transition: 'opacity 150ms ease, transform 300ms ease',
})

export const iconRemoveHidden = style({
  opacity: 0,
  transform: `${translate} rotateZ(-90deg)`,
})

export const iconRemoveVisible = style({
  opacity: 1,
  transform: `${translate} rotateZ(0deg)`,
})

export const iconAddHidden = style({
  opacity: 0,
  transform: `${translate} rotateZ(0deg)`,
})

export const iconAddVisible = style({
  opacity: 1,
  transform: `${translate} rotateZ(-0deg)`,
})

export const rotated = style({
  transition: 'transform 300ms ease',
})

export const accordionIcon = style({
  position: 'absolute',
  display: 'inline-block',
  lineHeight: 0,
  justifyContent: 'center',
  alignItems: 'center',
  borderRadius: '50%',
  top: 10,
  right: 0,
  width: 24,
  height: 24,
  outline: 0,
})

export const dropdownIcon = style({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  height: 40,
  width: 40,
  borderRadius: '50%',
})

export const menuShadow = styleVariants({
  blue: {
    boxShadow: ' 0px 4px 30px rgba(0, 97, 255, 0.25)',
  },
  purple: {
    boxShadow: ' 0px 4px 30px rgba(106, 46, 160, 0.25)',
  },
  darkBlue: {
    boxShadow: ' 0px 4px 30px rgba(0, 0, 60, 0.25)',
  },
})

export const transition = style({
  opacity: 0,
  transition: 'opacity 150ms ease-in-out',
  selectors: {
    '&[data-enter]': {
      opacity: 1,
    },
  },
})

export const mobileNav = style({
  zIndex: 1500,
  opacity: 1,
  backgroundColor: theme.color.blue100,
  // Matches the sticky menu bar's top border so the header row opens in place
  borderTop: `1px solid ${theme.color.blue200}`,
  height: '100%',
})

export const mobileNavContent = style({
  display: 'flex',
  flexDirection: 'column',
  minHeight: '100%',
})

export const menuFooter = style({
  marginTop: 'auto',
})

export const shakeKeyframe = keyframes({
  from: {
    transform: 'translateX(0)',
  },
  '25%': {
    transform: 'translateX(-1px)',
  },
  '45%': {
    transform: 'translateX(1px)',
  },
  '55%': {
    transform: 'translateX(-1px)',
  },
  '75%': {
    transform: 'translateX(1px)',
  },
  to: {
    transform: 'translateX(0)',
  },
})

export const shake = style({
  animation: `${shakeKeyframe} 0.5s`,
})
