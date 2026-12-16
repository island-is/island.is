import cn from 'classnames'
import addDays from 'date-fns/addDays'
import format from 'date-fns/format'
import max from 'date-fns/max'
import startOfDay from 'date-fns/startOfDay'

import {
  Box,
  Checkbox,
  DatePicker,
  Table as T,
  Tag,
  Text,
  VisuallyHidden,
} from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'

import { m } from '../../lib/messages'
import * as styles from '../modals/Modals.css'
import * as tableStyles from './ExtensionScopesTable.css'

export type ExtensionScopeRow = {
  name: string
  displayName: string
  domainDisplayName?: string | null
  organisationLogoUrl?: string | null
  description?: string | null
  validTo?: string | Date | null
  newValidTo?: Date | null
  requiresConfirmation?: boolean
  disabled?: boolean
}

const formatDate = (date?: string | Date | null) =>
  date ? format(new Date(date), 'dd.MM.yyyy') : '-'

/** A new end date has to be later than both today and the current one. */
const minNewValidTo = (validTo?: string | Date | null) =>
  addDays(
    max([startOfDay(new Date()), validTo ? new Date(validTo) : new Date(0)]),
    1,
  )

export const ExtensionScopesTable = ({
  rows,
  selected,
  onToggle,
  onChangeNewValidTo,
  readOnly = false,
}: {
  rows: ExtensionScopeRow[]
  selected?: Record<string, boolean>
  onToggle?: (name: string) => void
  /** Shows a per-scope "new end date" column, editable unless read only. */
  onChangeNewValidTo?: (name: string, date: Date) => void
  readOnly?: boolean
}) => {
  const { formatMessage, lang } = useLocale()
  const showNewValidTo = rows.some((row) => row.newValidTo !== undefined)

  const headers = [
    ...(readOnly ? [] : [m.reviewScopeSelect]),
    m.headerDomain,
    m.reviewScopeRettindi,
    m.reviewScopeDescription,
    m.headerValidUntil,
    ...(showNewValidTo ? [m.headerNewValidTo] : []),
  ]

  return (
    <div className={cn(styles.reviewScopesTable, tableStyles.table)}>
      <T.Table>
        <T.Head>
          <T.Row>
            {headers.map((header) => (
              <T.HeadData key={header.id}>
                <Text variant="medium" fontWeight="semiBold">
                  {formatMessage(header)}
                </Text>
              </T.HeadData>
            ))}
          </T.Row>
        </T.Head>
        <T.Body>
          {rows.map((row) => (
            <T.Row key={row.name}>
              {!readOnly && (
                <T.Data>
                  <Checkbox
                    name={`extend-${row.name}`}
                    label={<VisuallyHidden>{row.displayName}</VisuallyHidden>}
                    disabled={row.disabled}
                    checked={!!selected?.[row.name] && !row.disabled}
                    onChange={() => onToggle?.(row.name)}
                  />
                </T.Data>
              )}
              <T.Data>
                <Box display="flex" alignItems="center" columnGap={1}>
                  {row.organisationLogoUrl && (
                    <img
                      src={row.organisationLogoUrl}
                      alt=""
                      width={32}
                      height={32}
                    />
                  )}
                  <Text variant="medium">{row.domainDisplayName}</Text>
                </Box>
              </T.Data>
              <T.Data>
                <Box display="flex" flexDirection="column" rowGap={1}>
                  <Text variant="medium">{row.displayName}</Text>
                  {row.requiresConfirmation && (
                    <Box>
                      <Tag variant="red" disabled>
                        {formatMessage(m.sensitiveScopeTag)}
                      </Tag>
                    </Box>
                  )}
                </Box>
              </T.Data>
              <T.Data>
                <Text variant="medium">{row.description}</Text>
              </T.Data>
              <T.Data>
                <Text variant="medium">{formatDate(row.validTo)}</Text>
              </T.Data>
              {showNewValidTo && (
                <T.Data style={{ minWidth: 184 }}>
                  {readOnly || !onChangeNewValidTo ? (
                    <Text variant="medium" fontWeight="semiBold">
                      {formatDate(row.newValidTo)}
                    </Text>
                  ) : (
                    <DatePicker
                      name={`new-valid-to-${row.name}`}
                      locale={lang}
                      placeholderText={formatMessage(m.headerNewValidTo)}
                      minDate={minNewValidTo(row.validTo)}
                      selected={row.newValidTo ?? undefined}
                      handleChange={(date) =>
                        onChangeNewValidTo(row.name, date)
                      }
                      size="xs"
                      backgroundColor="blue"
                      detachedCalendar
                    />
                  )}
                </T.Data>
              )}
            </T.Row>
          ))}
        </T.Body>
      </T.Table>
    </div>
  )
}
