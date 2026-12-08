import { BadRequestException } from '@nestjs/common'

import {
  getDefendantServiceDate,
  getIndictmentAppealDeadline,
} from '@island.is/judicial-system/types'

import { AppealVerdict } from '../repository'

/**
 * Guards the defendant deciding from the app whether to appeal a Court of
 * Appeals verdict to the Supreme Court. The staff update of an appeal verdict
 * locks once the police hold the document, so it cannot be reused for this.
 * The deadline runs from the day the verdict was served, or from the Court of
 * Appeals ruling date when no service is required, and is hard: it runs until
 * midnight at the end of its last day - see getIndictmentAppealDeadline.
 */
export const validateAppealVerdictAppealUpdate = ({
  caseId,
  appealRulingDate,
  appealVerdict,
}: {
  caseId: string
  appealRulingDate?: Date
  appealVerdict: AppealVerdict
}) => {
  if (!appealRulingDate) {
    throw new BadRequestException(
      `Cannot register appeal – No appeal ruling date has been set for case ${caseId}`,
    )
  }

  const baseDate = getDefendantServiceDate({
    verdict: appealVerdict,
    fallbackDate: appealRulingDate,
  })

  // this can only be thrown if service date is not set
  if (!baseDate) {
    throw new BadRequestException(
      `Cannot register appeal – Service date not set for case ${caseId}`,
    )
  }

  const { deadlineDate, isDeadlineExpired } = getIndictmentAppealDeadline({
    baseDate,
  })

  if (isDeadlineExpired) {
    throw new BadRequestException(
      `Appeal deadline has passed for case ${caseId}. Deadline was ${deadlineDate.toISOString()}`,
    )
  }
}
