import { useNavigate } from 'react-router-dom'

import {
  ActionCard,
  Box,
  Stack,
  TagVariant,
  Text,
} from '@island.is/island-ui/core'
import { useLocale, useNamespaces } from '@island.is/localization'
import {
  CardLoader,
  DOMSMALARADUNEYTID_SLUG,
  IntroWrapper,
  m,
} from '@island.is/portals/my-pages/core'
import { Problem } from '@island.is/react-spa/shared'

import { messages } from '../../lib/messages'
import { LawAndOrderPaths } from '../../lib/paths'
import { useGetCourtCasesQuery } from './CourtCases.generated'

const CourtCases = () => {
  useNamespaces('sp.law-and-order')
  const { lang } = useLocale()
  const { formatMessage } = useLocale()
  const navigate = useNavigate()
  const { data, loading, error } = useGetCourtCasesQuery({
    variables: {
      locale: lang,
    },
  })

  const cases = data?.lawAndOrderCourtCasesList?.cases

  return (
    <IntroWrapper
      title={messages.courtCases}
      intro={messages.courtCasesDescription}
      serviceProvider={{
        slug: DOMSMALARADUNEYTID_SLUG,
        tooltip: formatMessage(m.domsmalaraduneytidTooltip),
      }}
      desktopContentSpan="10/12"
    >
      {loading && !error && (
        <Box width="full">
          <CardLoader />
        </Box>
      )}

      {error && !loading && <Problem error={error} noBorder={false} />}

      {!loading && cases && cases.length > 0 && (
        <Stack space={2}>
          {cases.map((x) => (
            <ActionCard
              key={x.id}
              heading={x.caseNumberTitle ?? ''}
              headingVariant="h4"
              renderHeading={() => (
                <Text as="h2" variant="h4" color="currentColor">
                  {x.caseNumberTitle}
                </Text>
              )}
              text={x.type ?? ''}
              tag={{
                label: x.state?.label ?? '',
                variant: (x.state?.color as unknown as TagVariant) ?? 'blue',
                outlined: false,
              }}
              cta={{
                label: formatMessage(messages.seeInfo),
                variant: 'text',
                onClick: () =>
                  navigate(
                    LawAndOrderPaths.CourtCaseDetail.replace(':id', x.id ?? ''),
                  ),
              }}
            />
          ))}
        </Stack>
      )}
      {!loading && !error && cases?.length === 0 && (
        <Problem
          type="no_data"
          noBorder={false}
          title={formatMessage(m.noData)}
          message={formatMessage(m.noDataFoundDetail)}
          imgSrc="./assets/images/sofa.svg"
        />
      )}
    </IntroWrapper>
  )
}
export default CourtCases
