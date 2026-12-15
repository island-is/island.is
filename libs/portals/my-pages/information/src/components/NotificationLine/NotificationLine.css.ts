import { theme } from '@island.is/island-ui/theme'
import { style } from '@vanilla-extract/css'

export const link = style({
  overflow: 'hidden',
})

export const lineWrapper = style({
  width: '100%',
})

export const markAsReadButton = style({
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  padding: 0,
  border: 0,
  borderRadius: '2px',
  background: 'transparent',
  cursor: 'pointer',
  ':focus-visible': {
    outline: `2px solid ${theme.color.blueberry400}`,
    outlineOffset: 1,
  },
})

export const unread = style({
  backgroundColor: theme.color.blueberry100,
})

export const read = style({
  backgroundColor: theme.color.white,
})

const severityStyle = (
  borderColor: string,
  lineColor: string,
  backgroundColor?: string,
) =>
  style({
    borderColor,
    ...(backgroundColor ? { backgroundColor } : {}),
    selectors: {
      '&::before': {
        content: '',
        position: 'absolute',
        top: 0,
        bottom: 0,
        left: 0,
        width: 4,
        backgroundColor: lineColor,
        borderTopLeftRadius: theme.border.radius.large,
        borderBottomLeftRadius: theme.border.radius.large,
      },
    },
  })

export const lineSeverity = {
  Informative: severityStyle(
    theme.color.borderPrimary,
    theme.color.feedbackInfoForeground,
  ),
  Important: severityStyle(
    theme.color.feedbackWarningBorder,
    theme.color.feedbackWarningForeground,
  ),
  Actionable: severityStyle(
    theme.color.feedbackErrorBorder,
    theme.color.feedbackErrorForeground,
    theme.color.feedbackErrorBackground,
  ),
  ActionableRead: severityStyle(
    theme.color.feedbackErrorBorder,
    theme.color.feedbackErrorForeground,
    theme.color.white,
  ),
}

export const unreadV2 = style({
  backgroundColor: theme.color.blueberry100,
})

export const tagWrapper = style({
  alignSelf: 'flex-start',
})

export const informationValue = style({
  maxWidth: '100%',
  overflowWrap: 'anywhere',
})

export const informationSeparator = style({
  marginLeft: 4,
  marginRight: 4,
})

export const sourceIcon = style({
  position: 'relative',
  top: -2,
  marginRight: 4,
})

export const imgV2 = style({
  height: 'auto',
  width: 'auto',
  display: 'flex',
  maxHeight: 40,
  maxWidth: 40,
})

export const avatarWrapper = style({
  position: 'relative',
  alignSelf: 'flex-start',
  flexShrink: 0,
  width: 48,
  height: 48,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
})

export const avatarRing = style({
  position: 'absolute',
  bottom: -6,
  right: 0,
  width: 24,
  height: 24,
})

export const displayBody = style({
  minWidth: 0,
  overflowWrap: 'anywhere',
})
