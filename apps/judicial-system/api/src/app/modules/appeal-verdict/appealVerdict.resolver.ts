import { ForbiddenException, Inject, UseGuards } from '@nestjs/common'
import { Args, Mutation, Parent, ResolveField, Resolver } from '@nestjs/graphql'

import type { Logger } from '@island.is/logging'
import { LOGGER_PROVIDER } from '@island.is/logging'

import {
  AuditedAction,
  AuditTrailService,
} from '@island.is/judicial-system/audit-trail'
import {
  CurrentGraphQlUser,
  JwtGraphQlAuthUserGuard,
} from '@island.is/judicial-system/auth'
import {
  Feature,
  isPublicProsecutionOfficeUser,
  isPublicProsecutionUser,
  type User,
} from '@island.is/judicial-system/types'

import { BackendService } from '../backend'
import { Defendant } from '../defendant'
import { FeatureService } from '../feature/feature.service'
import {
  ClearAppealVerdictServiceDecisionConfirmationInput,
  ConfirmAppealVerdictServiceDecisionInput,
  SyncAppealVerdictServiceStatusesInput,
  UpdateAppealVerdictAcquittalInput,
  UpdateAppealVerdictInput,
} from './dto/appealVerdict.input'
import { AppealVerdict } from './models/appealVerdict.model'

@UseGuards(JwtGraphQlAuthUserGuard)
@Resolver(() => AppealVerdict)
export class AppealVerdictResolver {
  constructor(
    private readonly auditTrailService: AuditTrailService,
    @Inject(LOGGER_PROVIDER)
    private readonly logger: Logger,
    private readonly backendService: BackendService,
    private readonly featureService: FeatureService,
  ) {}

  private assertVerdictAppealsAvailable() {
    if (this.featureService.isHidden(Feature.INDICTMENT_APPEAL)) {
      throw new ForbiddenException('Indictment appeals are not available')
    }
  }

  @Mutation(() => AppealVerdict)
  updateAppealVerdict(
    @Args('input', { type: () => UpdateAppealVerdictInput })
    input: UpdateAppealVerdictInput,
    @CurrentGraphQlUser() user: User,
  ): Promise<AppealVerdict> {
    this.assertVerdictAppealsAvailable()

    const { caseId, defendantId, ...update } = input

    this.logger.debug(
      `Updating appeal verdict of defendant ${defendantId} of case ${caseId}`,
    )

    return this.auditTrailService.audit(
      user.id,
      AuditedAction.UPDATE_APPEAL_VERDICT_SERVICE_DECISION,
      this.backendService.updateAppealVerdict(caseId, defendantId, update),
      caseId,
    )
  }

  @Mutation(() => [AppealVerdict])
  syncAppealVerdictServiceStatuses(
    @Args('input', { type: () => SyncAppealVerdictServiceStatusesInput })
    input: SyncAppealVerdictServiceStatusesInput,
    @CurrentGraphQlUser() user: User,
  ): Promise<AppealVerdict[]> {
    this.assertVerdictAppealsAvailable()

    this.logger.debug(
      `Syncing appeal verdict service statuses for case ${input.caseId}`,
    )

    return this.auditTrailService.audit(
      user.id,
      AuditedAction.SYNC_APPEAL_VERDICT_SERVICE_STATUSES,
      this.backendService.syncAppealVerdictServiceStatuses(input.caseId),
      input.caseId,
    )
  }

  @Mutation(() => AppealVerdict, { nullable: true })
  updateAppealVerdictAcquittal(
    @Args('input', { type: () => UpdateAppealVerdictAcquittalInput })
    input: UpdateAppealVerdictAcquittalInput,
    @CurrentGraphQlUser() user: User,
  ): Promise<AppealVerdict> {
    this.assertVerdictAppealsAvailable()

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

  @Mutation(() => [AppealVerdict])
  confirmAppealVerdictServiceDecision(
    @Args('input', { type: () => ConfirmAppealVerdictServiceDecisionInput })
    input: ConfirmAppealVerdictServiceDecisionInput,
    @CurrentGraphQlUser() user: User,
  ): Promise<AppealVerdict[]> {
    this.assertVerdictAppealsAvailable()

    this.logger.debug(
      `Confirming appeal verdict service decision for case ${input.caseId}`,
    )

    return this.auditTrailService.audit(
      user.id,
      AuditedAction.CONFIRM_APPEAL_VERDICT_SERVICE_DECISION,
      this.backendService.confirmAppealVerdictServiceDecision(input.caseId),
      input.caseId,
    )
  }

  @Mutation(() => [AppealVerdict])
  clearAppealVerdictServiceDecisionConfirmation(
    @Args('input', {
      type: () => ClearAppealVerdictServiceDecisionConfirmationInput,
    })
    input: ClearAppealVerdictServiceDecisionConfirmationInput,
    @CurrentGraphQlUser() user: User,
  ): Promise<AppealVerdict[]> {
    this.assertVerdictAppealsAvailable()

    this.logger.debug(
      `Clearing appeal verdict service decision confirmation for case ${input.caseId}`,
    )

    return this.auditTrailService.audit(
      user.id,
      AuditedAction.CLEAR_APPEAL_VERDICT_SERVICE_DECISION_CONFIRMATION,
      this.backendService.clearAppealVerdictServiceDecisionConfirmation(
        input.caseId,
      ),
      input.caseId,
    )
  }

  @Mutation(() => AppealVerdict, { nullable: true })
  updateAppealVerdictAcquittal(
    @Args('input', { type: () => UpdateAppealVerdictAcquittalInput })
    input: UpdateAppealVerdictAcquittalInput,
    @CurrentGraphQlUser() user: User,
  ): Promise<AppealVerdict> {
    this.assertVerdictAppealsAvailable()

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

@UseGuards(JwtGraphQlAuthUserGuard)
@Resolver(() => Defendant)
export class DefendantAppealVerdictResolver {
  constructor(private readonly featureService: FeatureService) {}

  @ResolveField('appealVerdicts', () => [AppealVerdict], { nullable: true })
  appealVerdicts(
    @Parent() defendant: Defendant,
    @CurrentGraphQlUser() user: User,
  ): AppealVerdict[] {
    if (
      this.featureService.isHidden(Feature.INDICTMENT_APPEAL) ||
      !(isPublicProsecutionOfficeUser(user) || isPublicProsecutionUser(user))
    ) {
      return []
    }

    return defendant.appealVerdicts ?? []
  }
}
