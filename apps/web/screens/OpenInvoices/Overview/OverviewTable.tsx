import { useMemo } from 'react'
import { useIntl } from 'react-intl'

import {
  Box,
  createColumnHelper,
  InteractiveTable,
  OnChangeFn,
  SortingState,
} from '@island.is/island-ui/core'
import { formatCurrency } from '@island.is/shared/utils'
import { IcelandicGovernmentInstitutionsInvoicePaymentsGroup } from '@island.is/web/graphql/schema'

import { NoResults } from '../components/NoResults/NoResults'
import { m } from '../messages'
import { NestedLines } from './NestedLines'

interface Props {
  dateTo?: Date
  dateFrom?: Date
  paymentTypeIds?: string[]
  ministries?: string[]
  invoiceGroups: Array<IcelandicGovernmentInstitutionsInvoicePaymentsGroup>
  loading?: boolean
  error?: boolean
  sorting: SortingState
  onSortingChange: OnChangeFn<SortingState>
}

const columnHelper =
  createColumnHelper<IcelandicGovernmentInstitutionsInvoicePaymentsGroup>()

export const OverviewTable = ({
  dateTo,
  dateFrom,
  paymentTypeIds,
  ministries,
  invoiceGroups,
  loading,
  error,
  sorting,
  onSortingChange,
}: Props) => {
  const { formatMessage } = useIntl()
  const data = useMemo(() => invoiceGroups ?? [], [invoiceGroups])

  const columns = useMemo(
    () => [
      columnHelper.display({
        id: 'title',
        header: () => null,
        cell: (info) =>
          `${info.row.original.supplier.name} / ${info.row.original.debtor.name}`,
        meta: { visibility: 'mobile' },
      }),
      columnHelper.accessor((row) => row.supplier.name, {
        id: 'supplier',
        header: formatMessage(m.overview.supplier),
      }),
      columnHelper.accessor((row) => row.debtor.name, {
        id: 'customer',
        header: formatMessage(m.overview.customer),
      }),
      columnHelper.accessor('totalPaymentsSum', {
        id: 'totalPaymentsSum',
        header: formatMessage(m.overview.amount),
        cell: (info) => formatCurrency(info.getValue()),
        meta: { align: 'right' },
      }),
    ],
    [formatMessage],
  )

  if (!loading && !error && !data.length) {
    return <NoResults />
  }

  return (
    <Box background="white">
      <InteractiveTable
        columns={columns}
        data={data}
        loading={loading}
        loadingLabel={formatMessage(m.search.fetchingResults)}
        manualSorting
        sorting={sorting}
        onSortingChange={onSortingChange}
        errorTitle={formatMessage(m.overview.errorTitle)}
        errorMessage={
          error ? formatMessage(m.overview.errorLoading) : undefined
        }
        srCaption={formatMessage(m.overview.srCaption)}
        sortHint={formatMessage(m.overview.sortHint)}
        mobileTitleKey="title"
        expanderLabel={formatMessage(m.overview.expandRow)}
        renderExpandedRow={(row) => (
          <NestedLines
            expanded={row.getIsExpanded()}
            supplierLegalId={row.original.supplier.id}
            debtorId={row.original.debtor.id}
            total={row.original.totalPaymentsSum}
            dateFrom={dateFrom}
            dateTo={dateTo}
            paymentTypeIds={paymentTypeIds}
            ministries={ministries}
          />
        )}
      />
    </Box>
  )
}
