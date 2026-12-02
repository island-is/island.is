import { Sequelize } from 'sequelize-typescript'

import {
  Body,
  Controller,
  Inject,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common'
import { InjectConnection } from '@nestjs/sequelize'
import { ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger'

import type { Logger } from '@island.is/logging'
import { LOGGER_PROVIDER } from '@island.is/logging'

import {
  AuditedAction,
  AuditTrailService,
} from '@island.is/judicial-system/audit-trail'
import {
  CurrentHttpUser,
  JwtAuthUserGuard,
  RolesGuard,
  RolesRules,
} from '@island.is/judicial-system/auth'
import { indictmentCases, type User } from '@island.is/judicial-system/types'

import { publicProsecutorStaffRule } from '../../guards'
import { getOrCreateTransaction } from '../../middleware'
import {
  CaseCompletedGuard,
  CaseExistsForUpdateGuard,
  CaseExistsGuard,
  CaseTypeGuard,
  CaseWriteGuard,
  CurrentCase,
} from '../case'
import { DefendantExistsGuard } from '../defendant'
import { AppealVerdict, Case } from '../repository'
import { SendAppealVerdictToServiceDto } from './dto/sendAppealVerdictToService.dto'
import { UpdateAppealVerdictAcquittalDto } from './dto/updateAppealVerdictAcquittal.dto'
import { UpdateAppealVerdictDto } from './dto/updateAppealVerdict.dto'
import { UpdateAppealVerdictAcquittalDto } from './dto/updateAppealVerdictAcquittal.dto'
import { AppealVerdictService } from './appealVerdict.service'

@Controller('api/case/:caseId/appealVerdict')
@ApiTags('appeal verdicts')
@UseGuards(JwtAuthUserGuard, RolesGuard)
export class AppealVerdictController {
  constructor(
    private readonly appealVerdictService: AppealVerdictService,
    private readonly auditTrailService: AuditTrailService,
    @InjectConnection() private readonly sequelize: Sequelize,
    @Inject(LOGGER_PROVIDER) private readonly logger: Logger,
  ) {}

  @UseGuards(
    CaseExistsForUpdateGuard,
    new CaseTypeGuard(indictmentCases),
    CaseWriteGuard,
  )
  @RolesRules(publicProsecutorStaffRule)
  @Post('sendToService')
  @ApiCreatedResponse({
    type: AppealVerdict,
    isArray: true,
    description: 'Sends COA verdicts to electronic service for defendants',
  })
  async sendToService(
    @Param('caseId') caseId: string,
    @CurrentCase() theCase: Case,
    @CurrentHttpUser() user: User,
    @Body() dto: SendAppealVerdictToServiceDto,
  ): Promise<AppealVerdict[]> {
    this.logger.debug(`Sending COA verdicts to service for case ${caseId}`)

    const transaction = await getOrCreateTransaction(this.sequelize)

    return this.auditTrailService.audit(
      user.id,
      AuditedAction.SEND_APPEAL_VERDICT_TO_SERVICE,
      this.appealVerdictService.sendToService(
        theCase,
        dto.defendantIds,
        user,
        transaction,
      ),
      caseId,
    )
  }

  @UseGuards(
    CaseExistsForUpdateGuard,
    new CaseTypeGuard(indictmentCases),
    CaseWriteGuard,
  )
  @RolesRules(publicProsecutorStaffRule)
  @Post('confirmServiceDecision')
  @ApiOkResponse({
    type: AppealVerdict,
    isArray: true,
    description:
      'Records that public prosecution office staff confirmed the COA verdict service decision for every standing appellant',
  })
  async confirmServiceDecision(
    @Param('caseId') caseId: string,
    @CurrentCase() theCase: Case,
    @CurrentHttpUser() user: User,
  ): Promise<AppealVerdict[]> {
    this.logger.debug(
      `Confirming COA verdict service decision for case ${caseId}`,
    )

    const transaction = await getOrCreateTransaction(this.sequelize)

    return this.auditTrailService.audit(
      user.id,
      AuditedAction.CONFIRM_APPEAL_VERDICT_SERVICE_DECISION,
      this.appealVerdictService.confirmServiceDecision(theCase, transaction),
      caseId,
    )
  }

  @UseGuards(
    CaseExistsForUpdateGuard,
    new CaseTypeGuard(indictmentCases),
    CaseWriteGuard,
  )
  @RolesRules(publicProsecutorStaffRule)
  @Post('clearServiceDecisionConfirmation')
  @ApiOkResponse({
    type: AppealVerdict,
    isArray: true,
    description:
      'Clears the COA verdict service decision confirmation so staff can correct it',
  })
  async clearServiceDecisionConfirmation(
    @Param('caseId') caseId: string,
    @CurrentCase() theCase: Case,
    @CurrentHttpUser() user: User,
  ): Promise<AppealVerdict[]> {
    this.logger.debug(
      `Clearing COA verdict service decision confirmation for case ${caseId}`,
    )

    const transaction = await getOrCreateTransaction(this.sequelize)

    return this.auditTrailService.audit(
      user.id,
      AuditedAction.CLEAR_APPEAL_VERDICT_SERVICE_DECISION_CONFIRMATION,
      this.appealVerdictService.clearServiceDecisionConfirmation(
        theCase,
        transaction,
      ),
      caseId,
    )
  }

  @UseGuards(
    CaseExistsForUpdateGuard,
    new CaseTypeGuard(indictmentCases),
    CaseWriteGuard,
  )
  @RolesRules(publicProsecutorStaffRule)
  @Patch('defendant/:defendantId')
  @ApiOkResponse({
    type: AppealVerdict,
    description:
      'Updates the COA verdict service decision for a defendant before it is sent',
  })
  async update(
    @Param('caseId') caseId: string,
    @Param('defendantId') defendantId: string,
    @CurrentCase() theCase: Case,
    @CurrentHttpUser() user: User,
    @Body() dto: UpdateAppealVerdictDto,
  ): Promise<AppealVerdict> {
    this.logger.debug(
      `Updating COA verdict service decision of defendant ${defendantId} of case ${caseId}`,
    )

    const transaction = await getOrCreateTransaction(this.sequelize)

    return this.auditTrailService.audit(
      user.id,
      AuditedAction.UPDATE_APPEAL_VERDICT_SERVICE_DECISION,
      this.appealVerdictService.update(
        theCase,
        defendantId,
        dto,
        user,
        transaction,
      ),
      caseId,
    )
  }

  @UseGuards(
    CaseExistsGuard,
    new CaseTypeGuard(indictmentCases),
    CaseWriteGuard,
  )
  @RolesRules(publicProsecutorStaffRule)
  @Post('syncServiceStatuses')
  @ApiOkResponse({
    type: AppealVerdict,
    isArray: true,
    description:
      'Syncs COA verdict service statuses from the police for waiting defendants',
  })
  async syncServiceStatuses(
    @Param('caseId') caseId: string,
    @CurrentCase() theCase: Case,
    @CurrentHttpUser() user: User,
  ): Promise<AppealVerdict[]> {
    this.logger.debug(`Syncing COA verdict service statuses for case ${caseId}`)

    return this.auditTrailService.audit(
      user.id,
      AuditedAction.SYNC_APPEAL_VERDICT_SERVICE_STATUSES,
      this.appealVerdictService.syncServiceStatusesForCase(theCase, user, () =>
        getOrCreateTransaction(this.sequelize),
      ),
      caseId,
    )
  }

  // Records whether the court of appeals verdict acquitted the defendant. Only
  // the public prosecution office keeps this record.
  @UseGuards(
    CaseExistsForUpdateGuard,
    new CaseTypeGuard(indictmentCases),
    CaseWriteGuard,
    DefendantExistsGuard,
    CaseCompletedGuard,
  )
  @RolesRules(publicProsecutorStaffRule)
  @Patch('defendant/:defendantId/acquittal')
  @ApiOkResponse({
    type: AppealVerdict,
    description:
      'Records whether the court of appeals verdict acquitted the defendant. The body is empty when no acquittal was recorded and there is none to remove',
  })
  async updateAcquittal(
    @Param('caseId') caseId: string,
    @Param('defendantId') defendantId: string,
    @CurrentCase() theCase: Case,
    @CurrentHttpUser() user: User,
    @Body() dto: UpdateAppealVerdictAcquittalDto,
  ): Promise<AppealVerdict | null> {
    this.logger.debug(
      `Updating the COA verdict acquittal of defendant ${defendantId} of case ${caseId}`,
    )

    const transaction = await getOrCreateTransaction(this.sequelize)

    return this.auditTrailService.audit(
      user.id,
      AuditedAction.UPDATE_APPEAL_VERDICT_ACQUITTAL,
      this.appealVerdictService.updateAcquittal(
        theCase,
        defendantId,
        dto.isAcquittedByPublicProsecutionOffice,
        transaction,
      ),
      caseId,
    )
  }
}
