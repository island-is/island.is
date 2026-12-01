import {
  FieldBaseProps,
  InteractiveTableField,
  InteractiveTableHeaderCell,
  StaticText,
} from '@island.is/application/types'
import { FC, ReactNode, useEffect, useMemo } from 'react'
import { useFormContext, useWatch } from 'react-hook-form'
import { useUserInfo } from '@island.is/react-spa/bff'
import {
  Box,
  Checkbox,
  HoverTooltip,
  Table as T,
  Text,
  useBreakpoint,
} from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import {
  coreMessages,
  formatText,
  formatTextWithLocale,
  resolveFieldId,
} from '@island.is/application/core'
import { FieldDescription } from '@island.is/shared/form-fields'
import { Locale } from '@island.is/shared/types'
import * as styles from './InteractiveTableFormField.css'
import {
  InteractiveTableColumn,
  InteractiveTableFormFieldRow,
} from './InteractiveTableFormFieldRow'

interface Props extends FieldBaseProps {
  field: InteractiveTableField
}

const isHeaderColumnConfig = (
  headerCell: InteractiveTableHeaderCell,
): headerCell is Exclude<InteractiveTableHeaderCell, StaticText> =>
  typeof headerCell === 'object' && headerCell !== null && 'label' in headerCell

export const InteractiveTableFormField: FC<Props> = ({
  field,
  application,
  showFieldName,
  setSubmitButtonDisabled,
}) => {
  const {
    marginTop,
    marginBottom,
    description,
    title = '',
    titleVariant,
    selectable,
  } = field
  const { formatMessage, lang: locale } = useLocale()
  const { md } = useBreakpoint()
  const user = useUserInfo()
  const { control, setValue, getValues } = useFormContext()
  const fieldId = resolveFieldId({ id: field.id }, application, user)

  const header =
    typeof field.header === 'function'
      ? field.header(application)
      : field.header
  const columns = header.map<InteractiveTableColumn>((headerCell) =>
    isHeaderColumnConfig(headerCell)
      ? {
          truncate: !!headerCell.truncate,
          expandable: !!headerCell.expandable,
        }
      : { truncate: false },
  )
  const labels = header.map((headerCell) =>
    formatText(
      isHeaderColumnConfig(headerCell) ? headerCell.label : headerCell,
      application,
      formatMessage,
    ),
  )
  const rows = useMemo(
    () =>
      typeof field.rows === 'function'
        ? field.rows(application, field, locale as Locale)
        : field.rows,
    [field, application, locale],
  )
  const footerRow = useMemo(
    () =>
      typeof field.footerRow === 'function'
        ? field.footerRow(application)
        : field.footerRow,
    [field.footerRow, application],
  )

  const expandedHeader = useMemo(() => {
    const config = field.expandedRows?.header
    return typeof config === 'function' ? config(application) : config
  }, [field.expandedRows, application])
  const expandedRows = useMemo(() => {
    const config = field.expandedRows?.rows
    return typeof config === 'function' ? config(application) : config
  }, [field.expandedRows, application])
  const expandedInfo = useMemo(() => {
    const config = field.expandedRows?.info
    return typeof config === 'function' ? config(application) : config
  }, [field.expandedRows, application])

  const hasInputColumn = !!field.inputColumn
  const inputFieldId = field.inputColumn
    ? resolveFieldId({ id: field.inputColumn.id }, application, user)
    : undefined
  const inputMaxAmounts = useMemo(
    () => field.inputColumn?.getMaxAmount?.(application) ?? [],
    [field.inputColumn, application],
  )
  const rowIdsFieldId = field.rowIds
    ? resolveFieldId({ id: field.rowIds.id }, application, user)
    : undefined
  const rowIds = useMemo(
    () => field.rowIds?.getIds(application),
    [field.rowIds, application],
  )
  const inputPlaceholder = field.inputColumn?.placeholder
    ? formatText(field.inputColumn.placeholder, application, formatMessage)
    : 'kr.'

  const inputColumnLabel = hasInputColumn
    ? labels[labels.length - 1]
    : undefined

  const colSpan = header.length + (selectable ? 1 : 0)

  const fillerCell = (key: string) => <T.Data key={key} />

  const leadingColumn = (content: ReactNode) => (selectable ? content : null)
  const trailingColumn = (content: ReactNode) =>
    hasInputColumn ? content : null

  const watchedSelectedValues = useWatch({ name: fieldId, control })
  const watchedInputValues = useWatch({
    name: inputFieldId ?? fieldId,
    control,
  })
  const selectedValues = useMemo(
    () => (watchedSelectedValues ?? []) as (boolean | null | undefined)[],
    [watchedSelectedValues],
  )
  const inputValues = useMemo(
    () => (watchedInputValues ?? []) as (string | null | undefined)[],
    [watchedInputValues],
  )
  const allSelected = useMemo(
    () =>
      !!selectable &&
      rows.length > 0 &&
      rows.every((_, rowIndex) => !!selectedValues[rowIndex]),
    [selectable, rows, selectedValues],
  )

  const { isSubmitDisabled } = field
  const submitDisabled =
    isSubmitDisabled?.({
      selectedRows: rows.map((_, rowIndex) => !!selectedValues[rowIndex]),
      inputValues: hasInputColumn
        ? rows.map((_, rowIndex) => inputValues[rowIndex] ?? '')
        : [],
      application,
    }) ?? false

  useEffect(() => {
    if (!isSubmitDisabled) return
    setSubmitButtonDisabled?.(submitDisabled)
  }, [isSubmitDisabled, submitDisabled, setSubmitButtonDisabled])

  useEffect(() => {
    if (!selectable) return
    const currentSelected = (getValues(fieldId) ?? []) as (
      | boolean
      | null
      | undefined
    )[]
    const currentInputs = (
      inputFieldId ? getValues(inputFieldId) ?? [] : []
    ) as (string | null | undefined)[]

    rows.forEach((_, rowIndex) => {
      const selected = currentSelected[rowIndex]
      if (selected === undefined || selected === null) {
        setValue(`${fieldId}[${rowIndex}]`, false)
      }
      const inputValue = currentInputs[rowIndex]
      if (inputFieldId && (inputValue === undefined || inputValue === null)) {
        setValue(`${inputFieldId}[${rowIndex}]`, '')
      }
    })
  }, [selectable, rows, fieldId, inputFieldId, getValues, setValue])

  useEffect(() => {
    if (!rowIdsFieldId || !rowIds) return
    setValue(rowIdsFieldId, rowIds)
  }, [rowIdsFieldId, rowIds, setValue])

  const toggleAll = () => {
    const nowSelected = !allSelected
    rows.forEach((_, rowIndex) => {
      setValue(`${fieldId}[${rowIndex}]`, nowSelected, {
        shouldDirty: true,
        shouldTouch: true,
      })
      if (hasInputColumn && inputFieldId) {
        const maxAmount = inputMaxAmounts[rowIndex]
        setValue(
          `${inputFieldId}[${rowIndex}]`,
          nowSelected && maxAmount !== undefined ? maxAmount.toString() : '',
          { shouldDirty: true, shouldTouch: true },
        )
      }
    })
  }

  const renderRows = (mobile: boolean) =>
    rows.map((row, rowIndex) => (
      <InteractiveTableFormFieldRow
        key={`row-${rowIndex}`}
        row={row}
        rowIndex={rowIndex}
        application={application}
        selectable={!!selectable}
        fieldId={fieldId}
        hasInputColumn={hasInputColumn}
        inputFieldId={inputFieldId}
        inputMaxAmount={inputMaxAmounts[rowIndex]}
        inputPlaceholder={inputPlaceholder}
        inputColumnLabel={inputColumnLabel}
        columns={columns}
        labels={labels}
        expandedHeader={expandedHeader}
        expandedRows={expandedRows?.[rowIndex]}
        expandedInfo={expandedInfo?.[rowIndex]}
        colSpan={colSpan}
        mobile={mobile}
      />
    ))

  return (
    <Box marginTop={marginTop} marginBottom={marginBottom}>
      {showFieldName && (
        <Text variant={titleVariant} marginBottom={2}>
          {formatTextWithLocale(
            title,
            application,
            locale as Locale,
            formatMessage,
          )}
        </Text>
      )}
      {description && (
        <FieldDescription
          description={formatTextWithLocale(
            description,
            application,
            locale as Locale,
            formatMessage,
          )}
        />
      )}
      <Box
        marginTop={description ? 3 : 0}
        dataTestId={field.dataTestId}
        className={styles.tableWrapper}
      >
        {!md ? (
          <>
            <Box component="ul" className={styles.bleed}>
              {renderRows(true)}
            </Box>
            {footerRow && footerRow.length > 0 && (
              <Box
                component="dl"
                dataTestId={styles.footerRowTestId}
                className={`${styles.pairs} ${styles.bleed}`}
                paddingX={2}
                paddingY={2}
                borderBottomWidth="standard"
                borderColor="blue200"
              >
                <dt data-column-index={0}>
                  <Text as="span" variant="medium">
                    {formatText(footerRow[0], application, formatMessage)}
                  </Text>
                </dt>
                <dd data-column-index={footerRow.length - 1}>
                  <Text as="span" variant="medium" fontWeight="semiBold">
                    {formatText(
                      footerRow[footerRow.length - 1],
                      application,
                      formatMessage,
                    )}
                  </Text>
                </dd>
              </Box>
            )}
          </>
        ) : (
          <T.Table>
            <T.Head>
              <T.Row>
                {leadingColumn(
                  <T.HeadData style={styles.checkboxColumnStyle}>
                    <Checkbox
                      id={`${fieldId}-select-all`}
                      ariaLabel={formatMessage(
                        coreMessages.interactiveTableSelectAll,
                      )}
                      checked={allSelected}
                      onChange={toggleAll}
                    />
                  </T.HeadData>,
                )}
                {header.map((headerCell, index) => {
                  const isColumnConfig = isHeaderColumnConfig(headerCell)
                  const label = isColumnConfig ? headerCell.label : headerCell
                  const width = isColumnConfig ? headerCell.width : undefined
                  const tooltip = isColumnConfig
                    ? headerCell.tooltip
                    : undefined
                  const text = labels[index]

                  return (
                    <T.HeadData
                      key={`${label}-${index}`}
                      data-column-index={index}
                      style={
                        width
                          ? { width }
                          : hasInputColumn && index === header.length - 1
                          ? styles.inputColumnHeaderStyle
                          : undefined
                      }
                    >
                      {tooltip ? (
                        <HoverTooltip
                          text={formatText(tooltip, application, formatMessage)}
                        >
                          <span>{text}</span>
                        </HoverTooltip>
                      ) : (
                        text
                      )}
                    </T.HeadData>
                  )
                })}
              </T.Row>
            </T.Head>
            <T.Body>
              {renderRows(false)}
              {footerRow && (
                <T.Row dataTestId={styles.footerRowTestId}>
                  {leadingColumn(fillerCell('footer-checkbox-column'))}
                  {footerRow.map((cell, cellIndex) => (
                    <T.Data
                      key={`footer-cell-${cellIndex}`}
                      data-column-index={cellIndex}
                      text={{
                        variant: 'medium',
                        fontWeight:
                          cellIndex === footerRow.length - 1
                            ? 'semiBold'
                            : undefined,
                      }}
                    >
                      {formatText(cell, application, formatMessage)}
                    </T.Data>
                  ))}
                  {trailingColumn(fillerCell('footer-input-column'))}
                </T.Row>
              )}
            </T.Body>
          </T.Table>
        )}
      </Box>
    </Box>
  )
}
