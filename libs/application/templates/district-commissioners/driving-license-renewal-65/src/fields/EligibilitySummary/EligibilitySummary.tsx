import React, { FC } from 'react'
import type { FieldBaseProps } from '@island.is/application/types'
import { Box } from '@island.is/island-ui/core'
import { getApplicantFacts, getEligibility } from '../../lib/eligibility'
import { getRequirements } from './getRequirements'
import { ReviewSection } from './ReviewSection'

// Same layout as the driving-license template's EligibilitySummary. Unlike that
// one, it needs no GraphQL query: the requirements are worked out here from the
// registry lookups (lib/eligibility.ts), the same rules the state machine
// checks on SUBMIT.
export const EligibilitySummary: FC<
  React.PropsWithChildren<FieldBaseProps>
> = ({ application }) => {
  const eligibility = getEligibility(
    getApplicantFacts(application.externalData, application.answers),
  )

  return (
    <Box marginBottom={10}>
      <Box marginTop={3} marginBottom={8}>
        {getRequirements(eligibility).map((requirement) => (
          <ReviewSection key={requirement.title.id} requirement={requirement} />
        ))}
      </Box>
    </Box>
  )
}
