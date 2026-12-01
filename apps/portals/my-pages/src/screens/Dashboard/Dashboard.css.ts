import { theme, themeUtils } from '@island.is/island-ui/theme'
import { globalStyle, style } from '@vanilla-extract/css'

globalStyle('body.my-pages-hero-bg', {
  backgroundColor: '#F2F7FF',
})

globalStyle('body.my-pages-hero-bg main', {
  vars: {
    '--my-pages-hero-blue-height': '298px',
  },
  backgroundColor: 'white',
  backgroundImage:
    'linear-gradient(to bottom, #F2F7FF 0, #F2F7FF var(--my-pages-hero-blue-height), white var(--my-pages-hero-blue-height), white 100%)',
  backgroundRepeat: 'no-repeat',
  '@media': {
    [`screen and (min-width: ${theme.breakpoints.md}px)`]: {
      vars: { '--my-pages-hero-blue-height': '319px' },
    },
    [`screen and (min-width: ${theme.breakpoints.lg}px)`]: {
      vars: { '--my-pages-hero-blue-height': '344px' },
    },
  },
})

export const whiteSection = style({
  backgroundColor: 'white',
  marginLeft: 'calc(50% - 50vw)',
  marginRight: 'calc(50% - 50vw)',
  paddingLeft: 'calc(50vw - 50%)',
  paddingRight: 'calc(50vw - 50%)',
})

export const lock = style({
  position: 'absolute',
  zIndex: 1,
  top: theme.spacing[2],
  right: theme.spacing[3],
})

export const svgOutline = style({})

export const cardText = style({})

globalStyle(`${cardText} p`, {
  fontSize: 18,
})

globalStyle(`${svgOutline} svg path`, {
  stroke: theme.color.blue400,
})

export const featuredCardImageWrapper = style({
  alignSelf: 'stretch',
  flexShrink: 0,
  width: 132,
  marginTop: -theme.spacing[3],
  marginBottom: -theme.spacing[3],
  marginRight: -theme.spacing[3],
  borderTopRightRadius: 8,
  borderBottomRightRadius: 8,
  overflow: 'hidden',
  ...themeUtils.responsiveStyle({
    xl: {
      marginRight: -theme.spacing[4],
    },
  }),
})

export const featuredCardImage = style({
  width: '100%',
  height: '100%',
  objectFit: 'contain',
})

export const featuredCardWithImage = style({})

globalStyle(`${featuredCardWithImage} > *`, {
  overflow: 'hidden',
})

export const featuredCardNoText = style({})

globalStyle(`${featuredCardNoText} p`, {
  display: 'none',
})
