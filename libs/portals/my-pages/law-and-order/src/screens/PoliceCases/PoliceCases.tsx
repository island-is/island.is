import { useNavigate } from 'react-router-dom'

import { ActionCard, Box, Stack, Text } from '@island.is/island-ui/core'
import { useLocale, useNamespaces } from '@island.is/localization'
import {
  CardLoader,
  formatDate,
  IntroWrapper,
  LinkButton,
  m as coreMessages,
  RIKISLOGREGLUSTJORI_SLUG,
} from '@island.is/portals/my-pages/core'
import { Problem } from '@island.is/react-spa/shared'

import { messages } from '../../lib/messages'
import { LawAndOrderPaths } from '../../lib/paths'
import { useGetPoliceCasesQuery } from './PoliceCases.generated'

const PoliceCases = () => {
  useNamespaces('sp.law-and-order')
  const { formatMessage } = useLocale()
  const navigate = useNavigate()
  const { data, loading, error } = useGetPoliceCasesQuery()

  const cases = data?.lawAndOrderPoliceCasesPaginatedCollection?.data ?? []

  return (
    <IntroWrapper
      loading={loading}
      title={messages.policeCasesTitle}
      intro={messages.policeCasesDescription}
      serviceProvider={{
        slug: RIKISLOGREGLUSTJORI_SLUG,
        tooltip: formatMessage(coreMessages.nationalPoliceCommissionerTooltip),
      }}
      buttonGroup={{
        actions: [
          <LinkButton
            key="link-button-1"
            to={formatMessage(messages.policeCasesHeaderLinkButton1Url)}
            text={formatMessage(messages.policeCasesHeaderLinkButton1Text)}
            icon="open"
            variant="utility"
          />,
          <LinkButton
            key="link-button-2"
            to={formatMessage(messages.policeCasesHeaderLinkButton2Url)}
            text={formatMessage(messages.policeCasesHeaderLinkButton2Text)}
            icon="open"
            variant="utility"
          />,
        ],
      }}
      desktopContentSpan="10/12"
    >
      {loading && !error && (
        <Box width="full">
          <CardLoader />
        </Box>
      )}

      {error && !loading && <Problem error={error} noBorder={false} />}

      {!loading && cases.length > 0 && (
        <Stack space={2}>
          {cases.map((c) => (
            <ActionCard
              key={c.number}
              heading={formatMessage(messages.policeCaseCardTitle, {
                arg: c.number,
              })}
              headingVariant="h4"
              renderHeading={() => (
                <Text as="h2" variant="h4" color="currentColor">
                  {formatMessage(messages.policeCaseCardTitle, {
                    arg: c.number,
                  })}
                </Text>
              )}
              text={
                c.modified
                  ? formatMessage(messages.policeCaseCardText, {
                      arg: formatDate(c.modified),
                    })
                  : undefined
              }
              eyebrow={c.prosecutionOffice ?? undefined}
              tag={
                c.status?.headerDisplayString
                  ? {
                      label: c.status.headerDisplayString,
                      variant: 'blue',
                    }
                  : undefined
              }
              cta={{
                label: formatMessage(messages.seeInfo),
                variant: 'text',
                onClick: () =>
                  navigate(
                    LawAndOrderPaths.PoliceCasesDetail.replace(
                      ':id',
                      c.number ?? '',
                    ),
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
          title={formatMessage(coreMessages.noData)}
          message={formatMessage(coreMessages.noDataFoundDetail)}
          imgSrc="./assets/images/sofa.svg"
        />
      )}
    </IntroWrapper>
  )
}
export default PoliceCases
