import { useEffect, useState } from 'react'
import { useIntl } from 'react-intl'
import { useQuery } from '@apollo/client'

import { Box, Table as T, Text } from '@island.is/island-ui/core'
import { helperStyles } from '@island.is/island-ui/theme'
import { formatCurrency } from '@island.is/shared/utils'
import {
  IcelandicGovernmentInstitutionsInvoicePaymentsGroup,
  QueryIcelandicGovernmentInstitutionsInvoicePaymentsGroupArgs,
} from '@island.is/web/graphql/schema'
import { useDateUtils } from '@island.is/web/i18n/useDateUtils'

import { GET_ICELANDIC_GOVERNMENT_INSTITUTIONS_INVOICE_GROUP } from '../../queries/OpenInvoices'
import { EmptyTable } from '../components/EmptyTable/EmptyTable'
import { m } from '../messages'
import * as styles from './Overview.css'

const rowHeaderText = { variant: 'small' } as const

const rowHeaderBox = {
  textAlign: 'left',
  paddingTop: 'p5',
  paddingBottom: 'p5',
} as const

interface Props {
  expanded: boolean
  supplierLegalId: string
  debtorId: string
  total: number
  dateFrom?: Date
  dateTo?: Date
  paymentTypeIds?: string[]
  ministries?: string[]
}

export const NestedLines = ({
  expanded,
  supplierLegalId,
  debtorId,
  dateFrom,
  dateTo,
  paymentTypeIds,
  ministries,
  total,
}: Props) => {
  const { formatMessage } = useIntl()
  const { format } = useDateUtils()
  const [liveRegionReady, setLiveRegionReady] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => setLiveRegionReady(true), 100)
    return () => clearTimeout(timer)
  }, [])

  const { data, error, loading } = useQuery<
    {
      icelandicGovernmentInstitutionsInvoicePaymentsGroup?: IcelandicGovernmentInstitutionsInvoicePaymentsGroup
    },
    QueryIcelandicGovernmentInstitutionsInvoicePaymentsGroupArgs
  >(GET_ICELANDIC_GOVERNMENT_INSTITUTIONS_INVOICE_GROUP, {
    variables: {
      input: {
        supplierLegalId,
        debtorId,
        dateFrom: dateFrom,
        dateTo: dateTo,
        paymentTypeIds: paymentTypeIds ?? undefined,
        ministries: ministries ?? undefined,
      },
    },
  })

  const payments =
    data?.icelandicGovernmentInstitutionsInvoicePaymentsGroup?.payments ?? []

  const liveMessage =
    !liveRegionReady || !expanded || error
      ? null
      : loading
      ? formatMessage(m.search.loading)
      : payments.length
      ? formatMessage(m.overview.paymentsLoaded)
      : formatMessage(m.overview.emptyTable)

  const renderItemizations = () => {
    if (error) {
      return (
        <EmptyTable error message={formatMessage(m.overview.errorLoading)} />
      )
    }

    if (loading || !payments.length) {
      return (
        <EmptyTable
          loading={loading}
          message={formatMessage(m.overview.emptyTable)}
        />
      )
    }

    return payments.map((payment) => {
      const invoiceTotal = payment.invoice.totalAmount
      const isFullyPaid = !payment.isPartialPayment
      const showInvoiceTotal = !isFullyPaid && invoiceTotal != null
      const itemizationsCount = payment.invoice.itemizations?.length ?? 0
      const invoiceAmountBackground =
        itemizationsCount % 2 === 0 ? 'white' : undefined
      const paidRowIndex = itemizationsCount + (showInvoiceTotal ? 1 : 0)
      const paidBackground = paidRowIndex % 2 === 0 ? 'white' : undefined

      const paymentDate = format(new Date(payment.date), 'do MMMM yyyy')
      const invoiceHeading =
        payment.invoice.number != null
          ? formatMessage(m.totals.invoiceHeading, {
              number: payment.invoice.number,
              linked: String(!isFullyPaid),
            })
          : undefined

      return (
        <Box
          paddingBottom={3}
          paddingLeft={2}
          paddingRight={2}
          key={payment.id}
        >
          <Box marginBottom={2} display="flex" aria-hidden>
            <Box marginRight={2}>
              <Text variant="small" fontWeight="semiBold">
                {paymentDate}
              </Text>
            </Box>
            {invoiceHeading && <Text variant="small">{invoiceHeading}</Text>}
          </Box>
          <T.Table>
            <caption className={helperStyles.srOnly}>
              {[paymentDate, invoiceHeading].filter(Boolean).join(', ')}
            </caption>
            <T.Body>
              {payment.invoice.itemizations?.map((invoiceItem, i) => {
                const background = i % 2 === 0 ? 'white' : undefined
                return (
                  <T.Row key={invoiceItem.id}>
                    <T.HeadData
                      scope="row"
                      text={rowHeaderText}
                      box={{
                        ...rowHeaderBox,
                        background,
                        className: styles.noBorder,
                      }}
                    >
                      <Text variant="small">{invoiceItem.label}</Text>
                    </T.HeadData>
                    <T.Data
                      box={{
                        textAlign: 'right',
                        background,
                        className: styles.noBorder,
                      }}
                    >
                      <Text variant="small">
                        {formatCurrency(invoiceItem.amount)}
                      </Text>
                    </T.Data>
                  </T.Row>
                )
              })}
              {showInvoiceTotal && (
                <T.Row>
                  <T.HeadData
                    scope="row"
                    text={rowHeaderText}
                    box={{
                      ...rowHeaderBox,
                      background: invoiceAmountBackground,
                      className: styles.noBorder,
                    }}
                  >
                    <Text variant="small">
                      {formatMessage(m.totals.invoiceAmount)}
                    </Text>
                  </T.HeadData>
                  <T.Data
                    box={{
                      textAlign: 'right',
                      background: invoiceAmountBackground,
                      className: styles.noBorder,
                    }}
                  >
                    <Text variant="small">{formatCurrency(invoiceTotal)}</Text>
                  </T.Data>
                </T.Row>
              )}
              <T.Row>
                <T.HeadData
                  scope="row"
                  text={rowHeaderText}
                  box={{
                    ...rowHeaderBox,
                    background: paidBackground,
                    className: styles.noBorder,
                  }}
                >
                  <Text fontWeight="semiBold" variant="small">
                    {formatMessage(m.totals.paid)}
                  </Text>
                </T.HeadData>
                <T.Data
                  box={{
                    textAlign: 'right',
                    background: paidBackground,
                    className: styles.noBorder,
                  }}
                >
                  <Text fontWeight="semiBold" variant="small">
                    {formatCurrency(payment.amount)}
                  </Text>
                </T.Data>
              </T.Row>
            </T.Body>
          </T.Table>
        </Box>
      )
    })
  }

  return (
    <Box background="blue100" paddingTop={3}>
      <div className={styles.line} />
      <Box aria-live="polite" className={helperStyles.srOnly}>
        {liveMessage}
      </Box>
      {renderItemizations()}
      <Box paddingY={3} paddingLeft={2} background="blue100">
        <Box
          marginRight={2}
          marginBottom={2}
          display="flex"
          justifyContent="spaceBetween"
        >
          <Text variant="small" fontWeight="semiBold">
            {formatMessage(m.totals.total)}
          </Text>
          <Text variant="small" fontWeight="semiBold">
            {formatCurrency(total)}
          </Text>
        </Box>
      </Box>
    </Box>
  )
}
