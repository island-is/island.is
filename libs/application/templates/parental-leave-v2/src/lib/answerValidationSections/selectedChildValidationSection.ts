import { Application } from '@island.is/application/types'
import { findChildBySelection } from '../childIdentity'
import {
  getApplicationAnswers,
  getApplicationExternalData,
  isChildInProgress,
} from '../parentalLeaveUtils'
import { ApplicationAction } from '../../constants'
import { parentalLeaveFormMessages } from '../messages'
import { buildError } from './utils'

/**
 * The select-child screen disables a child that already has an unfinished
 * application, but that is only the browser. Refuse it here as well so a second
 * application for the same leave cannot be started.
 */
export const selectedChildValidationSection = (
  newAnswer: unknown,
  application: Application,
) => {
  if (typeof newAnswer !== 'string') {
    return undefined
  }

  // A residence grant never shows the select-child screen: its child is seeded
  // from the leave it continues, whose own application is still unfinished
  // until VMST has approved it. There is no choice of child to guard here, and
  // the guard would refuse every residence grant started from that state.
  const { applicationAction } = getApplicationAnswers(application.answers)

  if (applicationAction === ApplicationAction.RESIDENCE_GRANT) {
    return undefined
  }

  const { children } = getApplicationExternalData(application.externalData)
  const child = findChildBySelection(children, newAnswer)

  if (child && isChildInProgress(child)) {
    return buildError(
      parentalLeaveFormMessages.selectChild.childInProgressError,
      'selectedChild',
    )
  }

  return undefined
}
