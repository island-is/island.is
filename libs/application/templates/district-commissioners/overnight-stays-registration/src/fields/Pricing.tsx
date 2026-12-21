import React, { FC, useState } from 'react'
import {
  AlertMessage,
  Box,
  Bullet,
  BulletList,
  Button,
  GridColumn,
  GridRow,
  RadioButton,
  Text,
} from '@island.is/island-ui/core'
import { FieldBaseProps } from '@island.is/application/types'
import { useLocale } from '@island.is/localization'
import { Controller, useFormContext } from 'react-hook-form'
import { applicationMessages as m, monthMessages } from '../lib/messages'
import { PricingMethod } from '../lib/types'
import { coversNewYearsEve } from '../utils'
import { PricingMethodModal } from './PricingMethodModal'
import { MonthlyAmountRows, PerVisitAmountRows } from './PricingRows'
import { usePricingState } from './usePricingState'
import * as styles from './styles.css'

export const Pricing: FC<FieldBaseProps> = () => {
  const { formatMessage } = useLocale()
  const { formState } = useFormContext()
  const { errors } = formState
  const [pendingPricingMethod, setPendingPricingMethod] =
    useState<PricingMethod>('monthly')
  const [pricingModalVisible, setPricingModalVisible] = useState(false)
  const {
    year,
    noOvernightStays,
    pricingMethod,
    selectedVisits,
    selectedMonths,
    monthBoundaryPairs,
    monthsCrossingBoundaries,
    monthlyAmounts,
    perVisitAmounts,
    hasMonthlyAmounts,
    hasPerVisitAmounts,
    changePricingMethod,
    convertVisitsToMonthlyAmounts,
  } = usePricingState()
  const hasMonthBoundaries = monthBoundaryPairs.length > 0
  const includesNewYearsEve = coversNewYearsEve(selectedVisits, year)

  const monthBoundaryLabels = monthBoundaryPairs.map(([from, to]) =>
    [from, to]
      .map((monthIndex) =>
        formatMessage(monthMessages[monthIndex]).toLocaleLowerCase('is-IS'),
      )
      .join('/'),
  )
  const formattedMonthBoundaries =
    monthBoundaryLabels.length > 1
      ? formatMessage(m.pricingNoticePeriodsList, {
          previous: monthBoundaryLabels.slice(0, -1).join(', '),
          last: monthBoundaryLabels[monthBoundaryLabels.length - 1],
        })
      : monthBoundaryLabels.join('')

  const renderPricingOption = (
    method: PricingMethod,
    label: string,
    requiresConfirmation: boolean,
  ) => {
    return (
      <RadioButton
        id={`pricing-method-${method}`}
        name="pricing.method"
        value={method}
        label={label}
        checked={pricingMethod === method}
        large
        backgroundColor="blue"
        onChange={() => {
          if (requiresConfirmation) {
            setPendingPricingMethod(method)
            setPricingModalVisible(true)
          } else {
            changePricingMethod(method)
          }
        }}
      />
    )
  }

  if (noOvernightStays) {
    return <Text>{formatMessage(m.pricingNoStays, { year })}</Text>
  }

  if (selectedMonths.length === 0) {
    return <Text>{formatMessage(m.pricingSelectDatesFirst)}</Text>
  }

  return (
    <Box>
      <Text variant="h4" marginBottom={1}>
        {formatMessage(m.pricingTitle, { year })}
      </Text>
      <Text variant="small" marginBottom={3}>
        {formatMessage(m.pricingDescription)}
      </Text>
      <Controller
        name="pricing.method"
        defaultValue="monthly"
        render={() => (
          <GridRow>
            <GridColumn span={['1/1', '1/2']} paddingBottom={3}>
              {renderPricingOption(
                'monthly',
                formatMessage(m.monthlyPricingOption),
                pricingMethod === 'perVisit' && hasPerVisitAmounts,
              )}
            </GridColumn>
            <GridColumn span={['1/1', '1/2']} paddingBottom={3}>
              {renderPricingOption(
                'perVisit',
                formatMessage(m.perVisitPricingOption),
                pricingMethod === 'monthly' && hasMonthlyAmounts,
              )}
            </GridColumn>
          </GridRow>
        )}
      />
      {(hasMonthBoundaries || includesNewYearsEve) && (
        <Box marginBottom={4}>
          <AlertMessage
            type="warning"
            title={formatMessage(m.pricingNoticeTitle)}
            message={
              <BulletList color="yellow600" space={2}>
                {hasMonthBoundaries && (
                  <Bullet variant="small">
                    {pricingMethod === 'monthly' ? (
                      <>
                        {formatMessage(m.pricingNoticeMessage)}{' '}
                        {formatMessage(m.pricingNoticePeriods, {
                          periods: (
                            <Text
                              as="span"
                              variant="small"
                              fontWeight="semiBold"
                            >
                              {formattedMonthBoundaries}
                            </Text>
                          ),
                        })}
                      </>
                    ) : (
                      formatMessage(m.pricingPerVisitSplitMessage)
                    )}
                  </Bullet>
                )}
                {includesNewYearsEve && (
                  <>
                    <Bullet variant="small">
                      {formatMessage(m.pricingNewYearsEveNotice, {
                        year,
                        nextYear: year + 1,
                      })}
                    </Bullet>
                    <Bullet variant="small">
                      {formatMessage(m.newYearsRegistrationNotice)}
                    </Bullet>
                  </>
                )}
              </BulletList>
            }
          />
        </Box>
      )}
      {pricingMethod === 'monthly' && hasPerVisitAmounts && (
        <Box marginBottom={4}>
          <AlertMessage
            type="info"
            title={formatMessage(m.pricingPrefillTitle)}
            message={
              <Box>
                <Text variant="small">
                  {formatMessage(m.pricingPrefillMessage)}
                </Text>
                <Box marginTop={2}>
                  <Button
                    variant="text"
                    size="small"
                    icon="arrowForward"
                    onClick={convertVisitsToMonthlyAmounts}
                  >
                    {formatMessage(m.pricingConvertButton)}
                  </Button>
                </Box>
              </Box>
            }
          />
        </Box>
      )}
      <Box className={styles.pricingRows}>
        {pricingMethod === 'monthly' ? (
          <MonthlyAmountRows
            months={selectedMonths}
            monthsCrossingBoundaries={monthsCrossingBoundaries}
            amounts={monthlyAmounts}
            errors={errors}
          />
        ) : (
          <PerVisitAmountRows
            visits={selectedVisits}
            amounts={perVisitAmounts}
            errors={errors}
          />
        )}
      </Box>
      <PricingMethodModal
        isVisible={pricingModalVisible}
        onVisibilityChange={setPricingModalVisible}
        pendingMethod={pendingPricingMethod}
        onConfirm={() => changePricingMethod(pendingPricingMethod)}
      />
    </Box>
  )
}
