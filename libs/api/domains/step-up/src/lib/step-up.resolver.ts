import { ForbiddenException, UseGuards } from '@nestjs/common'
import { Args, Mutation, Query, Resolver } from '@nestjs/graphql'

import {
  CurrentUser,
  IdsUserGuard,
  Scopes,
  ScopesGuard,
  type User,
} from '@island.is/auth-nest-tools'
import { ApiScope } from '@island.is/auth/scopes'
import { StepUpTokenRejectedError } from '@island.is/auth/step-up'
import { AuditService } from '@island.is/nest/audit'
import { CodeOwner } from '@island.is/nest/core'
import { CodeOwners } from '@island.is/shared/constants'
import { Features } from '@island.is/nest/feature-flags'

import {
  StepUpCheckStatus,
  StepUpMethod,
  StepUpSession,
  StepUpStart,
} from './step-up.model'
import { StepUpService } from './step-up.service'

const namespace = '@island.is/api/step-up'

// Health is the only data behind a step-up for now.
const flag = Features.isHealthPasskeyStepUpRequired

// Any scope that reads health data, since that is what the step-up unlocks.
@UseGuards(IdsUserGuard, ScopesGuard)
@Scopes(
  ApiScope.health,
  ApiScope.healthAppointments,
  ApiScope.healthAssistiveAndNutrition,
  ApiScope.healthDentists,
  ApiScope.healthDispensations,
  ApiScope.healthHealthcare,
  ApiScope.healthLists,
  ApiScope.healthMedicines,
  ApiScope.healthPayments,
  ApiScope.healthPrescription,
  ApiScope.healthRightsStatus,
  ApiScope.healthTherapies,
)
@Resolver()
@CodeOwner(CodeOwners.Aranja)
export class StepUpResolver {
  constructor(
    private readonly stepUpService: StepUpService,
    private readonly auditService: AuditService,
  ) {}

  @Query(() => StepUpSession, { name: 'stepUpSession', nullable: true })
  session(@CurrentUser() user: User): Promise<StepUpSession> {
    return this.stepUpService.session(user, flag)
  }

  @Mutation(() => StepUpStart, { name: 'stepUpStart' })
  async start(@CurrentUser() user: User): Promise<StepUpStart> {
    const started = await this.stepUpService.start(user)
    this.auditService.audit({
      auth: user,
      namespace,
      action: 'startStepUp',
      meta: { method: started.method },
    })
    return { ...started, method: StepUpMethod[started.method] }
  }

  /** A mutation: it unlocks the session, and must not be cached. */
  @Mutation(() => StepUpCheckStatus, { name: 'stepUpCheck' })
  async check(
    @CurrentUser() user: User,
    @Args('authReqId') authReqId: string,
  ): Promise<StepUpCheckStatus> {
    try {
      const { status, claims } = await this.stepUpService.check(user, authReqId)
      if (status === 'confirmed' || status === 'denied') {
        this.auditService.audit({
          auth: user,
          namespace,
          action: status === 'confirmed' ? 'unlockStepUp' : 'denyStepUp',
          meta: claims && {
            acr: claims.acr,
            authTime: claims.authTime.toISOString(),
          },
        })
      }
      return StepUpCheckStatus[status]
    } catch (error) {
      if (
        error instanceof ForbiddenException ||
        error instanceof StepUpTokenRejectedError
      ) {
        this.auditService.audit({
          auth: user,
          namespace,
          action: 'refuseStepUp',
          meta: { reason: error.message },
        })
      }
      throw error
    }
  }
}
