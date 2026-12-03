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

const Reports = () => {
  useNamespaces(NAMESPACE)
  const { formatMessage } = useLocale()
  const { scopes } = useUserInfo()
  const hasAccess = scopes.includes(ApiScope.directorateOfEqualitySalary)

  return (
    <IntroWrapper
      desktopContentSpan="10/12"
      title={formatMessage(coreMessages.equalityReportsList)}
      introComponent={
        <PageIntro
          intro={formatMessage(messages.reportsIntro)}
          links={[
            {
              href: formatMessage(messages.reportsLinkUrl),
              text: formatMessage(messages.reportsLinkText),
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
            type={DirectorateOfEqualitySubmissionType.SALARY_REPORT}
          />
        )}
        <SubmissionsList
          type={DirectorateOfEqualitySubmissionType.SALARY_REPORT}
          hasAccess={hasAccess}
        />
      </Box>
    </IntroWrapper>
  )
}

export default Reports
