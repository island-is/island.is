import { useQuery } from '@apollo/client'
import { Query } from '@island.is/api/schema'
import { useLocale, useNamespaces } from '@island.is/localization'
import {
  CardLoader,
  GET_STRAETO_CONSENT_NAV_QUERY,
  IntroWrapper,
  m as coreMessages,
  TRYGGINGASTOFNUN_SLUG,
} from '@island.is/portals/my-pages/core'
import { Problem } from '@island.is/react-spa/shared'
import { m, SOCIAL_INSURANCE_NAMESPACE } from '../../../lib/messages'
import { StraetoConsentToggle } from './StraetoConsentToggle'

const StraetoConsent = () => {
  useNamespaces(SOCIAL_INSURANCE_NAMESPACE)
  const { formatMessage } = useLocale()
  const { data, loading, error } = useQuery<Query>(
    GET_STRAETO_CONSENT_NAV_QUERY,
  )

  const canShare = data?.socialInsuranceCanShareWithStraeto

  if (canShare === false) {
    return <Problem type="not_found" noBorder={false} />
  }

  const renderContent = () => {
    if (canShare) {
      return <StraetoConsentToggle />
    }
    if (loading) {
      return <CardLoader />
    }
    return <Problem error={error} noBorder={false} />
  }

  return (
    <IntroWrapper
      title={formatMessage(coreMessages.straetoConsent)}
      intro={formatMessage(m.straetoConsentIntro)}
      desktopContentSpan="10/12"
      serviceProvider={{
        slug: TRYGGINGASTOFNUN_SLUG,
        tooltip: formatMessage(coreMessages.socialInsuranceTooltip),
      }}
    >
      {renderContent()}
    </IntroWrapper>
  )
}

export default StraetoConsent
