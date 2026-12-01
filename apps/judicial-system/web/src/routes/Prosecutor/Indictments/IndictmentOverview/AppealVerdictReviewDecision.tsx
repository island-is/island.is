import type { FC } from 'react'
import { useContext } from 'react'

import { RadioButton } from '@island.is/island-ui/core'
import { FormContext } from '@island.is/judicial-system-web/src/components'
import type { Defendant } from '@island.is/judicial-system-web/src/graphql/schema'
import { AppealVerdictReviewDecision as Decision } from '@island.is/judicial-system-web/src/graphql/schema'
import * as styles from '@island.is/judicial-system-web/src/routes/PublicProsecutor/components/ReviewDecision/ReviewDecision.css'
import { useDefendants } from '@island.is/judicial-system-web/src/utils/hooks'

import { getAppealVerdictReviewDecisionLabel } from './AppealVerdictReview.logic'

interface Props {
  caseId: string
  defendant: Defendant
}

/**
 * One defendant's decision on the court of appeals verdict - request leave to
 * appeal it or accept it - as a radio pair. Only the working case changes
 * here; the decisions of the whole case are confirmed and saved together by
 * AppealVerdictReviewDecisionModal.
 */
export const AppealVerdictReviewDecision: FC<Props> = ({
  caseId,
  defendant,
}) => {
  const { setWorkingCase } = useContext(FormContext)
  const { updateDefendantState } = useDefendants()

  return (
    <div className={styles.gridRow}>
      {[Decision.REQUEST_LEAVE_TO_APPEAL, Decision.ACCEPT].map((decision) => (
        <RadioButton
          key={decision}
          id={`appeal-verdict-review-${decision}-${defendant.id}`}
          // One name for the pair, so the two are one radio group.
          name={`appeal-verdict-review-${defendant.id}`}
          label={getAppealVerdictReviewDecisionLabel(decision)}
          value={decision}
          checked={defendant.appealVerdictReviewDecision === decision}
          onChange={() =>
            updateDefendantState(
              {
                caseId,
                defendantId: defendant.id,
                appealVerdictReviewDecision: decision,
              },
              setWorkingCase,
            )
          }
          backgroundColor="white"
          large
        />
      ))}
    </div>
  )
}
