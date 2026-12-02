import { Inject, Logger, UseGuards } from '@nestjs/common'
import { Args, Mutation, Resolver } from '@nestjs/graphql'

import { LOGGER_PROVIDER } from '@island.is/logging'

import {
  AuditedAction,
  AuditTrailService,
} from '@island.is/judicial-system/audit-trail'
import {
  CurrentGraphQlUser,
  JwtGraphQlAuthUserGuard,
} from '@island.is/judicial-system/auth'
import type { User } from '@island.is/judicial-system/types'

import { BackendService } from '../backend'
import { UpdateAppealVerdictAcquittalInput } from './dto/appealVerdict.input'
import { AppealVerdict } from './models/appealVerdict.model'

@UseGuards(JwtGraphQlAuthUserGuard)
@Resolver(() => AppealVerdict)
export class AppealVerdictResolver {
  constructor(
    private readonly auditTrailService: AuditTrailService,
    @Inject(LOGGER_PROVIDER)
    private readonly logger: Logger,
    private readonly backendService: BackendService,
  ) {}

  @Mutation(() => AppealVerdict, { nullable: true })
  updateAppealVerdictAcquittal(
    @Args('input', { type: () => UpdateAppealVerdictAcquittalInput })
    input: UpdateAppealVerdictAcquittalInput,
    @CurrentGraphQlUser() user: User,
  ): Promise<AppealVerdict> {
    this.logger.debug(
      `Updating the COA verdict acquittal of defendant ${input.defendantId} of case ${input.caseId}`,
    )
    const { caseId, defendantId, isAcquittedByPublicProsecutionOffice } = input

    return this.auditTrailService.audit(
      user.id,
      AuditedAction.UPDATE_APPEAL_VERDICT_ACQUITTAL,
      this.backendService.updateAppealVerdictAcquittal(caseId, defendantId, {
        isAcquittedByPublicProsecutionOffice,
      }),
      defendantId,
    )
  }
}
