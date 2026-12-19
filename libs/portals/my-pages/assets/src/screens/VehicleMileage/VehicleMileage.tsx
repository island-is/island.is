import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useParams } from 'react-router-dom'
import format from 'date-fns/format'

import { VehicleMileageDetail } from '@island.is/api/schema'
import {
  Box,
  Button,
  GridColumn,
  GridContainer,
  GridRow,
  SkeletonLoader,
  Stack,
  Tabs,
  Text,
  toast,
} from '@island.is/island-ui/core'
import { helperStyles } from '@island.is/island-ui/theme'
import { useLocale, useNamespaces } from '@island.is/localization'
import {
  createColumnHelper,
  FootNote,
  icelandLocalTime,
  IntroHeader,
  m,
  PortalTable,
  SAMGONGUSTOFA_SLUG,
  SimpleBarChart,
} from '@island.is/portals/my-pages/core'
import { Features, useFeatureFlagClient } from '@island.is/react/feature-flags'
import { InputController } from '@island.is/shared/form-fields'

import VehicleCO2 from '../../components/VehicleCO2'
import { vehicleMessage as messages } from '../../lib/messages'
import { displayWithUnit } from '../../utils/displayWithUnit'
import { isReadDateToday } from '../../utils/readDate'
import {
  useGetCo2Query,
  useGetUsersMileageQuery,
  usePostVehicleMileageMutation,
  usePutVehicleMileageMutation,
} from './VehicleDetail.generated'
import VehicleMileageFee from './VehicleMileageFee'
import * as styles from './VehicleMileage.css'

const ORIGIN_CODE = 'ISLAND.IS'
const mileageColumnHelper = createColumnHelper<VehicleMileageDetail>()

type UseParams = {
  id: string
}

interface FormData {
  odometerStatus: number
}

interface ChartProps {
  date: string
  mileage: number
}

const VehicleMileage = () => {
  useNamespaces('sp.vehicles')
  const { formatMessage } = useLocale()
  const { id } = useParams() as UseParams
  const inputRef = useRef<HTMLInputElement>(null)
  const statusRef = useRef<HTMLElement>(null)
  const {
    control,
    handleSubmit,
    formState: { errors },
    reset,
    setError,
  } = useForm<FormData>()

  const { data: co2 } = useGetCo2Query({
    variables: {
      input: {
        page: 1,
        pageSize: 1,
        includeNextMainInspectionDate: false,
        filterOnlyVehiclesUserCanRegisterMileage: true,
        query: id,
      },
    },
  })

  const [showChart, setShowChart] = useState<boolean>(false)
  const [showMileageFee, setShowMileageFee] = useState<boolean>(false)
  const [focusStatus, setFocusStatus] = useState(false)
  const featureFlagClient = useFeatureFlagClient()
  useEffect(() => {
    const isFlagEnabled = async () => {
      const ffEnabled = await featureFlagClient.getValue(
        Features.isServicePortalVehicleBulkMileageSubdataPageEnabled,
        false,
      )
      if (ffEnabled) {
        setShowChart(ffEnabled as boolean)
      }
      const mileageFeeEnabled = await featureFlagClient.getValue(
        Features.isServicePortalVehicleMileageFeePageEnabled,
        false,
      )
      if (mileageFeeEnabled) {
        setShowMileageFee(mileageFeeEnabled as boolean)
      }
    }
    isFlagEnabled()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!focusStatus) return
    statusRef.current?.focus()
    setFocusStatus(false)
  }, [focusStatus])

  const clearAll = async () => {
    // Clear form, state and errors on success.
    reset()
    toast.success(formatMessage(messages.postSuccess))
    const refetched = await refetch().catch(() => undefined)
    if (refetched) setFocusStatus(true)
  }

  // InputController doesn't attach RHF's field.ref, so RHF can't focus the field itself.
  const handleInvalidForm = () => {
    setTimeout(() => inputRef.current?.focus())
  }

  const handleServerError = () => {
    toast.error(formatMessage(m.errorTitle))
    setError('odometerStatus', {
      type: 'server',
      message: formatMessage(m.somethingWrong),
    })
    setTimeout(() => inputRef.current?.focus())
  }

  const handleSubmitForm = async (submitData: FormData) => {
    if (isFormEditable) {
      if (details?.[0]?.internalId) {
        putAction({
          variables: {
            input: {
              internalId: parseInt(details[0].internalId),
              permno: id,
              mileageNumber: Number(submitData.odometerStatus),
            },
          },
        })
      } else {
        toast.error(formatMessage(m.errorTitle))
      }
    } else {
      postAction({
        variables: {
          input: {
            permno: id,
            originCode: ORIGIN_CODE,
            mileageNumber: Number(submitData.odometerStatus),
          },
        },
      })
    }
  }

  const { data, loading, error, refetch } = useGetUsersMileageQuery({
    variables: { input: { permno: id } },
  })

  const [putAction, { loading: putActionLoading }] =
    usePutVehicleMileageMutation({
      onError: handleServerError,
      onCompleted: () => {
        clearAll()
      },
    })

  const [postAction, { loading: postActionLoading, data: updateData }] =
    usePostVehicleMileageMutation({
      onError: handleServerError,
      onCompleted: () => {
        clearAll()
      },
    })

  const hasMilesOdometer =
    co2?.vehiclesListV3?.vehicleList?.[0]?.hasMilesOdometer
  const unit: 'mi' | 'km' = hasMilesOdometer ? 'mi' : 'km'
  const mileageColumns = [
    mileageColumnHelper.accessor('readDate', {
      header: formatMessage(m.date),
      cell: ({ getValue }) => (getValue() ? icelandLocalTime(getValue()) : ''),
      enableSorting: false,
    }),
    mileageColumnHelper.accessor('originCode', {
      header: formatMessage(messages.vehicleMileageRegistration),
      enableSorting: false,
    }),
    mileageColumnHelper.accessor('mileageNumber', {
      header: formatMessage(messages.odometer),
      cell: ({ getValue }) => displayWithUnit(getValue(), unit, true),
      meta: { align: 'right' },
      enableSorting: false,
    }),
  ]

  const details = data?.vehicleMileageDetails?.data
  const hasData = details && details?.length > 0
  const isFormEditable = data?.vehicleMileageDetails?.editing
  const canRegisterMileage = data?.vehicleMileageDetails?.canRegisterMileage

  const actionLoading = putActionLoading || postActionLoading
  const hasUserPostAccess =
    data?.vehicleMileageDetails?.canUserRegisterVehicleMileage
  const inputDisabled =
    (!isFormEditable && !canRegisterMileage) || !hasUserPostAccess

  const parseChartData = (
    data: Array<VehicleMileageDetail>,
  ): Array<Record<string, number | string>> => {
    const filteredData = data?.reduce<Record<string, ChartProps>>(
      (acc, current) => {
        if (
          !current.mileageNumber ||
          !current.readDate ||
          !current.originCode
        ) {
          return acc
        }

        const currentDate = new Date(current.readDate).toISOString()
        //01.01.1993-ISLAND.IS
        const mashedKey = currentDate + '-' + current.originCode
        //If the "mashed" key isn't in the key array, add it.
        if (!Object.keys(acc).includes(mashedKey)) {
          acc[mashedKey] = { date: currentDate, mileage: current.mileageNumber }
        }
        return acc
      },
      {},
    )

    if (!filteredData) {
      return []
    }

    return Object.values(filteredData)
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
      .map((item) => ({
        date: format(new Date(item.date), 'dd.MM.yyyy'),
        mileage: item.mileage,
      }))
  }

  const co2Card = (
    <VehicleCO2 co2={co2?.vehiclesListV3?.vehicleList?.[0]?.co2 ?? '0'} />
  )

  const mileageHistory = (
    <>
      {loading && (
        <Box marginTop={2}>
          <SkeletonLoader
            space={2}
            repeat={4}
            display="block"
            width="full"
            height={35}
          />
        </Box>
      )}
      {!loading && !error && hasData && (
        <>
          <GridContainer>
            <GridRow marginBottom={2}>
              <GridColumn span="1/1">
                <Text as="h2" variant="h5">
                  {formatMessage(m.overview)}
                </Text>
              </GridColumn>
            </GridRow>
            <GridRow>
              <GridColumn span="1/1">
                <PortalTable
                  columns={mileageColumns}
                  data={details ?? []}
                  emptyMessage=""
                  mobileTitleKey="readDate"
                />
              </GridColumn>
            </GridRow>
          </GridContainer>
          {showChart && (
            <Box width="full">
              <SimpleBarChart
                data={parseChartData(details)}
                datakeys={['date', 'mileage']}
                bars={[
                  {
                    datakey: 'mileage',
                  },
                ]}
                xAxis={{
                  datakey: 'date',
                }}
                yAxis={{
                  datakey: 'mileage',
                  label: unit === 'mi' ? 'Mi.' : 'Km.',
                }}
                tooltip={{
                  labels: {
                    mileage: formatMessage(messages.odometer),
                  },
                }}
              />
            </Box>
          )}
        </>
      )}
    </>
  )

  return (
    <>
      <Box marginBottom={[2, 2, 6]}>
        <IntroHeader
          title={m.vehicleMileage}
          introComponent={
            <Text>
              {formatMessage(messages.vehicleMileageIntro, {
                href: (str: React.ReactNode) => (
                  <span key="mileage-ext-link">
                    <a
                      href={formatMessage(messages.mileageExtLink)}
                      target="_blank"
                      rel="noreferrer"
                      className={styles.link}
                    >
                      {str}
                      <span className={helperStyles.srOnly}>
                        {` (${formatMessage(m.notificationOpensInNewTab)})`}
                      </span>
                    </a>
                  </span>
                ),
              })}
            </Text>
          }
          serviceProviderSlug={SAMGONGUSTOFA_SLUG}
          serviceProviderTooltip={formatMessage(m.vehiclesTooltip)}
        />
        <Stack space={6}>
          <form onSubmit={handleSubmit(handleSubmitForm, handleInvalidForm)}>
            <GridContainer>
              <GridRow marginBottom={2}>
                {loading ? (
                  <GridColumn span={['8/8', '8/8', '8/8', '5/8']}>
                    <SkeletonLoader display="block" width={220} height={30} />
                  </GridColumn>
                ) : (
                  <GridColumn span={['8/8', '8/8', '8/8', '5/8']}>
                    <Box ref={statusRef} tabIndex={-1}>
                      {hasUserPostAccess ? (
                        isFormEditable ? (
                          <>
                            <Text as="h2" variant="h5">
                              {formatMessage(messages.mileageSuccessFormTitle)}
                            </Text>
                            <Text variant="default" paddingTop={1}>
                              {formatMessage(messages.mileageSuccessFormText, {
                                date: icelandLocalTime(
                                  updateData?.vehicleMileagePost?.readDate ??
                                    details?.[0].readDate ??
                                    undefined,
                                ),
                              })}
                            </Text>
                          </>
                        ) : canRegisterMileage === true ? (
                          <Text as="h2" variant="h5">
                            {formatMessage(messages.vehicleMileageInputTitle)}
                          </Text>
                        ) : (
                          <Text as="h2" variant="h5">
                            {formatMessage(messages.mileageAlreadyRegistered)}
                          </Text>
                        )
                      ) : (
                        <Text as="h2" variant="h5">
                          {formatMessage(messages.mileageYouAreNotAllowed)}
                        </Text>
                      )}
                    </Box>
                  </GridColumn>
                )}
              </GridRow>
              <GridRow
                alignItems="flexStart"
                rowGap={[1, 1, 2, 2, 'smallGutter']}
              >
                <GridColumn span={['1/1', '7/9', '6/9', '5/9', '3/9']}>
                  <InputController
                    control={control}
                    id="odometerStatus"
                    name="odometerStatus"
                    required
                    type="number"
                    suffix={' ' + unit}
                    thousandSeparator
                    decimalScale={0}
                    backgroundColor="blue"
                    size="xs"
                    maxLength={12}
                    error={errors.odometerStatus?.message}
                    disabled={inputDisabled}
                    defaultValue={''}
                    ref={inputRef}
                    inputMode="numeric"
                    rules={{
                      validate: {
                        value: (value: number) => {
                          // Input number must be higher than the highest known mileage registration value

                          if (details) {
                            // If we're in editing mode, we want to find the highest confirmed registered number, ignoring all Island.is registrations from today.
                            const confirmedRegistrations = details.filter(
                              (item) => {
                                if (item.readDate) {
                                  const isIslandIsReadingToday =
                                    item.originCode === ORIGIN_CODE &&
                                    isReadDateToday(new Date(item.readDate))
                                  return !isIslandIsReadingToday
                                }
                                return true
                              },
                            )

                            const detailArray = isFormEditable
                              ? confirmedRegistrations
                              : [...details]

                            const latestRegistration =
                              detailArray?.[0]?.mileageNumber ?? 0

                            if (latestRegistration > value) {
                              return formatMessage(
                                messages.mileageInputTooLowValue,
                                {
                                  value: displayWithUnit(
                                    latestRegistration,
                                    unit,
                                    true,
                                  ),
                                },
                              )
                            }
                          }
                        },
                      },
                      required: {
                        value: true,
                        message: formatMessage(messages.mileageInputMinLength),
                      },
                      minLength: {
                        value: 1,
                        message: formatMessage(messages.mileageInputMinLength),
                      },
                    }}
                    label={formatMessage(messages.vehicleMileageInputLabel)}
                    placeholder={formatMessage(
                      messages.vehicleMileageInputPlaceholder,
                    )}
                  />
                </GridColumn>
                <GridColumn
                  span={['1/1', '7/9', '6/9', '5/9', '2/9']}
                  offset="0"
                  paddingBottom={[1, 1, 2, 0, 0]}
                  paddingTop="smallGutter"
                >
                  <Box
                    display="flex"
                    alignItems="center"
                    textAlign="center"
                    height="full"
                    paddingTop={'p5'}
                  >
                    <Button
                      variant="primary"
                      size="small"
                      fluid
                      type="submit"
                      loading={actionLoading || loading}
                      disabled={inputDisabled}
                    >
                      {formatMessage(isFormEditable ? m.update : m.register)}
                    </Button>
                  </Box>
                </GridColumn>
              </GridRow>
            </GridContainer>
          </form>
          {showMileageFee ? (
            <Tabs
              label={formatMessage(messages.mileageTabsLabel)}
              tabs={[
                {
                  id: 'mileage-history',
                  label: formatMessage(messages.mileageHistoryTab),
                  content: (
                    <Box marginTop={6}>
                      {mileageHistory}
                      {co2Card}
                    </Box>
                  ),
                },
                {
                  id: 'mileage-fee',
                  label: formatMessage(messages.mileageFeeTab),
                  content: <VehicleMileageFee permno={id} />,
                },
              ]}
              contentBackground="transparent"
              selected="mileage-history"
              onlyRenderSelectedTab
              size="xs"
            />
          ) : (
            mileageHistory
          )}
        </Stack>
        {!showMileageFee && co2Card}
      </Box>

      <FootNote
        serviceProviderSlug={SAMGONGUSTOFA_SLUG}
        notes={[{ text: formatMessage(messages.infoNote) }]}
      />
    </>
  )
}

export default VehicleMileage
