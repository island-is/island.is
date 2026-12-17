import { ReactNode } from 'react'
import {
  Box,
  Button,
  Checkbox,
  Text,
  Table as T,
} from '@island.is/island-ui/core'
import type { MessageDescriptor } from '../../types/translationWorkspace'
import { noop } from '../../utils/translationWorkspaceFieldConstants'
import {
  fieldPreviewLayoutProps,
  resolveTranslatableStaticText,
} from '../../utils/translationWorkspaceStaticText'
import type { FieldPreviewBaseProps } from './types'

type Cells = Array<MessageDescriptor | null>
type Widths = Array<number | null>

const CHECKBOX_COLUMN_WIDTH = 56

const Dash = () => (
  <Text color="dark300" variant="small">
    —
  </Text>
)

export const InteractiveTableFieldPreview = ({
  screen,
  resolvePreviewString,
}: FieldPreviewBaseProps) => {
  const layout = fieldPreviewLayoutProps(screen)
  const headers: Cells = screen.interactiveTableHeaders ?? []
  const expandedHeaders: Cells = screen.interactiveTableExpandedHeaders ?? []
  const footer: Cells = screen.interactiveTableFooter ?? []
  const widths: Widths = screen.interactiveTableColumnWidths ?? []
  const expandedWidths: Widths =
    screen.interactiveTableExpandedColumnWidths ?? []
  const selectable = screen.interactiveTableSelectable === true
  const expandableColumn = screen.interactiveTableExpandableColumn ?? -1
  const columnCount = headers.length + (selectable ? 1 : 0)
  const title = resolveTranslatableStaticText(
    screen.title,
    screen.messageDescriptors,
    resolvePreviewString,
  )

  const label = (cell: MessageDescriptor | null): ReactNode =>
    cell ? resolvePreviewString(cell.id, cell.defaultMessage) : <Dash />

  const widthStyle = (width: number | null | undefined) =>
    width ? { width } : undefined

  return (
    <Box {...layout}>
      {title.trim() !== '' && (
        <Text variant="h4" as="p" marginBottom={2}>
          {title}
        </Text>
      )}
      <T.Table>
        <T.Head>
          <T.Row>
            {selectable && (
              <T.HeadData style={{ width: CHECKBOX_COLUMN_WIDTH }}>
                <Checkbox
                  id={`${screen.id}-preview-select-all`}
                  ariaLabel="select all"
                  checked={false}
                  disabled
                  onChange={noop}
                />
              </T.HeadData>
            )}
            {headers.map((cell, index) => (
              <T.HeadData key={`h-${index}`} style={widthStyle(widths[index])}>
                {label(cell)}
              </T.HeadData>
            ))}
          </T.Row>
        </T.Head>
        <T.Body>
          <T.Row>
            {selectable && (
              <T.Data>
                <Checkbox
                  id={`${screen.id}-preview-row`}
                  ariaLabel="select row"
                  checked={false}
                  disabled
                  onChange={noop}
                />
              </T.Data>
            )}
            {headers.map((_, index) => (
              <T.Data key={`b-${index}`}>
                {index === expandableColumn ? (
                  <Button variant="text" size="small" icon="chevronUp" disabled>
                    —
                  </Button>
                ) : (
                  <Dash />
                )}
              </T.Data>
            ))}
          </T.Row>
          {expandedHeaders.length > 0 && (
            <tr>
              <T.Data
                colSpan={columnCount}
                style={{ padding: 0, paddingLeft: 16, height: 'auto' }}
                box={{ background: 'blue100', borderBottomWidth: 'standard' }}
              >
                <T.Table>
                  <T.Head>
                    <T.Row>
                      {expandedHeaders.map((cell, index) => (
                        <T.HeadData
                          key={`eh-${index}`}
                          box={{ borderBottomWidth: undefined }}
                          style={widthStyle(expandedWidths[index])}
                        >
                          {label(cell)}
                        </T.HeadData>
                      ))}
                    </T.Row>
                  </T.Head>
                  <T.Body>
                    <T.Row>
                      {expandedHeaders.map((_, index) => (
                        <T.Data
                          key={`eb-${index}`}
                          box={{ background: 'white' }}
                        >
                          <Dash />
                        </T.Data>
                      ))}
                    </T.Row>
                  </T.Body>
                </T.Table>
              </T.Data>
            </tr>
          )}
          {footer.length > 0 && (
            <T.Row>
              {selectable && <T.Data />}
              {footer.map((cell, index) => (
                <T.Data
                  key={`f-${index}`}
                  text={{
                    variant: 'medium',
                    fontWeight:
                      index === footer.length - 1 ? 'semiBold' : undefined,
                  }}
                >
                  {cell ? label(cell) : null}
                </T.Data>
              ))}
            </T.Row>
          )}
        </T.Body>
      </T.Table>
    </Box>
  )
}
