import { useLocale, useNamespaces } from '@island.is/localization'
import {
  ActionCard,
  CardLoader,
  m,
  IntroWrapper,
  ATVINNUVEGARADUNEYTID_SLUG,
} from '@island.is/portals/my-pages/core'
import { farmerLandsMessages as fm } from '../../../lib/messages'
import { useFarmerLandsOverviewQuery } from './FarmerLandsOverview.generated'
import {
  Box,
  GridColumn,
  GridRow,
  Input,
  Stack,
  VisuallyHidden,
} from '@island.is/island-ui/core'
import { useState } from 'react'
import { useDebounce } from 'react-use'
import { Problem } from '@island.is/react-spa/shared'
import { Markdown } from '@island.is/shared/components'
import { AssetsPaths } from '../../../lib/paths'

export const FarmerLandsOverview = () => {
  useNamespaces('sp.farmer-lands')
  const { formatMessage } = useLocale()
  const [search, setSearch] = useState<string>()
  const [announcement, setAnnouncement] = useState('')

  const { data, loading, error } = useFarmerLandsOverviewQuery()

  const farmerLands = (data?.farmerLands?.data ?? []).filter((land) =>
    search ? land.name?.toLowerCase().includes(search.toLowerCase()) : true,
  )

  useDebounce(
    () => {
      if (search !== undefined && !loading && !error) {
        setAnnouncement(
          formatMessage(fm.resultCount, { count: farmerLands.length }),
        )
      }
    },
    500,
    [search, farmerLands.length, loading, error],
  )

  return (
    <IntroWrapper
      title={m.farmerLands}
      introComponent={
        <Markdown options={{ space: 2 }}>
          {formatMessage(fm.overviewIntro)}
        </Markdown>
      }
      serviceProvider={{
        slug: ATVINNUVEGARADUNEYTID_SLUG,
        tooltip: formatMessage(m.farmerLandTooltip),
      }}
    >
      <Box marginBottom={3}>
        <GridRow>
          <GridColumn span={['12/12', '6/12', '6/12', '6/12', '4/12']}>
            <Input
              icon={{ name: 'search' }}
              backgroundColor="blue"
              size="xs"
              label={formatMessage(m.searchLabel)}
              value={search ?? ''}
              onChange={(search) => {
                setAnnouncement('')
                setSearch(search.target.value)
              }}
              name={formatMessage(m.searchLabel)}
              placeholder={formatMessage(m.inputSearchTerm)}
            />
          </GridColumn>
        </GridRow>
      </Box>
      <VisuallyHidden>
        <span role="status">{loading || error ? '' : announcement}</span>
      </VisuallyHidden>

      {loading && !error && (
        <Box width="full">
          <CardLoader />
        </Box>
      )}

      {error && !loading && <Problem error={error} noBorder={false} />}
      {!loading && !error && farmerLands.length === 0 && (
        <Problem
          type="no_data"
          title={formatMessage(
            search ? m.noSearchResults : fm.noFarmerLandsTitle,
          )}
          message={formatMessage(
            search ? m.noSearchResultsText : m.noDataFoundDetail,
            search ? { arg: search } : undefined,
          )}
          imgSrc="./assets/images/movingTruck.svg"
          titleSize="h3"
          noBorder={false}
        />
      )}
      <Stack space={2}>
        {!error &&
          farmerLands.map((land) => {
            if (!land.id) return null
            return (
              <ActionCard
                key={land.id}
                heading={land.name ?? ''}
                text={formatMessage(fm.farmNumber, {
                  arg: land.id,
                })}
                cta={{
                  label: formatMessage(m.viewDetail),
                  ariaLabel: `${formatMessage(m.viewDetail)}: ${
                    land.name ?? land.id
                  }`,
                  variant: 'text',
                  url: AssetsPaths.AssetsFarmerLandDetail.replace(
                    ':id',
                    land.id,
                  ),
                }}
              />
            )
          })}
      </Stack>
    </IntroWrapper>
  )
}

export default FarmerLandsOverview
