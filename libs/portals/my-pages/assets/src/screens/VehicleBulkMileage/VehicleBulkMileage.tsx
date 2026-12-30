import {
  Stack,
  Box,
  Pagination,
  Text,
  Input,
  GridColumn,
  GridRow,
} from '@island.is/island-ui/core'
import { helperStyles } from '@island.is/island-ui/theme'
import debounce from 'lodash/debounce'
import { debounceTime } from '@island.is/shared/constants'
import { useLocale, useNamespaces } from '@island.is/localization'
import {
  m,
  SAMGONGUSTOFA_SLUG,
  LinkButton,
  IntroWrapper,
} from '@island.is/portals/my-pages/core'
import { vehicleMessage as messages, vehicleMessage } from '../../lib/messages'
import * as styles from './VehicleBulkMileage.css'
import { useEffect, useState, useMemo, useCallback } from 'react'
import { VehicleType } from './types'
import { FormProvider, useForm } from 'react-hook-form'
import { useVehiclesListLazyQuery } from './VehicleBulkMileage.generated'
import { isDefined } from '@island.is/shared/utils'
import { AssetsPaths } from '../../lib/paths'
import { Problem } from '@island.is/react-spa/shared'
import { useLoaderData } from 'react-router-dom'
import VehicleBulkMileageMobileTable from './VehicleBulkMileageMobile/VehicleBulkMileageMobileTable'

interface FormData {
  [key: string]: number
}

const VehicleBulkMileage = () => {
  useNamespaces('sp.vehicles')
  const isAllowedBulkMileageUpload: boolean = useLoaderData() as boolean
  const { formatMessage } = useLocale()
  const [vehicles, setVehicles] = useState<Array<VehicleType>>([])
  const [page, setPage] = useState<number>(1)
  const [totalPages, setTotalPages] = useState<number>(1)
  const [search, setSearch] = useState<string>()
  const [vehicleListQuery, { data, loading, error, refetch }] =
    useVehiclesListLazyQuery()

  useEffect(() => {
    if (!data) return

    const vehicles: Array<VehicleType> =
      data?.vehiclesListV3?.vehicleList
        ?.map((v) => {
          if (!v.make) {
            return null
          }

          const lastMileageRegistration =
            v.mileageDetails?.lastMileageRegistration &&
            v.mileageDetails.lastMileageRegistration.date &&
            v.mileageDetails.lastMileageRegistration.mileage &&
            v.mileageDetails.lastMileageRegistration.originCode
              ? {
                  date: new Date(v.mileageDetails.lastMileageRegistration.date),
                  mileage: v.mileageDetails.lastMileageRegistration.mileage,
                  origin: v.mileageDetails.lastMileageRegistration.originCode,
                  internalId:
                    v.mileageDetails.lastMileageRegistration.internalId ??
                    undefined,
                }
              : undefined

          return {
            vehicleId: v.vehicleId,
            vehicleType: v.make,
            lastMileageRegistration,
            hasMilesOdometer: v.hasMilesOdometer ?? undefined,
            co2: v.co2 ?? undefined,
          }
        })
        .filter(isDefined) ?? []
    setVehicles(vehicles)
    setTotalPages(data?.vehiclesListV3?.totalPages || 1)
  }, [data])

  const onMileageUpdate = useCallback(() => {
    refetch({
      input: {
        page,
        pageSize: 10,
        query: search ?? undefined,
        filterOnlyVehiclesUserCanRegisterMileage: true,
        includeNextMainInspectionDate: false,
      },
    })
  }, [refetch, page, search])

  const debouncedQuery = useMemo(() => {
    return debounce(() => {
      vehicleListQuery({
        variables: {
          input: {
            page,
            pageSize: 10,
            query: search ?? undefined,
            filterOnlyVehiclesUserCanRegisterMileage: true,
            includeNextMainInspectionDate: false,
          },
        },
      })
    }, debounceTime.search)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, page])

  useEffect(() => {
    debouncedQuery()
    return () => {
      debouncedQuery.cancel()
    }
  }, [debouncedQuery])

  const methods = useForm<FormData>()

  const buttons = [
    <LinkButton
      key="finance"
      to={AssetsPaths.LinkFinanceTransactionVehicleMileage}
      text={formatMessage(vehicleMessage.financeMileageLink)}
      icon="arrowForward"
      variant="utility"
      colorScheme="white"
    />,
  ]

  return (
    <Stack space={2}>
      <FormProvider {...methods}>
        <IntroWrapper
          title={m.vehiclesBulkMileage}
          introComponent={
            <Text>
              {formatMessage(messages.vehicleMileageIntro, {
                href: (str: React.ReactNode) => (
                  <span>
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
          serviceProvider={{
            slug: SAMGONGUSTOFA_SLUG,
            tooltip: formatMessage(m.vehiclesTooltip),
          }}
          buttonGroup={{
            actions: isAllowedBulkMileageUpload
              ? [
                  ...buttons,
                  <LinkButton
                    key="upload"
                    to={AssetsPaths.AssetsVehiclesBulkMileageUpload}
                    text={formatMessage(vehicleMessage.bulkPostMileage)}
                    icon="upload"
                    variant="utility"
                  />,
                  <LinkButton
                    key="overview"
                    to={AssetsPaths.AssetsVehiclesBulkMileageJobOverview}
                    text={formatMessage(vehicleMessage.jobOverview)}
                    icon="receipt"
                    variant="utility"
                  />,
                ]
              : buttons,
          }}
        >
          {isAllowedBulkMileageUpload && (
            <Box marginBottom={2}>
              <GridRow>
                <GridColumn span={['12/12', '12/12', '5/12', '5/12', '4/12']}>
                  <Input
                    icon={{ name: 'search' }}
                    backgroundColor="blue"
                    size="xs"
                    value={search ?? ''}
                    onChange={(search) => {
                      if (page !== 1) {
                        setPage(1)
                      }
                      setSearch(search.target.value)
                    }}
                    label={formatMessage(m.searchLabel)}
                    name={formatMessage(m.searchLabel)}
                    placeholder={formatMessage(vehicleMessage.searchForPlate)}
                  />
                </GridColumn>
              </GridRow>
            </Box>
          )}
          <Box role="status" className={helperStyles.srOnly}>
            {!loading && data?.vehiclesListV3
              ? data.vehiclesListV3.totalRecords === 0
                ? formatMessage(m.noResultsFound)
                : formatMessage(
                    data.vehiclesListV3.totalRecords === 1
                      ? m.resultFound
                      : m.resultsFound,
                    { arg: data.vehiclesListV3.totalRecords },
                  )
              : ''}
          </Box>
          <Stack space={4}>
            {error && !loading && <Problem error={error} noBorder={false} />}
            {!error && (
              <VehicleBulkMileageMobileTable
                loading={loading}
                vehicles={vehicles}
                onMileageUpdateCallback={onMileageUpdate}
              />
            )}

            {totalPages > 1 && (
              <Pagination
                page={page}
                totalPages={totalPages}
                renderLink={(page, className, children) => (
                  <button
                    aria-label={`${formatMessage(m.goToPage)} ${page}`}
                    onClick={() => {
                      setPage(page)
                    }}
                  >
                    <span className={className}>{children}</span>
                  </button>
                )}
              />
            )}
          </Stack>
        </IntroWrapper>
      </FormProvider>
    </Stack>
  )
}

export default VehicleBulkMileage
