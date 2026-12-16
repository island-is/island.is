import { Inline, Stack, Text } from '@island.is/island-ui/core'
import { useLocale, useNamespaces } from '@island.is/localization'
import {
  ActionCard,
  ActionCardLoader,
  IntroWrapper,
  JAFNRETTISSTOFA_SLUG,
  LinkButton,
  m as coreMessages,
} from '@island.is/portals/my-pages/core'
import { Problem } from '@island.is/react-spa/shared'

import { PageActions } from '../../components/PageIntro/PageIntro'
import { getServiceProviderCardText } from '../../lib/cardText'
import { NAMESPACE } from '../../lib/constants'
import { messages } from '../../lib/messages'
import { DirectorateOfEqualityPaths } from '../../lib/paths'
import { useDirectorateOfEqualityServiceProvidersQuery } from './ServiceProviders.generated'

const ServiceProviders = () => {
  useNamespaces(NAMESPACE)
  const { formatMessage } = useLocale()
  const { data, loading, error } =
    useDirectorateOfEqualityServiceProvidersQuery({
      fetchPolicy: 'network-only',
    })
  const isNotRegistered =
    !loading && !error && !data?.directorateOfEqualityServiceProviders
  const providers = data?.directorateOfEqualityServiceProviders?.items ?? []

  return (
    <IntroWrapper
      desktopContentSpan="10/12"
      title={formatMessage(coreMessages.equalityServiceProviders)}
      intro={formatMessage(messages.serviceProvidersPageIntro)}
      marginBottom={0}
      serviceProvider={{
        slug: JAFNRETTISSTOFA_SLUG,
        tooltip: formatMessage(coreMessages.equalityTooltip),
      }}
    >
      <PageActions
        marginTop={1}
        marginBottom={[2, 2, 2, 6]}
        links={[
          {
            href: formatMessage(messages.serviceProvidersLinkUrl),
            text: formatMessage(messages.serviceProvidersLinkText),
          },
        ]}
        action={
          // Applying needs no entry in the employer register, so a payroll
          // vendor that is not an employer itself can still apply. Granting
          // a provider does need one.
          <Inline space={2} alignY="center">
            <LinkButton
              to={DirectorateOfEqualityPaths.ApplyServiceProvider}
              text={formatMessage(messages.applyServiceProviderLink)}
              variant="ghost"
              size="small"
            />
            {!isNotRegistered && (
              <LinkButton
                to={DirectorateOfEqualityPaths.GrantServiceProvider}
                text={formatMessage(messages.newServiceProvider)}
                icon="add"
                size="small"
              />
            )}
          </Inline>
        }
      />
      {loading && <ActionCardLoader repeat={2} />}
      {!loading && error && <Problem error={error} noBorder={false} />}
      {isNotRegistered && (
        <Problem
          type="no_data"
          noBorder={false}
          title={formatMessage(messages.noDataTitle)}
          message={formatMessage(messages.companyNotRegisteredMessage)}
          imgSrc="./assets/images/nodata.svg"
          imgAlt=""
          titleSize="h2"
        />
      )}
      {!loading && !error && !isNotRegistered && providers.length === 0 && (
        <Problem
          type="no_data"
          noBorder={false}
          title={formatMessage(messages.noServiceProvidersTitle)}
          message={formatMessage(messages.noServiceProvidersMessage)}
          imgSrc="./assets/images/nodata.svg"
          titleSize="h2"
        />
      )}
      {!loading && !error && providers.length > 0 && (
        <>
          <Text
            as="h2"
            variant="eyebrow"
            color="foregroundBrandSecondary"
            marginBottom={2}
          >
            {formatMessage(coreMessages.equalityServiceProviders)}
          </Text>
          <Stack space={2}>
            {providers.map((provider) => (
              <ActionCard
                key={provider.id}
                heading={provider.name}
                {...getServiceProviderCardText(provider, formatMessage)}
                tag={{
                  label: formatMessage(messages.active),
                  variant: 'mint',
                  outlined: true,
                }}
                cta={{
                  label: formatMessage(coreMessages.seeDetails),
                  variant: 'text',
                  size: 'small',
                  icon: 'arrowForward',
                  ariaLabel: formatMessage(messages.viewAriaLabel, {
                    title: provider.name,
                  }),
                  url: DirectorateOfEqualityPaths.ServiceProviderDetail.replace(
                    ':id',
                    encodeURIComponent(provider.id),
                  ),
                }}
              />
            ))}
          </Stack>
        </>
      )}
    </IntroWrapper>
  )
}

export default ServiceProviders
