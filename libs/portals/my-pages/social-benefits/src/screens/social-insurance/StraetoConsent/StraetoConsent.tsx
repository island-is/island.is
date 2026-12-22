import { useLocale, useNamespaces } from '@island.is/localization'
import {
  IntroWrapper,
  m as coreMessages,
  TRYGGINGASTOFNUN_SLUG,
} from '@island.is/portals/my-pages/core'
import { m, SOCIAL_INSURANCE_NAMESPACE } from '../../../lib/messages'
import { StraetoConsentToggle } from './StraetoConsentToggle'

const StraetoConsent = () => {
  useNamespaces(SOCIAL_INSURANCE_NAMESPACE)
  const { formatMessage } = useLocale()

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
      <StraetoConsentToggle />
    </IntroWrapper>
  )
}

export default StraetoConsent
