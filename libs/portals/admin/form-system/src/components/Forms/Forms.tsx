import { useLazyQuery, useMutation } from '@apollo/client'
import { FormStatus } from '@island.is/form-system/enums'
import {
  CREATE_FORM,
  FormListItem,
  GET_FORM_STATUS_TOTALS,
  IMPORT_FORM,
} from '@island.is/form-system/graphql'
import { m } from '@island.is/form-system/ui'
import {
  Box,
  Button,
  FilterInput,
  GridRow,
  Icon,
  LoadingDots,
  Text,
  toast,
} from '@island.is/island-ui/core'
import { ChangeEvent, useContext, useEffect, useRef, useState } from 'react'
import { useIntl } from 'react-intl'
import { useNavigate } from 'react-router-dom'
import { FormsContext } from '../../context/FormsContext'
import { FormSystemPaths } from '../../lib/paths'
import { OrganizationSelect } from '../OrganizationSelect'
import { StatusTag } from '../StatusTag/StatusTag'
import * as tableStyles from '../tableHeader.css'
import {
  SortColumn,
  SortDirection,
  TableHeader,
} from './components/Table/TableHeader'
import { TableRow } from './components/Table/TableRow'
import * as styles from './Forms.css'

const displayedStatuses = [
  FormStatus.PUBLISHED,
  FormStatus.IN_DEVELOPMENT,
  FormStatus.PUBLISHED_BEING_CHANGED,
] as const

type DisplayedStatus = typeof displayedStatuses[number]

export const Forms = () => {
  const {
    forms,
    setForms,
    isAdmin,
    organizationNationalId,
    handleOrganizationChange,
  } = useContext(FormsContext)
  const navigate = useNavigate()
  const { formatMessage } = useIntl()
  const [search, setSearch] = useState('')
  const [loadStatusTotals, { data: totalsData, error: totalsError }] =
    useLazyQuery(GET_FORM_STATUS_TOTALS, { fetchPolicy: 'no-cache' })

  const [sort, setSort] = useState<{
    column: SortColumn | null
    direction: SortDirection
    statusFirst?: FormListItem['status']
  }>({
    column: null,
    direction: 'asc',
  })

  const [isCreatingForm, setIsCreatingForm] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const importInProgress = useRef(false)
  const [isImportingForm, setIsImportingForm] = useState(false)
  const [importFormMutation] = useMutation(IMPORT_FORM)

  const importForm = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || importInProgress.current || !organizationNationalId) return

    importInProgress.current = true
    setIsImportingForm(true)
    try {
      const formJson = await file.text()
      JSON.parse(formJson)
      const { data } = await importFormMutation({
        variables: { input: { organizationNationalId, formJson } },
      })
      const form = data?.importFormSystemForm?.form
      if (!form?.id) throw new Error('Missing imported form')
      setForms((forms) => [form, ...forms])
      navigate(
        `${FormSystemPaths.Form.replace(
          ':formId',
          form.id,
        )}?organizationNationalId=${organizationNationalId}`,
      )
    } catch {
      toast.error(formatMessage(m.importFormError))
    } finally {
      importInProgress.current = false
      setIsImportingForm(false)
    }
  }

  const importButton = (
    <Button
      variant="ghost"
      size="default"
      nowrap
      onClick={() => fileInput.current?.click()}
      loading={isImportingForm}
      disabled={isCreatingForm || isImportingForm || !organizationNationalId}
    >
      <Box
        component="span"
        display="inlineFlex"
        alignItems="center"
        columnGap={1}
      >
        {formatMessage(m.importForm)}
        <Icon icon="upload" size="large" type="outline" ariaHidden />
      </Box>
    </Button>
  )

  const defaultDirection: Record<SortColumn, SortDirection> = {
    name: 'asc',
    lastModified: 'desc',
    status: 'asc',
  }

  const handleSort = (column: SortColumn) => {
    setSort((prev) => ({
      column,
      direction:
        prev.column === column
          ? prev.direction === 'asc'
            ? 'desc'
            : 'asc'
          : defaultDirection[column],
    }))
  }

  const [formSystemCreateFormMutation] = useMutation(CREATE_FORM, {
    onCompleted: (newFormData) => {
      if (newFormData?.createFormSystemForm?.form) {
        setForms((prevForms) => [
          ...prevForms,
          newFormData.createFormSystemForm.form,
        ])
      }
    },
  })

  const createForm = async () => {
    setIsCreatingForm(true)
    try {
      const { data } = await formSystemCreateFormMutation({
        variables: {
          input: {
            organizationNationalId: organizationNationalId,
          },
        },
      })
      navigate(
        `${FormSystemPaths.Form.replace(
          ':formId',
          String(data?.createFormSystemForm?.form?.id),
        )}?organizationNationalId=${organizationNationalId}`,
      )
    } catch (error) {
      setIsCreatingForm(false)
      throw new Error(
        `Error creating form: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      )
    }
  }

  useEffect(() => {
    if (isAdmin && organizationNationalId && handleOrganizationChange) {
      handleOrganizationChange({ value: organizationNationalId })
    }
  }, [])

  useEffect(() => {
    if (isAdmin) {
      void loadStatusTotals()
    }
  }, [isAdmin, forms, loadStatusTotals])

  const searchTerm = search.toLowerCase()
  const totals = totalsData?.formSystemFormStatusTotals
  const totalsByStatus = totals && {
    [FormStatus.PUBLISHED]: totals.published,
    [FormStatus.IN_DEVELOPMENT]: totals.inDevelopment,
    [FormStatus.PUBLISHED_BEING_CHANGED]: totals.publishedBeingChanged,
  }

  const renderStatusSummary = (
    count: (status: DisplayedStatus) => number,
    {
      onStatusClick,
      label,
    }: { onStatusClick?: (status: DisplayedStatus) => void; label?: string },
  ) => (
    <Box
      className={styles.statusSummary}
      display="flex"
      columnGap={2}
      rowGap={1}
      flexWrap="wrap"
      alignItems="center"
      justifyContent={label ? 'flexEnd' : undefined}
    >
      {label && <Text fontWeight="semiBold">{label}</Text>}
      {displayedStatuses.map((status) => (
        <Box
          key={status}
          className={styles.status[status]}
          display="flex"
          alignItems="center"
          columnGap={1}
        >
          <StatusTag
            status={status}
            disabled={!onStatusClick}
            active={onStatusClick && sort.statusFirst === status}
            onClick={onStatusClick && (() => onStatusClick(status))}
          />
          <Text fontWeight="semiBold">{count(status)}</Text>
        </Box>
      ))}
    </Box>
  )

  return (
    <>
      <input
        ref={fileInput}
        type="file"
        accept=".json,application/json"
        aria-label={formatMessage(m.importForm)}
        hidden
        onChange={importForm}
      />
      {isAdmin && (
        <GridRow>
          <Box
            marginTop={4}
            marginBottom={3}
            marginRight={1}
            marginLeft={2}
            display="flex"
            flexDirection="column"
            alignItems="flexEnd"
            rowGap={2}
            width="full"
          >
            <Box className={styles.totalsSlot}>
              <Box
                className={
                  !totalsByStatus || totalsError
                    ? styles.hiddenTotals
                    : undefined
                }
                aria-hidden={!totalsByStatus || Boolean(totalsError)}
              >
                {renderStatusSummary(
                  (status) => totalsByStatus?.[status] ?? 0,
                  {
                    label: formatMessage({
                      id: 'adminFormStatusTotalsLabel',
                      defaultMessage: 'Allar stofnanir',
                    }),
                  },
                )}
              </Box>
              {totalsError ? (
                <Box
                  className={styles.totalsOverlay}
                  justifyContent="flexEnd"
                  role="alert"
                >
                  <Text variant="small">
                    {formatMessage({
                      id: 'adminFormStatusTotalsError',
                      defaultMessage:
                        'Ekki tókst að sækja heildarfjölda eyðublaða.',
                    })}
                  </Text>
                </Box>
              ) : (
                !totalsByStatus && (
                  <Box
                    className={styles.totalsOverlay}
                    justifyContent="center"
                    role="status"
                    aria-label={formatMessage({
                      id: 'adminFormStatusTotalsLoading',
                      defaultMessage: 'Sæki heildarfjölda eyðublaða',
                    })}
                  >
                    <LoadingDots />
                  </Box>
                )
              )}
            </Box>
            <OrganizationSelect />
          </Box>
        </GridRow>
      )}
      <Box
        display={['flex', 'flex', 'none']}
        marginBottom={2}
        columnGap={2}
        flexWrap="wrap"
        rowGap={2}
      >
        <Box display="flex" style={{ minWidth: 144 }}>
          <Button
            fluid
            size="small"
            onClick={createForm}
            disabled={isCreatingForm || isImportingForm}
          >
            {formatMessage(m.newForm)}
          </Button>
        </Box>
        {importButton}
      </Box>
      <Box
        display="flex"
        width="full"
        marginBottom={2}
        justifyContent="spaceBetween"
        alignItems="flexEnd"
      >
        <Box display={['none', 'none', 'flex']} columnGap={2}>
          <Box display="flex" style={{ minWidth: 144 }}>
            <Button
              fluid
              size="small"
              onClick={createForm}
              disabled={isCreatingForm || isImportingForm}
            >
              {formatMessage(m.newForm)}
            </Button>
          </Box>
          {importButton}
        </Box>
        <Box display="flex" flexDirection="column" rowGap={2}>
          <FilterInput
            name="filter-input"
            placeholder="Sía eftir leitarorði"
            value={search}
            onChange={setSearch}
          />
          {renderStatusSummary(
            (status) => forms.filter((form) => form.status === status).length,
            {
              onStatusClick: (status) =>
                setSort({
                  column: 'status',
                  direction: 'asc',
                  statusFirst: status,
                }),
            },
          )}
        </Box>
      </Box>
      <Box className={tableStyles.tableWrapper}>
        <TableHeader
          sortColumn={sort.column}
          sortDirection={sort.direction}
          onSort={handleSort}
        />
        {forms &&
          [...forms]
            .filter(
              (form) =>
                !searchTerm ||
                form.name?.is?.toLowerCase().includes(searchTerm),
            )
            .sort((a, b) => {
              const dir = sort.direction === 'asc' ? 1 : -1
              if (sort.column === 'name') {
                return dir * (a.name?.is ?? '').localeCompare(b.name?.is ?? '')
              }
              if (sort.column === 'lastModified') {
                return (
                  dir *
                  (new Date(a.modified ?? 0).getTime() -
                    new Date(b.modified ?? 0).getTime())
                )
              }
              if (sort.column === 'status') {
                if (sort.statusFirst) {
                  const priority =
                    Number(b.status === sort.statusFirst) -
                    Number(a.status === sort.statusFirst)
                  if (priority !== 0) return priority
                }
                return dir * (a.status ?? '').localeCompare(b.status ?? '')
              }
              return 0
            })
            .map((f) => (
              <TableRow
                key={f?.id}
                id={f?.id}
                name={f?.name?.is ?? ''}
                isHeader={false}
                isInaccessible={f?.isInaccessible ?? false}
                slug={f?.slug ?? ''}
                setFormsState={setForms}
                status={f?.status}
                lastModified={f?.modified}
                url={f?.submissionServiceUrl ?? ''}
                lastModifiedBy={f?.lastModifiedBy ?? ''}
              />
            ))}
      </Box>
    </>
  )
}
