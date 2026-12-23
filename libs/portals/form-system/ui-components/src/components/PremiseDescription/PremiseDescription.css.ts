import { globalStyle, style } from '@vanilla-extract/css'

export const description = style({})

const link = `${description} a[href]`

globalStyle(`${link}:not(:hover)`, {
  color: 'inherit',
})

// The Island UI "open" outline icon, used as a mask to follow the link color.
const openIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path d="M384 224v184a40 40 0 01-40 40H104a40 40 0 01-40-40V168a40 40 0 0140-40h167.48M336 64h112v112M224 288L440 72" fill="none" stroke="black" stroke-linecap="round" stroke-linejoin="round" stroke-width="32"/></svg>`

globalStyle(`${link}::after`, {
  content: '""',
  display: 'inline-block',
  width: '1em',
  height: '1em',
  marginInlineStart: '0.25em',
  verticalAlign: '-0.125em',
  backgroundColor: 'currentColor',
  mask: `url("data:image/svg+xml,${encodeURIComponent(
    openIcon,
  )}") center / contain no-repeat`,
})
