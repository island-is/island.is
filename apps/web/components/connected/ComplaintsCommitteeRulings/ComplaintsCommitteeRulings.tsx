import { useCallback, useState } from 'react'
import { useIntl } from 'react-intl'
import { useDebounce } from 'react-use'
import { useLazyQuery, useQuery } from '@apollo/client'

import {
  AlertBanner,
  Box,
  Button,
  FilterInput,
  GridColumn,
  GridRow,
  Hyphen,
  Icon,
  LoadingDots,
  Pagination,
  PdfViewer,
  Select,
  SkeletonLoader,
  Stack,
  Text,
} from '@island.is/island-ui/core'
import type {
  ConnectedComponent,
  GetOneSystemsRulingsQuery,
  GetOneSystemsRulingsQueryVariables,
} from '@island.is/web/graphql/schema'
import { useDateUtils } from '@island.is/web/i18n/useDateUtils'
import {
  GET_ONE_SYSTEMS_RULING_PDF,
  GET_ONE_SYSTEMS_RULINGS,
} from '@island.is/web/screens/queries'

import { m } from './translation.strings'

interface ComplaintsCommitteeRulingsProps {
  slice: ConnectedComponent
}

interface RulingPdfData {
  oneSystemsRulingPdf: {
    base64: string
    contentType: string
  }
}

const DATE_FORMAT = 'd. MMMM yyyy'
const ITEMS_PER_PAGE = 10
// The rulings API has no text search, so a search fetches every ruling of the
// selected year (or all of them, 638 as of December 2026) and filters here
const SEARCH_LIMIT = 5000
const SEARCH_DEBOUNCE_IN_MS = 300
const ALL_YEARS = 0
const currentYear = new Date().getFullYear()
const years = Array.from({ length: currentYear - 2019 }, (_, i) => ({
  label: String(currentYear - i),
  value: currentYear - i,
}))

// A few case numbers are written with a dash ("57-2026") instead of a slash
const normalize = (text: string) =>
  text.toLocaleLowerCase('is').replace(/(\d)\s*[-–]\s*(\d)/g, '$1/$2')

const ComplaintsCommitteeRulings = ({
  slice,
}: ComplaintsCommitteeRulingsProps) => {
  const { format } = useDateUtils()
  const { formatMessage } = useIntl()

  const [selectedYear, setSelectedYear] = useState<number>(
    slice.configJson?.input?.year ?? currentYear,
  )
  const [hasChosenYear, setHasChosenYear] = useState(false)
  const [searchValue, setSearchValue] = useState('')
  const [searchString, setSearchString] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [downloadingId, setDownloadingId] = useState<string | null>(null)
  const [pdfBase64, setPdfBase64] = useState<string | null>(null)
  const [pdfTitle, setPdfTitle] = useState<string>('')
  const [pdfError, setPdfError] = useState<boolean>(false)

  useDebounce(
    () => {
      // Remove a trailing acute accent since it's a dead key that is still being composed
      const nextSearchString = (
        searchValue.endsWith('´') ? searchValue.slice(0, -1) : searchValue
      ).trim()
      if (nextSearchString === searchString) return

      // A search covers all years unless the user has picked a year
      if (nextSearchString && !searchString && !hasChosenYear) {
        setSelectedYear(ALL_YEARS)
      }
      setSearchString(nextSearchString)
      setCurrentPage(1)
    },
    SEARCH_DEBOUNCE_IN_MS,
    [searchValue],
  )

  const isSearching = searchString.length > 0
  const year = selectedYear === ALL_YEARS ? undefined : selectedYear

  const { data, loading, error } = useQuery<
    GetOneSystemsRulingsQuery,
    GetOneSystemsRulingsQueryVariables
  >(GET_ONE_SYSTEMS_RULINGS, {
    variables: {
      input: isSearching
        ? { year, limit: SEARCH_LIMIT, offset: 0 }
        : {
            year,
            limit: ITEMS_PER_PAGE,
            offset: (currentPage - 1) * ITEMS_PER_PAGE,
          },
    },
    fetchPolicy: 'no-cache',
    ssr: false,
  })

  const [fetchPdf] = useLazyQuery<RulingPdfData>(GET_ONE_SYSTEMS_RULING_PDF, {
    fetchPolicy: 'no-cache',
  })

  const handleOpenPdf = useCallback(
    async (id: string, title: string) => {
      if (downloadingId) return

      setDownloadingId(id)
      setPdfBase64(null)
      setPdfError(false)
      try {
        const { data: pdfData } = await fetchPdf({ variables: { id } })

        if (pdfData?.oneSystemsRulingPdf?.base64) {
          setPdfBase64(pdfData.oneSystemsRulingPdf.base64)
          setPdfTitle(title)
        }
      } catch (e) {
        setPdfError(true)
      }
      setDownloadingId(null)
    },
    [fetchPdf, downloadingId],
  )

  if (error) {
    return (
      <Box
        background="red100"
        borderColor="red200"
        borderWidth="standard"
        borderRadius="large"
        padding={3}
      >
        <Text color="red600">{formatMessage(m.errorLoadingRulings)}</Text>
      </Box>
    )
  }

  const rulings =
    data?.oneSystemsRulings?.rulings?.filter((ruling) => Boolean(ruling.id)) ??
    []

  // Every search word must appear in the ruling's title or description
  const searchTerms = normalize(searchString).split(/\s+/).filter(Boolean)
  const matchingRulings = isSearching
    ? rulings.filter((ruling) => {
        const text = normalize(`${ruling.title} ${ruling.description}`)
        return searchTerms.every((term) => text.includes(term))
      })
    : rulings

  const items = isSearching
    ? matchingRulings.slice(
        (currentPage - 1) * ITEMS_PER_PAGE,
        currentPage * ITEMS_PER_PAGE,
      )
    : rulings

  const totalCount = isSearching
    ? matchingRulings.length
    : data?.oneSystemsRulings?.totalCount ?? 0
  const totalPages = Math.ceil(totalCount / ITEMS_PER_PAGE)

  const yearOptions = [
    { label: formatMessage(m.allYears), value: ALL_YEARS },
    ...years,
  ]

  const handleYearChange = (option: { value: number } | null) => {
    setSelectedYear(option?.value ?? ALL_YEARS)
    setHasChosenYear(true)
    setCurrentPage(1)
  }

  const handlePageChange = (page: number) => {
    setCurrentPage(page)
  }

  return (
    <Stack space={5}>
      {pdfBase64 && (
        <Box>
          <Box
            display="flex"
            justifyContent="spaceBetween"
            alignItems="center"
            marginBottom={2}
          >
            <Button
              variant="text"
              size="small"
              preTextIcon="arrowBack"
              preTextIconType="outline"
              onClick={() => setPdfBase64(null)}
            >
              {formatMessage(m.goBack)}
            </Button>
            <a
              href={`data:application/pdf;base64,${pdfBase64}`}
              download={`${pdfTitle || 'ruling'}.pdf`}
              style={{ textDecoration: 'none' }}
            >
              <Button
                variant="text"
                size="small"
                icon="download"
                iconType="outline"
                as="span"
              >
                {formatMessage(m.downloadPdf)}
              </Button>
            </a>
          </Box>
          {pdfTitle && (
            <Box marginBottom={2}>
              <Text variant="h3" as="h3">
                {pdfTitle}
              </Text>
            </Box>
          )}
          <PdfViewer file={`data:application/pdf;base64,${pdfBase64}`} />
        </Box>
      )}

      {pdfError && (
        <AlertBanner
          variant="error"
          title={formatMessage(m.errorLoadingPdf)}
          onDismiss={() => setPdfError(false)}
        />
      )}

      {!pdfBase64 && (
        <Stack space={3}>
          <GridRow rowGap={2}>
            <GridColumn span={['12/12', '6/12', '8/12', '9/12']}>
              <FilterInput
                name={`complaints-committee-rulings-search-${slice.id}`}
                label={formatMessage(m.searchLabel)}
                placeholder={formatMessage(m.searchPlaceholder)}
                value={searchValue}
                onChange={setSearchValue}
                backgroundColor="white"
                size="sm"
              />
            </GridColumn>
            <GridColumn span={['12/12', '6/12', '4/12', '3/12']}>
              <Select
                name="year"
                label={formatMessage(m.yearLabel)}
                placeholder={formatMessage(m.yearPlaceholder)}
                options={yearOptions}
                value={
                  yearOptions.find((y) => y.value === selectedYear) ?? null
                }
                onChange={handleYearChange}
                size="sm"
              />
            </GridColumn>
          </GridRow>

          {loading && (
            <SkeletonLoader
              height={165}
              width="100%"
              borderRadius="large"
              repeat={3}
              space={3}
            />
          )}

          {!loading && items.length === 0 && (
            <Text>{formatMessage(m.noRulingsFound)}</Text>
          )}

          {!loading && items.length > 0 && (
            <Stack space={5}>
              <Stack space={3}>
                {items.map((ruling, index) => (
                  <Box
                    key={`${ruling.id}-${index}`}
                    background="white"
                    borderColor="blue200"
                    borderWidth="standard"
                    borderRadius="large"
                    padding={3}
                    cursor="pointer"
                    onClick={() => handleOpenPdf(ruling.id, ruling.title)}
                  >
                    <Stack space={2}>
                      <Box
                        display="flex"
                        justifyContent="spaceBetween"
                        alignItems="flexStart"
                      >
                        <Box>
                          <Text variant="h4" as="h3" color="blue400">
                            {ruling.title}
                          </Text>
                          {ruling.description && (
                            <Text marginTop={1}>{ruling.description}</Text>
                          )}
                        </Box>
                        <Box marginLeft={2} flexShrink={0}>
                          {downloadingId === ruling.id ? (
                            <LoadingDots />
                          ) : (
                            <Button
                              variant="text"
                              size="small"
                              icon="open"
                              iconType="outline"
                              onClick={(e) => {
                                e.stopPropagation()
                                handleOpenPdf(ruling.id, ruling.title)
                              }}
                            >
                              {formatMessage(m.viewPdf)}
                            </Button>
                          )}
                        </Box>
                      </Box>
                      {ruling.publishedDate && (
                        <Box display="flex" alignItems="center">
                          <Box marginRight={1}>
                            <Icon
                              icon="calendar"
                              size="small"
                              color="dark300"
                            />
                          </Box>
                          <Text variant="small" color="dark300">
                            {format(
                              new Date(ruling.publishedDate),
                              DATE_FORMAT,
                            )}
                          </Text>
                        </Box>
                      )}
                    </Stack>
                  </Box>
                ))}
              </Stack>

              {totalPages > 1 && (
                <Box display="flex" justifyContent="center">
                  <Pagination
                    page={currentPage}
                    totalPages={totalPages}
                    renderLink={(page, className, children) => (
                      <button
                        className={className}
                        onClick={() => handlePageChange(page)}
                      >
                        {children}
                      </button>
                    )}
                  />
                </Box>
              )}
            </Stack>
          )}
        </Stack>
      )}
    </Stack>
  )
}

export default ComplaintsCommitteeRulings
