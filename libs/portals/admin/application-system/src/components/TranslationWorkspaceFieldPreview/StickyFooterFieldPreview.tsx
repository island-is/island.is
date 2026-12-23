import { CSSProperties, Fragment } from 'react'
import { Box, Text } from '@island.is/island-ui/core'
import { theme } from '@island.is/island-ui/theme'
import type { MessageDescriptor } from '../../types/translationWorkspace'
import { fieldPreviewLayoutProps } from '../../utils/translationWorkspaceStaticText'
import type { FieldPreviewBaseProps } from './types'

export const StickyFooterFieldPreview = ({
  screen,
  resolvePreviewString,
}: FieldPreviewBaseProps) => {
  const layout = fieldPreviewLayoutProps(screen)
  const labels: Array<MessageDescriptor | null> =
    screen.stickyFooterLabels ?? []
  const values: Array<MessageDescriptor | null> =
    screen.stickyFooterValues ?? []
  const valueTexts: Array<string | null> = screen.stickyFooterValueTexts ?? []
  const labelOffset = screen.stickyFooterLabelOffset
  const labelMinWidth = screen.stickyFooterLabelMinWidth

  const resolve = (descriptor: MessageDescriptor | null) =>
    descriptor
      ? resolvePreviewString(descriptor.id, descriptor.defaultMessage)
      : null

  const gridStyle: CSSProperties = {
    display: 'grid',
    gridTemplateColumns: `minmax(min(${labelMinWidth ?? 0}px, 50%), auto) auto`,
    justifyContent: 'start',
    alignItems: 'start',
    paddingTop: theme.spacing[1],
    paddingBottom: theme.spacing[1],
    paddingLeft: labelOffset ?? theme.spacing[2],
    paddingRight: theme.spacing[2],
    backgroundColor: theme.color.overlayDefault,
    boxShadow: '0px 8px 16px 0px #00003C29',
  }
  const cellStyle: CSSProperties = {
    paddingTop: theme.spacing[1],
    paddingBottom: theme.spacing[1],
    paddingLeft: theme.spacing[2],
    paddingRight: theme.spacing[2],
  }

  return (
    <Box {...layout}>
      <Box marginTop={4} borderRadius="large" style={gridStyle}>
        {labels.map((label, index) => {
          const fontWeight = index === 0 ? 'semiBold' : 'regular'
          return (
            <Fragment key={`sf-${index}`}>
              <Box style={{ ...cellStyle, minWidth: 0 }}>
                <Text truncate variant="medium" fontWeight={fontWeight}>
                  {resolve(label)}
                </Text>
              </Box>
              <Box style={{ ...cellStyle, whiteSpace: 'nowrap' }}>
                <Text variant="medium" fontWeight={fontWeight}>
                  {resolve(values[index] ?? null) ?? valueTexts[index] ?? ''}
                </Text>
              </Box>
            </Fragment>
          )
        })}
      </Box>
    </Box>
  )
}
