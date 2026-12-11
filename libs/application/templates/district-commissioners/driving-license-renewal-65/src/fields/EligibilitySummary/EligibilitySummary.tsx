import React, { FC } from 'react'
import type { FieldBaseProps } from '@island.is/application/types'
import { Box } from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import { getApplicantFacts, getEligibility } from '../../lib/eligibility'
import { getRequirements } from './getRequirements'
import { ReviewSection } from './ReviewSection'

// As the driving-license template's EligibilitySummary, but from the stored
// lookups (lib/eligibility.ts) instead of a GraphQL query.
export const EligibilitySummary: FC<
  React.PropsWithChildren<FieldBaseProps>
> = ({ application }) => {
  const { lang } = useLocale()
  const facts = getApplicantFacts(application.externalData, application.answers)
  const eligibility = getEligibility(facts)

  return (
    <Box marginBottom={10}>
      <Box marginTop={3} marginBottom={8}>
        {getRequirements(eligibility, facts.registryCanApply, lang).map(
          (requirement) => (
            <ReviewSection
              key={requirement.title.id}
              requirement={requirement}
            />
          ),
        )}
      </Box>
    </Box>
  )
}
