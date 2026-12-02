import { AppealCaseState } from './appealCase'
import { AppealEventType } from './eventLog'
import { prosecutionRoles } from './user'

// A verdict appeal has two sides. The defence side is a defendant appealing -
// through their defender in the system, or registered by the public
// prosecution office on a letter; the prosecution side is the public
// prosecution reviewer appealing the verdict regarding that defendant. Both are
// per defendant, and they are independent: either or both may stand.
export type VerdictAppellantSide = 'DEFENCE' | 'PROSECUTION'

// The fields of an appeal event that decide who appealed a verdict. Typed
// loosely so the backend model and the web's generated GraphQL type both fit:
// the enums are compared as the strings they are, and the timestamp is a Date
// on the backend and an ISO string on the web.
export interface VerdictAppealEvent {
  defendantId?: string | null
  eventType?: string | null
  userRole?: string | null
  created?: Date | string | null
}

const prosecutionRoleNames: string[] = prosecutionRoles

export const getVerdictAppellantSide = (
  userRole?: string | null,
): VerdictAppellantSide =>
  userRole && prosecutionRoleNames.includes(userRole)
    ? 'PROSECUTION'
    : 'DEFENCE'

const getTime = (created?: Date | string | null): number =>
  created ? new Date(created).getTime() : Number.NEGATIVE_INFINITY

// The APPEALED events of the verdict appellants that currently stand: for each
// (defendant, side) the latest APPEALED / APPEAL_WITHDRAWN event decides, so a
// party that withdrew and appealed again while the deadline ran still counts.
// Where an appeal and a withdrawal carry the same timestamp the withdrawal
// decides, so the outcome does not depend on the order of the events.
// Events without a defendant are not verdict appeal events.
export const getStandingVerdictAppealEvents = <T extends VerdictAppealEvent>(
  eventLogs: T[] | null | undefined,
): T[] => {
  const latestByAppellant = new Map<string, T>()

  for (const eventLog of eventLogs ?? []) {
    if (
      !eventLog.defendantId ||
      (eventLog.eventType !== AppealEventType.APPEALED &&
        eventLog.eventType !== AppealEventType.APPEAL_WITHDRAWN)
    ) {
      continue
    }

    const key = `${eventLog.defendantId}:${getVerdictAppellantSide(
      eventLog.userRole,
    )}`
    const latest = latestByAppellant.get(key)

    if (!latest) {
      latestByAppellant.set(key, eventLog)
      continue
    }

    const time = getTime(eventLog.created)
    const latestTime = getTime(latest.created)

    if (
      time > latestTime ||
      (time === latestTime &&
        eventLog.eventType === AppealEventType.APPEAL_WITHDRAWN)
    ) {
      latestByAppellant.set(key, eventLog)
    }
  }

  return Array.from(latestByAppellant.values()).filter(
    (eventLog) => eventLog.eventType === AppealEventType.APPEALED,
  )
}

// Whether the defendant has a standing verdict appeal on either side.
export const isStandingVerdictAppellant = (
  eventLogs: VerdictAppealEvent[] | null | undefined,
  defendantId: string,
): boolean =>
  getStandingVerdictAppealEvents(eventLogs).some(
    (eventLog) => eventLog.defendantId === defendantId,
  )

// Whether the court of appeals verdict, rather than the district court
// verdict, is the one that counts for the defendant: the verdict appeal is
// completed and the defendant is party to it. A co-defendant who did not
// appeal, and was not appealed against, keeps the district court verdict.
export const isAppealVerdictInEffect = (
  verdictAppealCase:
    | {
        appealState?: string | null
        appealEventLogs?: VerdictAppealEvent[] | null
      }
    | null
    | undefined,
  defendantId: string,
): boolean =>
  verdictAppealCase?.appealState === AppealCaseState.COMPLETED &&
  isStandingVerdictAppellant(verdictAppealCase.appealEventLogs, defendantId)

// The public prosecution office's record of an acquittal on the verdict that
// counts for the defendant: the court of appeals verdict's record once that
// verdict is in effect, the district court verdict's otherwise. Where the
// court of appeals verdict is in effect but no record of it exists, the
// defendant is not acquitted.
export const isAcquittedOnVerdictInEffect = ({
  verdictAppealCase,
  defendantId,
  isDistrictVerdictAcquitted,
  isAppealVerdictAcquitted,
}: {
  verdictAppealCase: Parameters<typeof isAppealVerdictInEffect>[0]
  defendantId: string
  isDistrictVerdictAcquitted?: boolean | null
  isAppealVerdictAcquitted?: boolean | null
}): boolean =>
  isAppealVerdictInEffect(verdictAppealCase, defendantId)
    ? Boolean(isAppealVerdictAcquitted)
    : Boolean(isDistrictVerdictAcquitted)
