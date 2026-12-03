import { Sequelize } from 'sequelize-typescript'

import {
  BadRequestException,
  Body,
  Controller,
  Inject,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common'
import { InjectConnection } from '@nestjs/sequelize'
import { ApiOkResponse, ApiTags } from '@nestjs/swagger'

import type { Logger } from '@island.is/logging'
import { LOGGER_PROVIDER } from '@island.is/logging'

import {
  AuditedAction,
  AuditTrailService,
} from '@island.is/judicial-system/audit-trail'
import { TokenGuard } from '@island.is/judicial-system/auth'
import {
  messageEndpoint,
  MessageType,
} from '@island.is/judicial-system/message'
import { indictmentCases } from '@island.is/judicial-system/types'

import { getOrCreateTransaction } from '../../middleware'
import {
  CaseCompletedGuard,
  CaseExistsForUpdateGuard,
  CaseExistsGuard,
  CaseTypeGuard,
  CurrentCase,
} from '../case'
import { CurrentDefendant } from '../defendant'
import { DefendantNationalIdExistsGuard } from '../defendant/guards/defendantNationalIdExists.guard'
import { AppealVerdict, Case, Defendant } from '../repository'
import { DeliverDto } from './dto/deliver.dto'
import { InternalUpdateAppealVerdictDto } from './dto/internalUpdateAppealVerdict.dto'
import { PoliceUpdateAppealVerdictDto } from './dto/policeUpdateAppealVerdict.dto'
import { CurrentAppealVerdict } from './guards/appealVerdict.decorator'
import { AppealVerdictExistsGuard } from './guards/appealVerdictExists.guard'
import { AppealVerdictOnCaseGuard } from './guards/appealVerdictOnCase.guard'
import { DefendantAppealVerdictExistsGuard } from './guards/defendantAppealVerdictExists.guard'
import { ExternalPoliceAppealVerdictExistsGuard } from './guards/externalPoliceAppealVerdictExists.guard'
import { DeliverResponse } from './models/deliver.response'
import { validateAppealVerdictAppealUpdate } from './appealVerdict.helpers'
import { AppealVerdictService } from './appealVerdict.service'

@Controller('api/internal')
@ApiTags('internal appeal verdict')
@UseGuards(TokenGuard)
export class InternalAppealVerdictController {
  constructor(
    private readonly appealVerdictService: AppealVerdictService,
    private readonly auditTrailService: AuditTrailService,
    @InjectConnection() private readonly sequelize: Sequelize,
    @Inject(LOGGER_PROVIDER) private readonly logger: Logger,
  ) {}

  @UseGuards(
    CaseExistsGuard,
    new CaseTypeGuard(indictmentCases),
    AppealVerdictExistsGuard,
  )
  @Post(
    `case/:caseId/${
      messageEndpoint[
        MessageType.DELIVERY_TO_NATIONAL_COMMISSIONERS_OFFICE_APPEAL_VERDICT
      ]
    }/:appealVerdictId`,
  )
  @ApiOkResponse({
    type: DeliverResponse,
    description:
      'Delivers a COA verdict to the police centralized file service',
  })
  async deliverAppealVerdictToNationalCommissionersOffice(
    @Param('caseId') caseId: string,
    @Param('appealVerdictId') appealVerdictId: string,
    @CurrentCase() theCase: Case,
    @CurrentAppealVerdict() appealVerdict: AppealVerdict,
    @Body() deliverDto: DeliverDto,
  ): Promise<DeliverResponse> {
    this.logger.debug(
      `Delivering appeal verdict ${appealVerdictId} to the police centralized file service for case ${caseId}`,
    )

    // The service opens a short transaction per database step and commits it
    // before the next one. This route must not hold a connection across the
    // S3 download or the LOKE call: the pool is small, and a second connection
    // taken while this one is still open can stall every delivery.
    try {
      return await this.auditTrailService.audit(
        deliverDto.user.id,
        AuditedAction.DELIVER_TO_NATIONAL_COMMISSIONERS_OFFICE_APPEAL_VERDICT,
        this.appealVerdictService.deliverAppealVerdictToNationalCommissionersOffice(
          {
            theCase,
            appealVerdict,
            user: deliverDto.user,
          },
        ),
        caseId,
      )
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error
      }

      this.logger.error(
        `Failed to deliver appeal verdict ${appealVerdictId} to national commissioners office for case ${caseId}`,
        { error },
      )

      throw error
    }
  }

  @UseGuards(
    ExternalPoliceAppealVerdictExistsGuard,
    CaseExistsForUpdateGuard,
    AppealVerdictOnCaseGuard,
  )
  @Patch('appeal-verdict/:policeDocumentId')
  @ApiOkResponse({
    type: AppealVerdict,
    description: 'Updates COA verdict delivery status from the police',
  })
  async updateAppealVerdict(
    @Param('policeDocumentId') policeDocumentId: string,
    @CurrentAppealVerdict() appealVerdict: AppealVerdict,
    @CurrentCase() theCase: Case,
    @Body() update: PoliceUpdateAppealVerdictDto,
  ): Promise<AppealVerdict> {
    this.logger.info(
      `Updating appeal verdict by external police document id ${policeDocumentId} of ${theCase.id}`,
    )

    // Audited at the xrd-api boundary (UPDATE_APPEAL_VERDICT), same as
    // district verdict and appeal summons police updates — do not double-audit.
    const transaction = await getOrCreateTransaction(this.sequelize)

    return this.appealVerdictService.updatePoliceDelivery(
      appealVerdict,
      update,
      transaction,
    )
  }

  // The appeal decision is validated against the Court of Appeals ruling date
  // and written to the appeal verdict the guards found on the defendant, so
  // the case is read under FOR UPDATE and the guards after the read all
  // decide from that locked row.
  @UseGuards(
    CaseExistsForUpdateGuard,
    new CaseTypeGuard(indictmentCases),
    CaseCompletedGuard,
    DefendantNationalIdExistsGuard,
    DefendantAppealVerdictExistsGuard,
  )
  @Patch('/case/:caseId/defendant/:defendantNationalId/appeal-verdict-appeal')
  @ApiOkResponse({
    type: AppealVerdict,
    description: 'Updates defendant COA verdict appeal decision',
  })
  async updateAppealVerdictAppeal(
    @Param('caseId') caseId: string,
    @Param('defendantNationalId') _: string,
    @CurrentCase() theCase: Case,
    @CurrentDefendant() defendant: Defendant,
    @CurrentAppealVerdict() appealVerdict: AppealVerdict,
    @Body() appealVerdictAppeal: InternalUpdateAppealVerdictDto,
  ): Promise<AppealVerdict> {
    this.logger.debug(
      `Updating appeal verdict appeal for defendant ${defendant.id} in case ${caseId}`,
    )

    validateAppealVerdictAppealUpdate({
      caseId: theCase.id,
      appealRulingDate: theCase.verdictAppealCase?.appealRulingDate,
      appealVerdict,
    })

    // The transaction CaseExistsForUpdateGuard opened - see updateAppealVerdict.
    const transaction = await getOrCreateTransaction(this.sequelize)

    return this.appealVerdictService.updateAppealDecision(
      appealVerdict,
      appealVerdictAppeal,
      transaction,
    )
  }
}
