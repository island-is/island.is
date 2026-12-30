import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Box,
  Button,
  Text,
  VisuallyHidden,
  getTextStyles,
} from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import {
  PortalTable,
  createColumnHelper,
  m,
  formatNationalId,
  amountFormat,
  useIsMobile,
  type Row,
  type SortingState,
  type OnChangeFn,
} from '@island.is/portals/my-pages/core'
import { SubsidiesFilter } from './SubsidiesFilter'
import { farmerLandsMessages as fm } from '../../../../lib/messages'
import {
  FarmerLandSubsidy,
  FarmerLandSubsidyOrderDirection,
  FarmerLandSubsidyOrderField,
} from '@island.is/api/schema'
import { useFarmerLandSubsidiesQuery } from './FarmerLandSubsidies.generated'
import * as styles from './Subsidies.css'

interface Props {
  farmId: string
}

type SubsidiesState = {
  cursor?: string
  contractId?: string
  paymentCategoryId?: number
  dateFrom?: Date
  dateTo?: Date
  orderField?: FarmerLandSubsidyOrderField
  orderDirection?: FarmerLandSubsidyOrderDirection
}

const DetailCell = ({
  children,
  label,
  white,
  gap,
  span = 1,
}: {
  children?: React.ReactNode
  label?: boolean
  white?: boolean
  gap?: boolean
  span?: number
}) => (
  <Box
    component={label ? 'dt' : 'dd'}
    style={{ gridColumn: `span ${span}`, marginLeft: gap ? 16 : undefined }}
    background={white ? 'white' : undefined}
    paddingX={3}
    paddingY={2}
    className={getTextStyles({
      variant: 'small',
      fontWeight: label ? 'semiBold' : 'regular',
    })}
  >
    {children}
  </Box>
)

const DetailRow = ({ children }: { children: React.ReactNode }) => (
  <Box component="dl" className={styles.detailRow}>
    {children}
  </Box>
)

const columnHelper = createColumnHelper<FarmerLandSubsidy>()

const fieldMap: Partial<Record<string, FarmerLandSubsidyOrderField>> = {
  paymentDate: FarmerLandSubsidyOrderField.PaymentDate,
}

export const Subsidies = ({ farmId }: Props) => {
  const { formatMessage } = useLocale()
  const { isMobile } = useIsMobile()

  const [filters, setFilters] = useState<SubsidiesState>({})
  const [sorting, setSorting] = useState<SortingState>([])
  const [announcement, setAnnouncement] = useState('')
  const announcedFilters = useRef(filters)
  const tableAction = useRef<'prev' | 'next' | 'sort' | null>(null)
  const tableRef = useRef<HTMLDivElement>(null)
  const prevPageRef = useRef<HTMLButtonElement>(null)
  const nextPageRef = useRef<HTMLButtonElement>(null)

  const { data, previousData, loading, error } = useFarmerLandSubsidiesQuery({
    variables: {
      input: {
        farmId,
        ...filters,
      },
    },
  })

  const result = error ? undefined : data?.farmerLandSubsidies
  const { pageInfo, summary } =
    result ??
    (loading && !error ? previousData?.farmerLandSubsidies : undefined) ??
    {}
  const subsidies = useMemo(() => result?.data ?? [], [result])

  useEffect(() => {
    if (loading || !result) {
      setAnnouncement('')
      return
    }
    if (announcedFilters.current === filters) return
    announcedFilters.current = filters
    const count = formatMessage(fm.resultCount, { count: result.totalCount })
    const direction = tableAction.current
    setAnnouncement(
      direction && direction !== 'sort'
        ? formatMessage(
            direction === 'next' ? fm.subsidyNextPage : fm.subsidyPrevPage,
          ) +
            '. ' +
            count
        : count,
    )
  }, [filters, loading, result, formatMessage])

  useEffect(() => {
    if (loading || !tableAction.current) return
    const action = tableAction.current
    tableAction.current = null
    const active = document.activeElement
    if (error && active === document.body) {
      tableRef.current?.focus()
    }
    if (
      action === 'next' &&
      !pageInfo?.hasNextPage &&
      (active === nextPageRef.current || active === document.body)
    ) {
      prevPageRef.current?.focus()
    }
    if (
      action === 'prev' &&
      !pageInfo?.hasPreviousPage &&
      (active === prevPageRef.current || active === document.body)
    ) {
      nextPageRef.current?.focus()
    }
  }, [filters, loading, pageInfo, error])

  const goToPage = (direction: 'prev' | 'next') => {
    if (loading) return
    tableAction.current = direction
    setAnnouncement('')
    setFilters({
      ...filters,
      cursor:
        (direction === 'next' ? pageInfo?.endCursor : pageInfo?.startCursor) ??
        undefined,
    })
  }
  const filterOptions = (data ?? previousData)?.farmerLandSubsidies
    ?.filterOptions

  const statsItems = useMemo(
    () =>
      summary
        ? [
            {
              label: formatMessage(fm.subsidyStatsGrossAmount),
              value: amountFormat(summary.grossAmount),
            },
            {
              label: formatMessage(fm.subsidyStatsOffset),
              value: amountFormat(summary.offset),
            },
            {
              label: formatMessage(fm.subsidyStatsNetPaid),
              value: amountFormat(summary.netPaid),
            },
          ]
        : null,
    [summary, formatMessage],
  )

  const contractItems = useMemo(
    () =>
      (filterOptions?.contracts ?? []).map((c) => ({
        value: c.id,
        label: c.name,
      })),
    [filterOptions?.contracts],
  )

  const categoryItems = useMemo(
    () =>
      (filterOptions?.paymentCategories ?? []).map((pc) => ({
        value: String(pc.id),
        label: pc.name,
      })),
    [filterOptions?.paymentCategories],
  )

  const handleSortingChange: OnChangeFn<SortingState> = useCallback(
    (updater) => {
      tableAction.current = 'sort'
      setAnnouncement('')
      setSorting((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater
        if (next.length === 0) {
          setFilters((f) => ({
            ...f,
            orderField: undefined,
            orderDirection: undefined,
            cursor: undefined,
          }))
        } else {
          const field = fieldMap[next[0].id]
          if (field) {
            setFilters((f) => ({
              ...f,
              cursor: undefined,
              orderField: field,
              orderDirection: next[0].desc
                ? FarmerLandSubsidyOrderDirection.Descending
                : FarmerLandSubsidyOrderDirection.Ascending,
            }))
          }
        }
        return next
      })
    },
    [],
  )

  const applyFilters = (next: SubsidiesState) => {
    tableAction.current = null
    setAnnouncement('')
    setFilters(next)
  }

  const filterCount = [
    filters.contractId,
    filters.paymentCategoryId,
    filters.dateFrom ?? filters.dateTo,
  ].filter((v) => v != null).length

  const columns = useMemo(
    () => [
      columnHelper.accessor('paymentDate', {
        header: formatMessage(m.date),
        cell: ({ getValue, row }) => {
          const value = getValue()
          return (
            <>
              {value ? new Date(value).toLocaleDateString('is-IS') : ''}
              <VisuallyHidden>, {row.original.paymentCategory}</VisuallyHidden>
            </>
          )
        },
        footer: () => formatMessage(m.total),
      }),
      columnHelper.accessor('paymentCategory', {
        header: formatMessage(m.type),
        enableSorting: false,
      }),
      columnHelper.accessor('grossAmount', {
        header: formatMessage(m.amount),
        enableSorting: false,
        cell: ({ getValue }) => amountFormat(getValue()),
        footer: () => amountFormat(summary?.grossAmount),
      }),
      columnHelper.accessor('offset', {
        header: formatMessage(fm.subsidyOffset),
        enableSorting: false,
        cell: ({ getValue }) => amountFormat(getValue() ?? 0),
        footer: () => amountFormat(summary?.offset),
      }),
      columnHelper.accessor('netPaid', {
        header: formatMessage(fm.subsidyNetPaid),
        enableSorting: false,
        cell: ({ getValue }) => amountFormat(getValue()),
        footer: () => amountFormat(summary?.netPaid),
      }),
    ],
    [formatMessage, summary],
  )

  const renderExpandedRow = (row: Row<FarmerLandSubsidy>) => (
    <>
      <DetailRow>
        <DetailCell label white>
          {formatMessage(m.name)}
        </DetailCell>
        <DetailCell white>{row.original.name}</DetailCell>
        <DetailCell label white gap>
          {formatMessage(m.natreg)}
        </DetailCell>
        <DetailCell white>
          {formatNationalId(row.original.nationalId ?? '')}
        </DetailCell>
      </DetailRow>
      <DetailRow>
        <DetailCell label>{formatMessage(fm.subsidyUnits)}</DetailCell>
        <DetailCell>
          {row.original.units != null ? String(row.original.units) : ''}
        </DetailCell>
        <DetailCell label gap>
          {formatMessage(fm.subsidyUnitPrice)}
        </DetailCell>
        <DetailCell>{amountFormat(row.original.unitPrice)}</DetailCell>
      </DetailRow>
      <DetailRow>
        <DetailCell label white>
          {formatMessage(m.contract)}
        </DetailCell>
        <DetailCell white span={3}>
          {row.original.contract}
        </DetailCell>
      </DetailRow>
    </>
  )

  return (
    <Box marginTop={4}>
      {statsItems && (
        <Box
          border="standard"
          borderRadius="large"
          padding={3}
          display="flex"
          flexWrap="wrap"
          rowGap={3}
          marginBottom={3}
        >
          {statsItems.map(({ label, value }, index) => (
            <Box
              key={label}
              display="flex"
              flexDirection="column"
              rowGap={1}
              paddingLeft={
                (isMobile ? index % 2 !== 0 : index > 0) ? 4 : undefined
              }
              paddingRight={4}
              borderLeftWidth={
                (isMobile ? index % 2 !== 0 : index > 0)
                  ? 'standard'
                  : undefined
              }
              borderColor="blue200"
              className={styles.statsItem}
            >
              <Text variant="small">{label}</Text>
              <Text variant="h3">{value}</Text>
            </Box>
          ))}
        </Box>
      )}
      <Box marginBottom={3}>
        <SubsidiesFilter
          contractId={filters.contractId}
          paymentCategoryId={filters.paymentCategoryId}
          dateFrom={filters.dateFrom}
          dateTo={filters.dateTo}
          filterCount={filterCount}
          contractItems={contractItems}
          categoryItems={categoryItems}
          onContractChange={(value) => {
            applyFilters({
              ...filters,
              contractId: value,
              cursor: undefined,
            })
          }}
          onCategoryChange={(value) => {
            applyFilters({
              ...filters,
              paymentCategoryId: value,
              cursor: undefined,
            })
          }}
          onDateChange={(start, end) => {
            applyFilters({
              ...filters,
              dateFrom: start,
              dateTo: end,
              cursor: undefined,
            })
          }}
          onClear={() => {
            applyFilters({})
            setSorting([])
          }}
        />
      </Box>
      <VisuallyHidden>
        <span role="status">{announcement}</span>
      </VisuallyHidden>
      <div ref={tableRef} tabIndex={error ? -1 : undefined}>
        <PortalTable
          columns={columns}
          data={subsidies}
          loading={loading}
          keepHeaderOnLoading
          error={error}
          emptyMessage={formatMessage(m.noData)}
          srCaption={formatMessage(fm.tabSubsidies)}
          mobileTitleKey="paymentDate"
          renderExpandedRow={renderExpandedRow}
          getRowId={(row) => row.id}
          manualSorting
          sorting={sorting}
          onSortingChange={handleSortingChange}
        />
      </div>
      {(pageInfo?.hasPreviousPage || pageInfo?.hasNextPage) && (
        <Box display="flex" justifyContent="spaceBetween" marginTop={3}>
          <Button
            ref={prevPageRef}
            variant="utility"
            icon="arrowBack"
            iconType="outline"
            disabled={!pageInfo?.hasPreviousPage}
            onClick={() => goToPage('prev')}
          >
            {formatMessage(fm.subsidyPrevPage)}
          </Button>
          <Button
            ref={nextPageRef}
            variant="utility"
            icon="arrowForward"
            iconType="outline"
            disabled={!pageInfo?.hasNextPage}
            onClick={() => goToPage('next')}
          >
            {formatMessage(fm.subsidyNextPage)}
          </Button>
        </Box>
      )}
    </Box>
  )
}

export default Subsidies
