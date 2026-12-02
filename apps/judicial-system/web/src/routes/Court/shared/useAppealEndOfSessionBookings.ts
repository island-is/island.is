import { useContext, useRef } from 'react'

import type { WorkingCase } from '@island.is/judicial-system-web/src/components'
import { FormContext } from '@island.is/judicial-system-web/src/components'
import type { CaseAppealDecision } from '@island.is/judicial-system-web/src/graphql/schema'
import { AppealDecisionPartyRole } from '@island.is/judicial-system-web/src/graphql/schema'
import { useDebouncedInput } from '@island.is/judicial-system-web/src/utils/hooks'
import { withCaseLevelAppealDecision } from '@island.is/judicial-system-web/src/utils/utils'
import { isNullOrUndefined } from '@island.is/judicial-system-web/src/utils/validate'

import { populateEndOfCourtSessionBookingsIntro } from './populateEndOfCourtSessionBookingsIntro'

interface AppealChange {
  accusedAppealDecision?: CaseAppealDecision
  accusedAppealAnnouncement?: string
  prosecutorAppealDecision?: CaseAppealDecision
  prosecutorAppealAnnouncement?: string
}

const toPatch = (decision?: CaseAppealDecision, announcement?: string) => ({
  ...(!isNullOrUndefined(decision) ? { decision } : {}),
  ...(!isNullOrUndefined(announcement) ? { announcement } : {}),
})

const hasPatch = (decision?: CaseAppealDecision, announcement?: string) =>
  !isNullOrUndefined(decision) || !isNullOrUndefined(announcement)

const withAppealChange = (
  workingCase: WorkingCase,
  change: AppealChange,
): WorkingCase => {
  let appealDecisions = workingCase.appealDecisions

  if (
    hasPatch(change.accusedAppealDecision, change.accusedAppealAnnouncement)
  ) {
    appealDecisions = withCaseLevelAppealDecision(
      appealDecisions,
      AppealDecisionPartyRole.DEFENDANT,
      toPatch(change.accusedAppealDecision, change.accusedAppealAnnouncement),
    )
  }

  if (
    hasPatch(
      change.prosecutorAppealDecision,
      change.prosecutorAppealAnnouncement,
    )
  ) {
    appealDecisions = withCaseLevelAppealDecision(
      appealDecisions,
      AppealDecisionPartyRole.PROSECUTOR,
      toPatch(
        change.prosecutorAppealDecision,
        change.prosecutorAppealAnnouncement,
      ),
    )
  }

  return { ...workingCase, appealDecisions }
}

// Regenerates the end of session bookings text whenever an appeal decision or
// announcement changes, and writes it through the same debounced input that
// drives the bookings textarea, so the field has a single save stream. Typing
// in an announcement updates the text at once and persists it after the
// debounce; picking a decision persists it right away.
const useAppealEndOfSessionBookings = (
  populateExtra?: (
    workingCase: WorkingCase,
    endOfSessionBookings: string[],
  ) => void,
) => {
  const { workingCase } = useContext(FormContext)
  // A decision change arrives after its save resolves, through a callback
  // captured at click time, so the text is built from the latest working case
  // rather than the one in that callback's closure.
  const workingCaseRef = useRef(workingCase)
  workingCaseRef.current = workingCase
  const endOfSessionBookingsInput = useDebouncedInput(
    'endOfSessionBookings',
    [],
  )

  const onAppealChange = (change: AppealChange) => {
    const updatedCase = withAppealChange(workingCaseRef.current, change)
    const endOfSessionBookings: string[] = []

    populateEndOfCourtSessionBookingsIntro(updatedCase, endOfSessionBookings)
    populateExtra?.(updatedCase, endOfSessionBookings)

    if (endOfSessionBookings.length === 0) {
      return
    }

    endOfSessionBookingsInput.onChange(endOfSessionBookings.join(''))

    const isDecisionChange =
      !isNullOrUndefined(change.accusedAppealDecision) ||
      !isNullOrUndefined(change.prosecutorAppealDecision)

    if (isDecisionChange) {
      endOfSessionBookingsInput.flush()
    }
  }

  const onAnnouncementBlur = () => endOfSessionBookingsInput.flush()

  return { endOfSessionBookingsInput, onAppealChange, onAnnouncementBlur }
}

export default useAppealEndOfSessionBookings
