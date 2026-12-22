import { HttpStatus } from '@nestjs/common'
import { ProblemType } from '@island.is/shared/problem'

import { ProblemError, ProblemOptions } from './ProblemError'

export class TransitionInProgress extends ProblemError {
  constructor(retryWithinMs?: number, options?: ProblemOptions) {
    super(
      {
        type: ProblemType.TRANSITION_IN_PROGRESS,
        title: 'Transition in progress',
        status: HttpStatus.CONFLICT,
        detail: 'A state transition is already running for this application.',
        retryWithinMs,
      },
      options,
    )
  }
}
