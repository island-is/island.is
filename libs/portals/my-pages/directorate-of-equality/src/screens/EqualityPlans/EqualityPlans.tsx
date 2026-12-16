import { DirectorateOfEqualitySubmissionType } from '@island.is/api/schema'
import { ApiScope } from '@island.is/auth/scopes'
import { Box } from '@island.is/island-ui/core'
import { useLocale, useNamespaces } from '@island.is/localization'
import {
  IntroWrapper,
  JAFNRETTISSTOFA_SLUG,
  m as coreMessages,
} from '@island.is/portals/my-pages/core'
import { useUserInfo } from '@island.is/react-spa/bff'

import { OverdueAlert } from '../../components/OverdueAlert/OverdueAlert'
import { PageIntro } from '../../components/PageIntro/PageIntro'
import { SubmissionsList } from '../../components/SubmissionsList/SubmissionsList'
import { NAMESPACE } from '../../lib/constants'
import { messages } from '../../lib/messages'

const EqualityPlans = () => {
  useNamespaces(NAMESPACE)
  const { formatMessage } = useLocale()
  const { scopes } = useUserInfo()
  const hasAccess = scopes.includes(ApiScope.directorateOfEquality)

  return (
    <IntroWrapper
      desktopContentSpan="10/12"
      title={formatMessage(coreMessages.equalityPlans)}
      introComponent={
        <PageIntro
          intro={formatMessage(messages.plansIntro)}
          links={[
            {
              href: formatMessage(messages.plansLinkUrl),
              text: formatMessage(messages.plansLinkText),
            },
          ]}
        />
      }
      serviceProvider={{
        slug: JAFNRETTISSTOFA_SLUG,
        tooltip: formatMessage(coreMessages.equalityTooltip),
      }}
    >
      <Box marginTop={2}>
        {hasAccess && (
          <OverdueAlert
            type={DirectorateOfEqualitySubmissionType.EQUALITY_PLAN}
          />
        )}
        <SubmissionsList
          type={DirectorateOfEqualitySubmissionType.EQUALITY_PLAN}
          hasAccess={hasAccess}
        />
      </Box>
    </IntroWrapper>
  )
}

export default EqualityPlans
