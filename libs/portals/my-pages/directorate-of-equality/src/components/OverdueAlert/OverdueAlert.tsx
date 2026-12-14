import { DirectorateOfEqualitySubmissionType } from '@island.is/api/schema'
import { AlertMessage, Box, Text } from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import { m as coreMessages } from '@island.is/portals/my-pages/core'

import { useDirectorateOfEqualityCompanyQuery } from '../../lib/company.generated'
import { messages } from '../../lib/messages'

export const OverdueAlert = ({
  type,
}: {
  type: DirectorateOfEqualitySubmissionType
}) => {
  const { formatMessage } = useLocale()
  const { data } = useDirectorateOfEqualityCompanyQuery()
  const company = data?.directorateOfEqualityCompany
  const isPlan = type === DirectorateOfEqualitySubmissionType.EQUALITY_PLAN
  const isOverdue = isPlan
    ? company?.equalityPlanOverdue
    : company?.salaryReportOverdue

  if (!isOverdue) {
    return null
  }

  return (
    <Box marginBottom={3}>
      <AlertMessage
        type="warning"
        title={
          <Text as="p" variant="h5" marginBottom={1}>
            {formatMessage(
              isPlan ? coreMessages.equalityPlan : coreMessages.equalityReport,
            )}
          </Text>
        }
        message={formatMessage(messages.deadlinePassed)}
      />
    </Box>
  )
}
