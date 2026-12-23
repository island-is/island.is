import { useLocale, useNamespaces } from '@island.is/localization'
import {
  DynamicWrapper,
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
    <DynamicWrapper>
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
    </DynamicWrapper>
  )
}

export default StraetoConsent
