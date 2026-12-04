import { getIndictmentAppealDeadline } from '@island.is/judicial-system/types'

/**
 * The last day the prosecution can appeal the Court of Appeals' verdict to the
 * Supreme Court, counted from the day the verdict was handed down.
 */
export const getProsecutionSupremeCourtAppealDeadline = (
  appealRulingDate: string | null | undefined,
): Date | undefined =>
  appealRulingDate
    ? getIndictmentAppealDeadline({ baseDate: new Date(appealRulingDate) })
        .deadlineDate
    : undefined
