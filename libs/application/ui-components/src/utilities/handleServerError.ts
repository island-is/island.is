import { ApolloError } from '@apollo/client'
import {
  coreErrorMessages,
  coreMessages,
  getErrorReasonIfPresent,
} from '@island.is/application/core'

import { toast } from '@island.is/island-ui/core'
import { FormatMessage } from '@island.is/localization'
import {
  findProblemInApolloError,
  ProblemType,
} from '@island.is/shared/problem'

export const handleServerError = (
  error: ApolloError,
  formatMessage: FormatMessage,
): void => {
  const problem = findProblemInApolloError(error)
  const message = problem ? problem.detail ?? problem.title : error.message

  if (problem?.type === ProblemType.TRANSITION_IN_PROGRESS) {
    toast.error(formatMessage(coreErrorMessages.transitionInProgress))
    return
  }

  if (problem) {
    if ('errorReason' in problem) {
      const { title, summary } = getErrorReasonIfPresent(problem.errorReason)
      const message = `${formatMessage(title)}: ${formatMessage(summary)}`
      toast.error(message)
      return
    }
    // Fall through to show generic error message below
  }

  toast.error(
    formatMessage(coreMessages.updateOrSubmitError, { error: message }),
  )
  console.error(error, problem)
}
