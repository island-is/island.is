import { Inject, Injectable } from '@nestjs/common'
import { ApplicationService } from '@island.is/application/api/core'
import type { Logger } from '@island.is/logging'
import { LOGGER_PROVIDER } from '@island.is/logging'
import { TransitionInProgress } from '@island.is/nest/problem'

export const TRANSITION_CLAIM_TTL_MS = 2 * 60 * 1000
export const RETRY_MARGIN_MS = 15 * 1000

@Injectable()
export class TransitionClaimService {
  constructor(
    @Inject(LOGGER_PROVIDER) private logger: Logger,
    private applicationService: ApplicationService,
  ) {}

  async withTransitionClaim<T>(
    application: { id: string; state: string },
    run: () => Promise<T>,
  ): Promise<T> {
    const claim = await this.applicationService.claimTransition(
      application.id,
      application.state,
      TRANSITION_CLAIM_TTL_MS,
    )

    if (!claim.claimed) {
      const claimAgeMs = claim.heldSince
        ? Date.now() - claim.heldSince.getTime()
        : 0
      const retryWithinMs = Math.max(
        0,
        TRANSITION_CLAIM_TTL_MS - claimAgeMs - RETRY_MARGIN_MS,
      )
      this.logger.info(
        'Transition refused: another transition is in progress or the state has changed',
        { retryWithinMs },
      )
      throw new TransitionInProgress(retryWithinMs)
    }

    if (claim.previousClaimAt) {
      this.logger.warn('Transition claim taken over', {
        claimAgeMs: claim.claimedAt.getTime() - claim.previousClaimAt.getTime(),
      })
    }

    try {
      return await run()
    } finally {
      try {
        await this.applicationService.releaseTransition(
          application.id,
          claim.claimedAt,
        )
      } catch (e) {
        this.logger.error('Failed to release the transition claim', e)
      }
    }
  }
}
