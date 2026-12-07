import { Base64 } from 'js-base64'
import { Transaction } from 'sequelize'
import { Sequelize } from 'sequelize-typescript'

import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { InjectConnection } from '@nestjs/sequelize'

import type { Logger } from '@island.is/logging'
import { LOGGER_PROVIDER } from '@island.is/logging'

import { MessageType } from '@island.is/judicial-system/message'
import {
  AppealCaseState,
  CaseFileCategory,
  DocumentDeliveryReceiverType,
  DocumentDeliverySupplementCode,
  isStandingVerdictAppellant,
  isVerdictInfoChanged,
  PoliceFileTypeCode,
  ServiceRequirement,
  type User,
  VerdictServiceStatus,
} from '@island.is/judicial-system/types'

import { getCaseFileHash } from '../../formatters'
import { queueMessagesAfterCommit } from '../../middleware'
import { standingVerdictAppellants } from '../appeal-case'
import { FileService } from '../file'
import { isFileTooLargeForPolice, PoliceService } from '../police'
import {
  AppealVerdict,
  AppealVerdictRepositoryService,
  Case,
  CaseRepositoryService,
} from '../repository'
import { InternalUpdateAppealVerdictDto } from './dto/internalUpdateAppealVerdict.dto'
import { PoliceUpdateAppealVerdictDto } from './dto/policeUpdateAppealVerdict.dto'
import { UpdateAppealVerdictDto } from './dto/updateAppealVerdict.dto'
import { DeliverResponse } from './models/deliver.response'

// A NOT_APPLICABLE row must record the defendant's appeal decision before it
// can be confirmed. An acquittal-only row has no service decision yet.
const isServiceDecisionComplete = (appealVerdict: AppealVerdict): boolean => {
  switch (appealVerdict.serviceRequirement) {
    case ServiceRequirement.REQUIRED:
    case ServiceRequirement.NOT_REQUIRED:
      return true
    case ServiceRequirement.NOT_APPLICABLE:
      return Boolean(appealVerdict.appealDecision)
    default:
      return false
  }
}

// A REQUIRED verdict is handed to service once. A row already stamped as sent,
// or already with the police, is not queued again.
const needsHandOffToService = (appealVerdict: AppealVerdict): boolean =>
  appealVerdict.serviceRequirement === ServiceRequirement.REQUIRED &&
  !appealVerdict.sentToServiceDate &&
  !appealVerdict.externalPoliceDocumentId

@Injectable()
export class AppealVerdictService {
  constructor(
    private readonly appealVerdictRepositoryService: AppealVerdictRepositoryService,
    private readonly caseRepositoryService: CaseRepositoryService,
    private readonly fileService: FileService,
    private readonly policeService: PoliceService,
    @Inject(LOGGER_PROVIDER) private readonly logger: Logger,
    @InjectConnection() private readonly sequelize: Sequelize,
  ) {}

  findById(appealVerdictId: string, transaction?: Transaction) {
    return this.appealVerdictRepositoryService.findById(appealVerdictId, {
      transaction,
    })
  }

  async findByExternalPoliceDocumentId(externalPoliceDocumentId: string) {
    return this.appealVerdictRepositoryService.findByExternalPoliceDocumentId(
      externalPoliceDocumentId,
    )
  }

  // Records whether the court of appeals verdict acquitted the defendant. The
  // record is independent of the verdict's service, so it may create the row
  // before a service decision exists and stays writable after it is sent.
  async updateAcquittal(
    theCase: Case,
    defendantId: string,
    isAcquittedByPublicProsecutionOffice: boolean,
    transaction: Transaction,
  ): Promise<AppealVerdict | null> {
    const appealCase = theCase.verdictAppealCase

    if (!appealCase) {
      throw new BadRequestException(
        `Case ${theCase.id} has no verdict appeal case`,
      )
    }

    if (appealCase.appealState !== AppealCaseState.COMPLETED) {
      throw new BadRequestException(
        `Verdict appeal case ${appealCase.id} must be completed before an acquittal can be recorded on the COA verdict`,
      )
    }

    // The court of appeals verdict counts only for the defendants party to the
    // appeal; the others keep the district court verdict and its record.
    if (!isStandingVerdictAppellant(appealCase.appealEventLogs, defendantId)) {
      throw new BadRequestException(
        `Defendant ${defendantId} is not a party to verdict appeal case ${appealCase.id}`,
      )
    }

    const existing =
      await this.appealVerdictRepositoryService.findByDefendantIdForUpdate(
        defendantId,
        { transaction },
      )

    if (existing) {
      return this.appealVerdictRepositoryService.update(
        existing.id,
        { isAcquittedByPublicProsecutionOffice },
        { transaction },
      )
    }

    // No row means no acquittal is recorded, which is what the caller asks
    // for. Creating one would leave a row with nothing on it.
    if (!isAcquittedByPublicProsecutionOffice) {
      return null
    }

    return this.appealVerdictRepositoryService.create(
      {
        caseId: theCase.id,
        appealCaseId: appealCase.id,
        defendantId,
        isAcquittedByPublicProsecutionOffice,
      },
      { transaction },
    )
  }

  // Staff record the service decision before the verdict is sent. Not-required
  // outcomes never go to LOKE, so this persists the row without queuing a
  // delivery; confirmServiceDecision is the only path that hands a verdict to
  // police.
  async update(
    theCase: Case,
    defendantId: string,
    dto: UpdateAppealVerdictDto,
    transaction: Transaction,
  ): Promise<AppealVerdict> {
    const appealCase = theCase.verdictAppealCase

    if (!appealCase) {
      throw new BadRequestException(
        `Case ${theCase.id} has no verdict appeal case`,
      )
    }

    if (appealCase.appealState !== AppealCaseState.COMPLETED) {
      throw new BadRequestException(
        `Verdict appeal case ${appealCase.id} must be completed before the COA verdict service decision can be updated`,
      )
    }

    const isStandingAppellant = standingVerdictAppellants(appealCase).some(
      (appellant) => appellant.defendantId === defendantId,
    )

    if (!isStandingAppellant) {
      throw new BadRequestException(
        `Defendant ${defendantId} is not a party to verdict appeal case ${appealCase.id}`,
      )
    }

    // Lock before reading externalPoliceDocumentId so a concurrent deliver
    // that just wrote the police id cannot be overwritten by this update.
    const existing =
      await this.appealVerdictRepositoryService.findByDefendantIdForUpdate(
        defendantId,
        { transaction },
      )

    // Once LOKE has the document the police own the row.
    if (existing?.externalPoliceDocumentId) {
      throw new BadRequestException(
        `Appeal verdict for defendant ${defendantId} has already been sent to service and can no longer be updated`,
      )
    }

    // The attempt date is committed before LOKE is called. A correction after
    // that would leave the retry sending a decision staff had just withdrawn.
    if (existing?.policeDeliveryAttemptedDate) {
      throw new BadRequestException(
        `Appeal verdict for defendant ${defendantId} is already being sent to service and can no longer be corrected`,
      )
    }

    // Confirmation locks the decision until staff clear it via correct-decision.
    // The UI disables radios after confirm; this keeps a direct PATCH honest too.
    if (existing?.serviceDecisionConfirmedDate) {
      throw new BadRequestException(
        `Appeal verdict for defendant ${defendantId} has a confirmed service decision and can no longer be updated`,
      )
    }

    const serviceRequirement =
      dto.serviceRequirement ?? existing?.serviceRequirement ?? undefined

    // An appeal decision only applies when the verdict needs no service, and
    // information for the defendant only applies when it is served.
    const appealDecision =
      serviceRequirement &&
      serviceRequirement !== ServiceRequirement.NOT_APPLICABLE
        ? null
        : dto.appealDecision
    const serviceInformationForDefendant =
      serviceRequirement && serviceRequirement !== ServiceRequirement.REQUIRED
        ? null
        : dto.serviceInformationForDefendant

    // Correcting away from REQUIRED must clear the send stamp so a queued
    // delivery that later no-ops (see deliver) cannot leave the UI locked.
    const clearSentToServiceDate =
      dto.serviceRequirement !== undefined &&
      dto.serviceRequirement !== ServiceRequirement.REQUIRED &&
      existing?.sentToServiceDate

    const data = {
      ...(dto.serviceRequirement !== undefined && {
        serviceRequirement: dto.serviceRequirement,
      }),
      ...(appealDecision !== undefined && { appealDecision }),
      ...(serviceInformationForDefendant !== undefined && {
        serviceInformationForDefendant,
      }),
    }

    // sentToServiceDate: null is update-only (CreateAppealVerdict rejects null).
    return existing
      ? this.appealVerdictRepositoryService.update(
          existing.id,
          {
            ...data,
            ...(clearSentToServiceDate && { sentToServiceDate: null }),
          },
          { transaction },
        )
      : this.appealVerdictRepositoryService.create(
          {
            caseId: theCase.id,
            appealCaseId: appealCase.id,
            defendantId,
            ...data,
          },
          { transaction },
        )
  }

  // Confirming stamps every standing appellant's row and, in the same
  // transaction, hands each REQUIRED verdict that has not been sent yet to
  // service. Deliveries are only queued after commit, so a failed confirm never
  // leaves a verdict on its way to police while the decision stays unconfirmed.
  async confirmServiceDecision(
    theCase: Case,
    user: User,
    transaction: Transaction,
  ): Promise<AppealVerdict[]> {
    const standingDefendantIds = this.getStandingDefendantIds(theCase)
    const confirmedDate = new Date()
    const confirmed: AppealVerdict[] = []

    for (const defendantId of standingDefendantIds) {
      const existing =
        await this.appealVerdictRepositoryService.findByDefendantIdForUpdate(
          defendantId,
          { transaction },
        )

      if (!existing || !isServiceDecisionComplete(existing)) {
        throw new BadRequestException(
          `Appeal verdict for defendant ${defendantId} must be decided before the service decision can be confirmed`,
        )
      }

      const handOffToService = needsHandOffToService(existing)

      if (handOffToService) {
        this.assertCanHandOffToService(theCase, defendantId)
      }

      const updated = await this.appealVerdictRepositoryService.update(
        existing.id,
        {
          serviceDecisionConfirmedDate: confirmedDate,
          ...(handOffToService && { sentToServiceDate: confirmedDate }),
        },
        { transaction },
      )

      if (handOffToService) {
        queueMessagesAfterCommit({
          type: MessageType.DELIVERY_TO_NATIONAL_COMMISSIONERS_OFFICE_APPEAL_VERDICT,
          user,
          caseId: theCase.id,
          elementId: updated.id,
        })
      }

      confirmed.push(updated)
    }

    return confirmed
  }

  // Clears the confirmation stamp when staff correct the decision so the
  // overview unlocks again after reload until they re-confirm. For rows not
  // yet with police, also clear the send stamp so a delivery already queued
  // at confirm drains without sending, and re-confirm can hand off again.
  async clearServiceDecisionConfirmation(
    theCase: Case,
    transaction: Transaction,
  ): Promise<AppealVerdict[]> {
    const standingDefendantIds = this.getStandingDefendantIds(theCase)
    const cleared: AppealVerdict[] = []

    for (const defendantId of standingDefendantIds) {
      const existing =
        await this.appealVerdictRepositoryService.findByDefendantIdForUpdate(
          defendantId,
          { transaction },
        )

      if (existing) {
        if (
          existing.policeDeliveryAttemptedDate &&
          !existing.externalPoliceDocumentId
        ) {
          throw new BadRequestException(
            `Appeal verdict for defendant ${defendantId} is already being sent to service and can no longer be corrected`,
          )
        }

        // Once LOKE owns the row the police document id stays. Only cancel a
        // pending send that has not been handed to LOKE yet.
        const clearPendingSend =
          !existing.externalPoliceDocumentId && existing.sentToServiceDate

        cleared.push(
          await this.appealVerdictRepositoryService.update(
            existing.id,
            {
              serviceDecisionConfirmedDate: null,
              ...(clearPendingSend && { sentToServiceDate: null }),
            },
            { transaction },
          ),
        )
      }
    }

    return cleared
  }

  private getStandingDefendantIds(theCase: Case): string[] {
    const appealCase = theCase.verdictAppealCase

    if (!appealCase) {
      throw new BadRequestException(
        `Case ${theCase.id} has no verdict appeal case`,
      )
    }

    // Completing the appeal stamps VERDICT_APPEAL_RULING. Sending earlier
    // would hand LOKE the unstamped file, and a row with an external police
    // id cannot be re-sent to correct it.
    if (appealCase.appealState !== AppealCaseState.COMPLETED) {
      throw new BadRequestException(
        `Verdict appeal case ${appealCase.id} must be completed before the COA verdict service decision can be confirmed`,
      )
    }

    const standingDefendantIds = standingVerdictAppellants(appealCase).map(
      (appellant) => appellant.defendantId,
    )

    if (standingDefendantIds.length === 0) {
      throw new BadRequestException(
        `Verdict appeal case ${appealCase.id} has no standing appellants to confirm`,
      )
    }

    return standingDefendantIds
  }

  private assertCanHandOffToService(theCase: Case, defendantId: string) {
    const rulingFile = theCase.caseFiles?.find(
      (caseFile) =>
        caseFile.category === CaseFileCategory.VERDICT_APPEAL_RULING,
    )

    if (!rulingFile) {
      throw new NotFoundException(
        `COA ruling file not found for case ${theCase.id}`,
      )
    }

    const defendant = theCase.defendants?.find((row) => row.id === defendantId)

    if (!defendant) {
      throw new BadRequestException(
        `Defendant ${defendantId} was not found on case ${theCase.id}`,
      )
    }

    if (defendant.noNationalId || !defendant.nationalId) {
      throw new BadRequestException(
        `National id is required for defendant ${defendantId} when sending a COA verdict to service`,
      )
    }
  }

  async deliverAppealVerdictToNationalCommissionersOffice({
    theCase,
    appealVerdict,
    user,
  }: {
    theCase: Case
    appealVerdict: AppealVerdict
    user: User
  }): Promise<DeliverResponse> {
    // Read and release the row before the S3 download. A later locked re-check
    // commits policeDeliveryAttemptedDate immediately before LOKE, so this
    // read must not still be holding the row.
    const locked = await this.sequelize.transaction(async (readTransaction) => {
      const row = await this.appealVerdictRepositoryService.findByIdForUpdate(
        appealVerdict.id,
        { transaction: readTransaction },
      )

      if (!row) {
        throw new NotFoundException(
          `Appeal verdict ${appealVerdict.id} was not found`,
        )
      }

      if (row.externalPoliceDocumentId) {
        return null
      }

      // Staff may correct the decision after confirm queues delivery but
      // before this read. Drain without sending in that case. The re-check
      // immediately before LOKE commits policeDeliveryAttemptedDate, and a
      // retry must call LOKE again even if the decision was corrected or
      // the police id write rolled back.
      if (
        !row.policeDeliveryAttemptedDate &&
        (row.serviceRequirement !== ServiceRequirement.REQUIRED ||
          !row.sentToServiceDate)
      ) {
        this.logger.info(
          `Skipping COA verdict delivery for appeal verdict ${row.id}: serviceRequirement=${row.serviceRequirement}, sentToServiceDate=${row.sentToServiceDate}`,
        )
        return null
      }

      return row
    })

    if (!locked) {
      return { delivered: true }
    }
    let deliveryAttemptCommitted = false

    if (theCase.verdictAppealCase?.appealState !== AppealCaseState.COMPLETED) {
      throw new BadRequestException(
        `Verdict appeal case ${
          theCase.verdictAppealCase?.id ?? 'unknown'
        } must be completed before the COA verdict can be delivered to national commissioners office`,
      )
    }

    const defendant = theCase.defendants?.find(
      (row) => row.id === locked.defendantId,
    )

    if (!defendant) {
      throw new NotFoundException(
        `Defendant ${locked.defendantId} was not found on case ${theCase.id}`,
      )
    }

    if (defendant.noNationalId || !defendant.nationalId) {
      throw new BadRequestException(
        `National id is required for defendant ${defendant.id} when delivering a COA verdict to national commissioners office`,
      )
    }

    try {
      const rulingFile = theCase.caseFiles?.find(
        (caseFile) =>
          caseFile.category === CaseFileCategory.VERDICT_APPEAL_RULING,
      )

      if (!rulingFile) {
        throw new NotFoundException(
          `COA ruling file not found for case ${theCase.id}`,
        )
      }

      const rulingPdf = await this.fileService.getCaseFileFromS3(
        theCase,
        rulingFile,
      )
      // Stamping writes the hash to the case-file row, not the in-memory
      // rulingFile. Hash the buffer that is actually sent so the appeal
      // verdict row matches the document LOKE received.
      const { hash, hashAlgorithm } = getCaseFileHash(rulingPdf)

      const appealCaseNumber =
        theCase.verdictAppealCase?.appealCaseNumber ?? theCase.courtCaseNumber
      const documentName = `Dómur Landsréttar í máli ${appealCaseNumber}`

      // Own transaction, committed before the attempt-date transaction, so
      // the ancestor read does not sit on a connection through LOKE.
      const originalAncestorCaseId = await this.sequelize.transaction(
        (ancestorTransaction) =>
          this.caseRepositoryService.findOriginalAncestorId(theCase, {
            transaction: ancestorTransaction,
          }),
      )

      const policeCaseNumbers = theCase.policeCaseNumbers?.filter(Boolean) ?? []

      // Re-read under the row lock after the S3 download. A correction that
      // committed in that gap drains the send. Committing the attempt date in
      // this same transaction means LOKE is only called once a correction can
      // no longer clear the send stamp. The order-by date comes from this
      // row, so a reconfirm during the download is the date police receive.
      const handedOffAt = await this.sequelize.transaction(
        async (sendTransaction) => {
          const current =
            await this.appealVerdictRepositoryService.findByIdForUpdate(
              locked.id,
              { transaction: sendTransaction },
            )

          if (!current || current.externalPoliceDocumentId) {
            return null
          }

          if (
            !current.policeDeliveryAttemptedDate &&
            (current.serviceRequirement !== ServiceRequirement.REQUIRED ||
              !current.sentToServiceDate)
          ) {
            this.logger.info(
              `Skipping COA verdict delivery for appeal verdict ${current.id}: serviceRequirement=${current.serviceRequirement}, sentToServiceDate=${current.sentToServiceDate}`,
            )
            return null
          }

          const attemptedAt = current.policeDeliveryAttemptedDate ?? new Date()

          if (!current.policeDeliveryAttemptedDate) {
            await this.appealVerdictRepositoryService.update(
              current.id,
              { policeDeliveryAttemptedDate: attemptedAt },
              { transaction: sendTransaction },
            )
          }

          // Prefer the confirm stamp. A retry keeps that same stamp because a
          // correction is rejected once the attempt date is set.
          return current.sentToServiceDate ?? attemptedAt
        },
      )

      if (!handedOffAt) {
        return { delivered: true }
      }

      deliveryAttemptCommitted = true

      const orderByDate = new Date(handedOffAt)
      orderByDate.setMonth(orderByDate.getMonth() + 2)

      const createdDocument = await this.policeService.createDocument({
        caseId: theCase.id,
        defendantId: defendant.id,
        user,
        documentName,
        documentFiles: [
          {
            name: rulingFile.name,
            documentBase64: Base64.btoa(rulingPdf.toString('binary')),
          },
        ],
        documentDates: [
          { code: 'ORDER_BY_DATE', value: orderByDate },
          ...(theCase.verdictAppealCase?.appealRulingDate
            ? [
                {
                  code: 'RULING_DATE',
                  value: theCase.verdictAppealCase.appealRulingDate,
                },
              ]
            : []),
        ],
        fileTypeCode: PoliceFileTypeCode.APPEAL_VERDICT,
        caseSupplements: [
          { code: 'RVG_CASE_ID', value: originalAncestorCaseId },
          { code: 'RVG_DOCUMENT_ID', value: locked.id },
          { code: 'RECEIVER_SSN', value: defendant.nationalId },
          {
            code: DocumentDeliverySupplementCode.RECEIVER_TYPE,
            value: DocumentDeliveryReceiverType.DEFENDANT,
          },
          ...(appealCaseNumber
            ? [
                {
                  code: 'VERDICT_COURT_CASE_NUMBER',
                  value: appealCaseNumber,
                },
              ]
            : []),
          ...(policeCaseNumbers.length
            ? [
                {
                  code: 'POLICE_CASE_NUMBERS',
                  value: policeCaseNumbers.join(','),
                },
              ]
            : []),
          ...(theCase.prosecutorsOffice?.name
            ? [
                {
                  code: 'PROSECUTOR_OFFICE',
                  value: theCase.prosecutorsOffice.name,
                },
              ]
            : []),
        ],
      })

      // Committed on its own. A failure here leaves the attempt date set, so
      // the retry calls LOKE again and can record the id.
      await this.sequelize.transaction((writeTransaction) =>
        this.appealVerdictRepositoryService.update(
          locked.id,
          {
            ...createdDocument,
            hash,
            hashAlgorithm,
          },
          { transaction: writeTransaction },
        ),
      )

      return { delivered: true }
    } catch (error) {
      if (isFileTooLargeForPolice(error)) {
        // LOKE rejected the file, so the pre-call attempt date must not keep
        // leiðrétta from clearing the send stamp. A failed cleanup must retry:
        // reporting success would leave the date set and block another send.
        if (deliveryAttemptCommitted) {
          await this.sequelize.transaction(async (clearTransaction) => {
            await this.appealVerdictRepositoryService.update(
              locked.id,
              { policeDeliveryAttemptedDate: null },
              { transaction: clearTransaction },
            )
          })
        }

        return { delivered: true }
      }

      this.logger.error(
        'Error delivering appeal verdict to the national commissioners office',
        error,
      )

      throw error
    }
  }

  async updatePoliceDelivery(
    appealVerdict: AppealVerdict,
    update: PoliceUpdateAppealVerdictDto,
    transaction: Transaction,
  ): Promise<AppealVerdict> {
    // Same as district verdict police update: persist appealDecision from the
    // police payload without inventing an appealDate here.
    return this.appealVerdictRepositoryService.update(
      appealVerdict.id,
      {
        serviceStatus: update.serviceStatus,
        serviceDate: update.serviceDate,
        servedBy: update.servedBy,
        comment: update.comment,
        deliveredToDefenderNationalId: update.deliveredToDefenderNationalId,
        appealDecision: update.appealDecision,
      },
      { transaction },
    )
  }

  // The defendant's own decision from the app. Unlike update, which staff use
  // before the verdict is sent, this stays open after the police hold the
  // document and writes nothing but the appeal decision.
  async updateAppealDecision(
    appealVerdict: AppealVerdict,
    update: InternalUpdateAppealVerdictDto,
    transaction: Transaction,
  ): Promise<AppealVerdict> {
    return this.appealVerdictRepositoryService.update(
      appealVerdict.id,
      { appealDecision: update.appealDecision },
      { transaction },
    )
  }

  async syncServiceStatusesForCase(
    theCase: Case,
    user: User,
    getTransaction: () => Promise<Transaction>,
  ): Promise<AppealVerdict[]> {
    const rows = await this.appealVerdictRepositoryService.findByCaseId(
      theCase.id,
    )

    const pulls: Array<{
      appealVerdict: AppealVerdict
      update: {
        serviceStatus?: VerdictServiceStatus
        serviceDate?: Date
        servedBy?: string
        comment?: string
        deliveredToDefenderNationalId?: string
      }
    }> = []

    for (const appealVerdict of rows) {
      if (
        !appealVerdict.externalPoliceDocumentId ||
        appealVerdict.serviceStatus
      ) {
        continue
      }

      let policeInfo
      try {
        policeInfo = await this.policeService.getVerdictDocumentStatus(
          appealVerdict.externalPoliceDocumentId,
          user,
        )
      } catch (reason) {
        this.logger.warn(
          `Failed to sync status of appeal verdict ${appealVerdict.id}`,
          { reason },
        )
        continue
      }

      // PoliceDocumentInfo uses defenderNationalId; the appeal verdict row
      // stores deliveredToDefenderNationalId — map both ways at this boundary.
      if (
        !isVerdictInfoChanged(policeInfo, {
          serviceStatus: appealVerdict.serviceStatus ?? undefined,
          serviceDate: appealVerdict.serviceDate ?? undefined,
          servedBy: appealVerdict.servedBy ?? undefined,
          comment: appealVerdict.comment ?? undefined,
          defenderNationalId:
            appealVerdict.deliveredToDefenderNationalId ?? undefined,
        })
      ) {
        continue
      }

      pulls.push({
        appealVerdict,
        update: {
          serviceStatus: policeInfo.serviceStatus,
          serviceDate: policeInfo.serviceDate,
          servedBy: policeInfo.servedBy,
          comment: policeInfo.comment,
          deliveredToDefenderNationalId: policeInfo.defenderNationalId,
        },
      })
    }

    if (pulls.length === 0) {
      return []
    }

    const transaction = await getTransaction()
    const updated: AppealVerdict[] = []

    for (const pull of pulls) {
      const recorded =
        await this.appealVerdictRepositoryService.recordServiceStatusIfUnset(
          pull.appealVerdict.id,
          pull.update,
          { transaction },
        )

      if (recorded) {
        updated.push(recorded)
      }
    }

    return updated
  }
}
