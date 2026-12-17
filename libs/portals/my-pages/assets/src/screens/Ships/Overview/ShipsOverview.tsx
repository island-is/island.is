import { cloneElement, isValidElement } from 'react'
import { useNavigate } from 'react-router-dom'
import { useLocale, useNamespaces } from '@island.is/localization'
import { ActionCard, Stack } from '@island.is/island-ui/core'
import {
  CardLoader,
  EmptyState,
  IntroWrapper,
  SAMGONGUSTOFA_SLUG,
  m as coreMessages,
} from '@island.is/portals/my-pages/core'
import { Problem } from '@island.is/react-spa/shared'
import { shipsMessages } from '../../../lib/messages'
import { AssetsPaths } from '../../../lib/paths'
import { useShipsOverviewQuery } from './ShipsOverview.generated'

export const ShipsOverview = () => {
  useNamespaces('sp.ships')
  const { formatMessage } = useLocale()
  const navigate = useNavigate()

  const { data, loading, error } = useShipsOverviewQuery()

  const ships = data?.shipRegistryUserShips?.data ?? []

  return (
    <IntroWrapper
      title={formatMessage(shipsMessages.title)}
      intro={formatMessage(shipsMessages.intro)}
      serviceProvider={{
        slug: SAMGONGUSTOFA_SLUG,
        tooltip: formatMessage(coreMessages.shipsTooltip),
      }}
      desktopContentSpan="10/12"
    >
      {loading && <CardLoader />}
      {error && <Problem error={error} noBorder={false} />}
      {!loading && !error && ships.length === 0 && (
        <Problem
          type="no_data"
          noBorder={false}
          title={formatMessage(shipsMessages.noShipsFound)}
          message={formatMessage(coreMessages.noDataFoundDetail)}
          imgSrc="./assets/images/sofa.svg"
        />
      )}
      {!loading && !error && ships.length > 0 && (
        <Stack space={2}>
          {ships.map((ship) => (
            <ActionCard
              key={ship.registrationNumber}
              heading={ship.name}
              headingVariant="h4"
              renderHeading={(headingEl) =>
                isValidElement<{ as?: string }>(headingEl)
                  ? cloneElement(headingEl, { as: 'h2' })
                  : headingEl
              }
              text={
                ship.regionAcronym
                  ? `${ship.registrationNumber}, ${ship.regionAcronym}`
                  : String(ship.registrationNumber)
              }
              tag={
                ship.seaworthiness
                  ? {
                      variant: ship.seaworthiness.isValid ? 'mint' : 'red',
                      outlined: true,
                      label: ship.seaworthiness.isValid
                        ? formatMessage(shipsMessages.validTag)
                        : formatMessage(shipsMessages.invalidTag),
                    }
                  : undefined
              }
              cta={{
                label: formatMessage(shipsMessages.view),
                ariaLabel: `${formatMessage(shipsMessages.view)}: ${
                  ship.name
                } ${ship.registrationNumber}`,
                variant: 'text',
                icon: 'arrowForward',
                onClick: () =>
                  navigate(
                    AssetsPaths.AssetsShipDetail.replace(
                      ':id',
                      String(ship.registrationNumber),
                    ),
                  ),
              }}
            />
          ))}
        </Stack>
      )}
    </IntroWrapper>
  )
}

export default ShipsOverview
