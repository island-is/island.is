import React, { FC } from 'react'
import {
  Box,
  GridColumn,
  GridRow,
  Icon,
  Text,
  Tooltip,
} from '@island.is/island-ui/core'
import { getErrorViaPath } from '@island.is/application/core'
import { InputController } from '@island.is/shared/form-fields'
import { useLocale } from '@island.is/localization'
import { FieldErrors } from 'react-hook-form'
import { applicationMessages as m, monthMessages } from '../lib/messages'
import { Amounts, OvernightStayDateRange } from '../lib/types'
import { getDateRangeKey, getVisitPeriod } from '../utils'
import * as styles from './styles.css'

/**
 * A read-only period. `note` goes on the label line, so the period itself stays
 * on one line and the cell keeps the height of the amount input next to it.
 */
const PeriodCell: FC<{ value: string; note?: string }> = ({ value, note }) => {
  const { formatMessage } = useLocale()

  return (
    <Box className={styles.readOnlyInput}>
      <Text variant="eyebrow" color="blue400">
        {formatMessage(m.pricingPeriodLabel)}
        {note && ` ${note}`}
      </Text>
      <Box display="flex" alignItems="center" justifyContent="spaceBetween">
        <Text variant="medium" fontWeight="semiBold">
          {value}
        </Text>
        <Icon icon="calendar" type="outline" color="blue400" />
      </Box>
    </Box>
  )
}

interface MonthlyAmountRowsProps {
  months: Array<{ monthIndex: number; numberOfNights: number }>
  monthsCrossingBoundaries: Set<number>
  amounts: Amounts
  errors: FieldErrors
}

/** One amount input per month that has nights. */
export const MonthlyAmountRows: FC<MonthlyAmountRowsProps> = ({
  months,
  monthsCrossingBoundaries,
  amounts,
  errors,
}) => {
  const { formatMessage } = useLocale()
  const currency = formatMessage(m.pricingCurrency)

  return (
    <>
      {months.map(({ monthIndex, numberOfNights }) => {
        const name = `pricing.monthlyAmounts.month${monthIndex}`

        return (
          <GridRow key={monthIndex} rowGap={2}>
            <GridColumn span={['12/12', '4/12']}>
              <PeriodCell value={formatMessage(monthMessages[monthIndex])} />
            </GridColumn>
            <GridColumn span={['12/12', '3/12']}>
              <Box className={styles.readOnlyInput}>
                <Box display="flex" alignItems="center">
                  <Text variant="eyebrow" color="blue400">
                    {formatMessage(m.pricingNightsLabel)}
                  </Text>
                  {monthsCrossingBoundaries.has(monthIndex) && (
                    <Box marginLeft={1} display="flex">
                      <Tooltip
                        placement="top"
                        text={formatMessage(m.pricingMonthBoundaryTooltip)}
                      />
                    </Box>
                  )}
                </Box>
                <Text variant="medium" fontWeight="semiBold">
                  {numberOfNights}
                </Text>
              </Box>
            </GridColumn>
            <GridColumn span={['12/12', '5/12']}>
              <InputController
                id={name}
                name={name}
                label={formatMessage(m.pricingAmountLabel)}
                ariaLabel={formatMessage(m.pricingAmountAriaLabel, {
                  period: formatMessage(monthMessages[monthIndex]),
                })}
                backgroundColor="blue"
                placeholder={currency}
                type="number"
                thousandSeparator
                decimalScale={0}
                suffix={` ${currency}`}
                rightAlign
                size="sm"
                required
                error={getErrorViaPath(errors, name)}
                defaultValue={amounts[`month${monthIndex}`]?.toString() ?? ''}
              />
            </GridColumn>
          </GridRow>
        )
      })}
    </>
  )
}

interface PerVisitAmountRowsProps {
  visits: OvernightStayDateRange[]
  amounts: Amounts
  errors: FieldErrors
}

/** One amount input per visit selected in the calendar. */
export const PerVisitAmountRows: FC<PerVisitAmountRowsProps> = ({
  visits,
  amounts,
  errors,
}) => {
  const { formatMessage } = useLocale()
  const currency = formatMessage(m.pricingCurrency)

  return (
    <>
      {visits.map((range) => {
        const rangeKey = getDateRangeKey(range)
        const { period, includesNewYearsEve } = getVisitPeriod(range)
        const name = `pricing.perVisitAmounts.${rangeKey}`

        return (
          <GridRow key={rangeKey} rowGap={2}>
            <GridColumn span={['12/12', '6/12']}>
              <PeriodCell
                value={period}
                note={
                  includesNewYearsEve
                    ? formatMessage(m.pricingIncludesNewYearsEve)
                    : undefined
                }
              />
            </GridColumn>
            <GridColumn span={['12/12', '6/12']}>
              <InputController
                id={name}
                name={name}
                label={formatMessage(m.pricingAmountLabel)}
                ariaLabel={formatMessage(m.pricingAmountAriaLabel, { period })}
                backgroundColor="blue"
                placeholder={currency}
                type="number"
                thousandSeparator
                decimalScale={0}
                suffix={` ${currency}`}
                allowNegative={false}
                rightAlign
                size="sm"
                required
                error={getErrorViaPath(errors, name)}
                defaultValue={amounts[rangeKey]?.toString() ?? ''}
              />
            </GridColumn>
          </GridRow>
        )
      })}
    </>
  )
}
