import { ReactNode } from 'react'
import { Box, Divider, Text } from '@island.is/island-ui/core'
import type { MessageDescriptor } from '../../types/translationWorkspace'
import { fieldPreviewLayoutProps } from '../../utils/translationWorkspaceStaticText'
import type { FieldPreviewBaseProps } from './types'

const PREVIEW_AMOUNT = '0 kr.'

const Dash = () => (
  <Text color="dark300" variant="small">
    —
  </Text>
)

export const PaymentChargeOverviewFieldPreview = ({
  screen,
  resolvePreviewString,
}: FieldPreviewBaseProps) => {
  const layout = fieldPreviewLayoutProps(screen)
  const overview = screen.paymentChargeOverview
  if (!overview) return null

  const label = (descriptor?: MessageDescriptor | null): ReactNode =>
    descriptor
      ? resolvePreviewString(descriptor.id, descriptor.defaultMessage)
      : null

  const simplified = overview.simplifiedList
  const headingVariant = (overview.forPaymentLabelVariant ??
    (simplified ? 'h5' : 'h3')) as 'h3'
  const summaryVariant = simplified ? 'small' : headingVariant

  const row = (
    key: string,
    left: ReactNode,
    right: ReactNode,
    variant?: 'h5',
  ) => (
    <Box key={key} paddingTop={1} display="flex" justifyContent="spaceBetween">
      <Text variant={variant}>{left}</Text>
      <Text variant={variant}>{right}</Text>
    </Box>
  )

  return (
    <Box {...layout}>
      <Text variant={headingVariant} as="h4" marginY={2}>
        {label(overview.forPaymentLabel)}
      </Text>
      {simplified ? (
        row('item', <Dash />, <Dash />)
      ) : (
        <Box>
          <Text variant="h5">
            <Dash />
          </Text>
          {row('unit', label(overview.unitPriceLabel), <Dash />)}
          {row(
            'quantity',
            label(overview.quantityLabel),
            <>
              <Dash />
              {overview.quantityUnitLabel
                ? ` ${label(overview.quantityUnitLabel)}`
                : null}
            </>,
          )}
          {overview.totalPerUnitLabel &&
            row('perUnit', label(overview.totalPerUnitLabel), <Dash />, 'h5')}
        </Box>
      )}
      {overview.additionalSummaryLabel && (
        <Box display="flex" justifyContent="spaceBetween">
          <Text variant={summaryVariant} fontWeight="regular">
            {label(overview.additionalSummaryLabel)}
          </Text>
          <Text variant={summaryVariant} fontWeight="regular">
            {PREVIEW_AMOUNT}
          </Text>
        </Box>
      )}
      <Box paddingY={3}>
        <Divider />
      </Box>
      <Box paddingBottom={4} display="flex" justifyContent="spaceBetween">
        <Text variant="h5">{label(overview.totalLabel)}</Text>
        <Text color="blue400" variant="h3">
          {PREVIEW_AMOUNT}
        </Text>
      </Box>
    </Box>
  )
}
