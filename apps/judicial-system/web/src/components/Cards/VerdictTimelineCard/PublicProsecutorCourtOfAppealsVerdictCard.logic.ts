import {
  formatDate,
  getServiceRequirementText,
  getVerdictAppealDecision,
} from '@island.is/judicial-system/formatters'
import { isSuccessfulVerdictServiceStatus } from '@island.is/judicial-system/types'
import type { Defendant } from '@island.is/judicial-system-web/src/graphql/schema'
import { ServiceRequirement } from '@island.is/judicial-system-web/src/graphql/schema'

import type { VerdictTimelineItem } from './VerdictTimelineBody'

/**
 * Whether the Court of Appeals' verdict has been served on the defendant.
 */
export const isCourtOfAppealsVerdictServed = (
  defendant: Pick<Defendant, 'appealVerdicts'>,
): boolean => {
  const appealVerdict = defendant.appealVerdicts?.[0]

  return (
    appealVerdict?.serviceRequirement === ServiceRequirement.REQUIRED &&
    Boolean(appealVerdict.serviceDate) &&
    isSuccessfulVerdictServiceStatus(appealVerdict.serviceStatus)
  )
}

/**
 * Whether the Court of Appeals' verdict is ready to go to the prison
 * administration. A verdict that is served on the defendant is ready once the
 * service is done. One that is not served is ready once the office has
 * confirmed its decision: that the verdict needs no service, or that the
 * defendant was present at the ruling, where a stance has to be recorded as
 * well. Picking a decision is not enough, as it can still be changed.
 */
export const isCourtOfAppealsVerdictReadyForEnforcement = (
  defendant: Pick<Defendant, 'appealVerdicts'>,
): boolean => {
  const appealVerdict = defendant.appealVerdicts?.[0]
  const isServiceDecisionConfirmed = Boolean(
    appealVerdict?.serviceDecisionConfirmedDate,
  )

  switch (appealVerdict?.serviceRequirement) {
    case ServiceRequirement.REQUIRED:
      return isCourtOfAppealsVerdictServed(defendant)
    case ServiceRequirement.NOT_REQUIRED:
      return isServiceDecisionConfirmed
    case ServiceRequirement.NOT_APPLICABLE:
      return isServiceDecisionConfirmed && Boolean(appealVerdict.appealDecision)
    default:
      return false
  }
}

/**
 * The bullets of the public prosecution office card for the Court of Appeals'
 * verdict on one defendant: when the prosecution's time to appeal it to the
 * Supreme Court runs out, how the verdict is served on the defendant, then
 * what the office has done about enforcing it.
 */
export const getPublicProsecutorCourtOfAppealsVerdictItems = (
  defendant: Pick<
    Defendant,
    | 'isSentToPrisonAdmin'
    | 'sentToPrisonAdminDate'
    | 'isClosedWithoutEnforcement'
    | 'closedWithoutEnforcementDate'
    | 'appealVerdicts'
  >,
  prosecutionAppealDeadline: Date | undefined,
): VerdictTimelineItem[] => {
  const items: VerdictTimelineItem[] = []

  if (prosecutionAppealDeadline) {
    items.push({
      text: `Áfrýjunarfrestur ákæruvalds: ${formatDate(
        prosecutionAppealDeadline,
      )}`,
    })
  }

  const appealVerdict = defendant.appealVerdicts?.[0]
  const serviceRequirementText = appealVerdict?.serviceRequirement
    ? getServiceRequirementText(appealVerdict.serviceRequirement)
    : undefined

  if (serviceRequirementText) {
    items.push({ text: serviceRequirementText })
  }

  if (isCourtOfAppealsVerdictServed(defendant) && appealVerdict?.serviceDate) {
    items.push({
      text: `Dómur birtur ${formatDate(appealVerdict.serviceDate)}`,
    })
  }

  if (appealVerdict?.appealDecision) {
    items.push({
      text: `Afstaða dómfellda: ${getVerdictAppealDecision(
        appealVerdict.appealDecision,
      )}`,
    })
  }

  if (defendant.isSentToPrisonAdmin && defendant.sentToPrisonAdminDate) {
    items.push({
      text: `Sent til fullnustu ${formatDate(defendant.sentToPrisonAdminDate)}`,
    })
  }

  if (
    defendant.isClosedWithoutEnforcement &&
    defendant.closedWithoutEnforcementDate
  ) {
    items.push({
      text: `Máli lokið án fullnustu ${formatDate(
        defendant.closedWithoutEnforcementDate,
      )}`,
    })
  }

  return items
}
