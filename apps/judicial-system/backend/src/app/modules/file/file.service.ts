import { Base64 } from 'js-base64'
import { Transaction } from 'sequelize'
import { v4 as uuid, validate as isUuid } from 'uuid'

import {
  BadRequestException,
  ForbiddenException,
  forwardRef,
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common'

import type { Logger } from '@island.is/logging'
import { LOGGER_PROVIDER } from '@island.is/logging'
import type { ConfigType } from '@island.is/nest/config'

import {
  caseFileDownloadName,
  stripPdfExtension,
} from '@island.is/judicial-system/formatters'
import { MessageType } from '@island.is/judicial-system/message'
import {
  AppealCaseState,
  AppealCaseTransition,
  AppealCaseType,
  CaseFileCategory,
  CaseFileState,
  CaseOrigin,
  CaseState,
  CourtDocumentType,
  EventType,
  findAppealStatementDeadline,
  hasFiledAppealStatement,
  indictmentAdditionalCaseFileCategories,
  isCompletedCase,
  isDistrictCourtUser,
  isIndictmentCase,
  isRequestCase,
  isRulingOrderWithoutDocument,
  isVerdictAppealConfirmed,
  type User,
} from '@island.is/judicial-system/types'

import { nowFactory } from '../../factories'
import { createConfirmedPdf, getCaseFileHash } from '../../formatters'
import { hasConfirmableCaseFileCategories } from '../../formatters/confirmation/confirmedPdf'
import { queueMessagesAfterCommit, registerAfterCommit } from '../../middleware'
import {
  findAppealCaseOfCaseFile,
  isVerdictAppealOver,
  transitionAppealCase,
} from '../appeal-case'
import { AwsS3Service } from '../aws-s3'
import { InternalCaseService } from '../case/internalCase.service'
import { CourtDocumentFolder, CourtService } from '../court'
import { PoliceDocumentType } from '../police'
import {
  AppealCase,
  AppealCaseRepositoryService,
  Case,
  CaseFile,
  CaseFileRepositoryService,
  CourtDocumentRepositoryService,
  EventLog,
  UpdateCaseFile,
} from '../repository'
import { AttachRulingOrderDocumentDto } from './dto/attachRulingOrderDocument.dto'
import { CreateFileDto } from './dto/createFile.dto'
import { CreatePresignedPostDto } from './dto/createPresignedPost.dto'
import { UpdateFileDto } from './dto/updateFile.dto'
import { canUserAccessCaseFileCategory } from './guards/caseFileCategory'
import { DeleteFileResponse } from './models/deleteFile.response'
import { DeliverResponse } from './models/deliver.response'
import { PresignedPost } from './models/presignedPost.model'
import { SignedUrl } from './models/signedUrl.model'
import { UploadFileToCourtResponse } from './models/uploadFileToCourt.response'
import { fileModuleConfig } from './file.config'

// Party ids are stamped by the defendant / civil-claimant create routes, not
// by CreateFileDto (the case-level body). Callers and specs that pass a
// party-scoped create use this shape.
export interface CreateFile extends CreateFileDto {
  defendantId?: string
  civilClaimantId?: string
}

// File keys have the following format:
// <uuid>/<uuid>/<filename>
// As uuid-s have length 36, the filename starts at position 82 in the key.
const NAME_BEGINS_INDEX = 74
const UUID_LENGTH = 36

// There is one court of appeals, and no judge or institution is recorded on a
// verdict appeal's conclusion to read its name from.
const COURT_OF_APPEALS_NAME = 'Landsréttur'

@Injectable()
export class FileService {
  private throttle = Promise.resolve('')

  constructor(
    private readonly courtService: CourtService,
    private readonly awsS3Service: AwsS3Service,
    private readonly caseFileRepositoryService: CaseFileRepositoryService,
    private readonly courtDocumentRepositoryService: CourtDocumentRepositoryService,
    private readonly appealCaseRepositoryService: AppealCaseRepositoryService,
    @Inject(forwardRef(() => InternalCaseService))
    private readonly internalCaseService: InternalCaseService,
    @Inject(fileModuleConfig.KEY)
    private readonly config: ConfigType<typeof fileModuleConfig>,
    @Inject(LOGGER_PROVIDER) private readonly logger: Logger,
  ) {}

  private async deleteFileFromDatabase(
    fileId: string,
    transaction?: Transaction,
  ): Promise<boolean> {
    this.logger.debug(`Deleting file ${fileId} from the database`)

    const numberOfAffectedRows =
      await this.caseFileRepositoryService.updateById(
        fileId,
        { state: CaseFileState.DELETED, isKeyAccessible: false },
        { transaction },
      )

    if (numberOfAffectedRows !== 1) {
      // Tolerate failure, but log error
      this.logger.error(
        `Unexpected number of rows (${numberOfAffectedRows}) affected when deleting case file ${fileId}`,
      )
    }

    return numberOfAffectedRows > 0
  }

  // The key of a file being registered names an object the client has just
  // uploaded for this case: the case id, a uuid of its own and the file name
  // (see createPresignedPost). A key belongs to the one file it was issued
  // for, so a key that a live case file already holds is refused.
  private async verifyKeyForNewCaseFile(
    theCase: Case,
    key: string,
    transaction: Transaction,
  ): Promise<void> {
    const prefix = `${theCase.id}/`
    const uploadId = key.slice(prefix.length, prefix.length + UUID_LENGTH)
    const fileName = key.slice(prefix.length + UUID_LENGTH + 1)

    if (
      !key.startsWith(prefix) ||
      !isUuid(uploadId) ||
      key[prefix.length + UUID_LENGTH] !== '/' ||
      fileName.length === 0
    ) {
      throw new BadRequestException(
        `${key} is not a valid key for case ${theCase.id}`,
      )
    }

    if (
      await this.caseFileRepositoryService.existsLiveByKey(key, { transaction })
    ) {
      throw new BadRequestException(
        `${key} already belongs to a case file and cannot be registered again`,
      )
    }
  }

  private async tryDeleteFileFromS3(
    theCase: Case,
    file: CaseFile,
  ): Promise<boolean> {
    this.logger.debug(`Attempting to delete file ${file.key} from AWS S3`)

    return this.awsS3Service
      .deleteObject(theCase.type, file.key)
      .catch((reason) => {
        // Tolerate failure, but log what happened
        this.logger.error(
          `Could not delete file ${file.id} of case ${file.caseId} from AWS S3`,
          { reason },
        )

        return false
      })
  }

  private getCourtDocumentFolder(file: CaseFile) {
    let courtDocumentFolder: CourtDocumentFolder

    switch (file.category) {
      case CaseFileCategory.COURT_RECORD:
      case CaseFileCategory.RULING:
      case CaseFileCategory.COURT_INDICTMENT_RULING_ORDER:
        courtDocumentFolder = CourtDocumentFolder.COURT_DOCUMENTS
        break
      case CaseFileCategory.CASE_FILE:
      case CaseFileCategory.PROSECUTOR_CASE_FILE:
      case CaseFileCategory.DEFENDANT_CASE_FILE:
      case CaseFileCategory.INDEPENDENT_DEFENDANT_CASE_FILE:
      case CaseFileCategory.CIVIL_CLAIMANT_LEGAL_SPOKESPERSON_CASE_FILE:
      case CaseFileCategory.CIVIL_CLAIMANT_SPOKESPERSON_CASE_FILE:
      case CaseFileCategory.COURT_CASE_FILE:
      case CaseFileCategory.CRIMINAL_RECORD:
      case CaseFileCategory.COST_BREAKDOWN:
      case CaseFileCategory.CIVIL_CLAIM:
      case undefined:
      case null:
        courtDocumentFolder = CourtDocumentFolder.CASE_DOCUMENTS
        break
      case CaseFileCategory.PROSECUTOR_APPEAL_BRIEF:
      case CaseFileCategory.PROSECUTOR_APPEAL_BRIEF_CASE_FILE:
      case CaseFileCategory.DEFENDANT_APPEAL_BRIEF:
      case CaseFileCategory.DEFENDANT_APPEAL_BRIEF_CASE_FILE:
      case CaseFileCategory.APPEAL_RULING:
        courtDocumentFolder = CourtDocumentFolder.APPEAL_DOCUMENTS
        break
      default:
        throw new BadRequestException(`Invalid file category ${file.category}`)
    }

    return courtDocumentFolder
  }

  private async confirmIndictmentCaseFile(
    theCase: Case,
    file: CaseFile,
    pdf: Buffer,
  ): Promise<string | undefined> {
    if (!hasConfirmableCaseFileCategories(file.category)) {
      return undefined
    }

    if (file.category === CaseFileCategory.VERDICT_APPEAL_RULING) {
      return this.confirmVerdictAppealRuling(theCase, file, pdf)
    }

    const hasRulingDateConfirmation =
      theCase.rulingDate &&
      (file.category === CaseFileCategory.RULING ||
        file.category === CaseFileCategory.COURT_RECORD)
    const hasRulingOrderConfirmation =
      file.submissionDate &&
      file.category === CaseFileCategory.COURT_INDICTMENT_RULING_ORDER
    if (!hasRulingDateConfirmation && !hasRulingOrderConfirmation) {
      return undefined
    }

    const getConfirmationDate = (): Date | undefined => {
      if (hasRulingDateConfirmation) {
        return (
          EventLog.getEventLogDateByEventType(
            EventType.INDICTMENT_COMPLETED,
            theCase.eventLogs,
          ) ?? theCase.rulingDate
        )
      }
      if (hasRulingOrderConfirmation) {
        return file.submissionDate
      }
      return undefined
    }
    const confirmationDate = getConfirmationDate()
    if (!confirmationDate) {
      return undefined
    }

    return createConfirmedPdf(
      {
        actor: theCase.judge?.name ?? '',
        title: theCase.judge?.title,
        institution: theCase.judge?.institution?.name ?? '',
        date: confirmationDate,
      },
      pdf,
      file.category,
    )
      .then((confirmedPdf) => {
        if (!confirmedPdf) {
          throw new Error('Failed to create confirmed PDF')
        }

        const { hash, hashAlgorithm, binaryPdf } = getCaseFileHash(confirmedPdf)

        // No need to wait for the update to finish
        this.caseFileRepositoryService.updateById(file.id, {
          hash,
          hashAlgorithm,
        })

        return binaryPdf
      })
      .catch((reason) => {
        this.logger.error(
          `Failed to create confirmed indictment for case ${theCase.id}`,
          { reason },
        )

        return undefined
      })
  }

  // The court of appeals' judgment or ruling on a verdict appeal is confirmed
  // by the court as a whole, dated the day it concluded the appeal: no judge
  // confirms it in the system, so the stamp carries the court and that date.
  // It is stamped once the court has confirmed the appeal.
  private async confirmVerdictAppealRuling(
    theCase: Case,
    file: CaseFile,
    pdf: Buffer,
  ): Promise<string | undefined> {
    const verdictAppealCase = theCase.verdictAppealCase

    if (
      !isVerdictAppealConfirmed(verdictAppealCase) ||
      !verdictAppealCase?.appealRulingDate
    ) {
      return undefined
    }

    try {
      const confirmedPdf = await createConfirmedPdf(
        {
          actor: '',
          institution: COURT_OF_APPEALS_NAME,
          date: verdictAppealCase.appealRulingDate,
        },
        pdf,
        CaseFileCategory.VERDICT_APPEAL_RULING,
      )

      const { hash, hashAlgorithm, binaryPdf } = getCaseFileHash(confirmedPdf)

      // A hash that is not stored only means the document is stamped again
      // the next time it is opened, so the stamped document is still returned
      try {
        await this.caseFileRepositoryService.updateById(file.id, {
          hash,
          hashAlgorithm,
        })
      } catch (reason) {
        this.logger.error(
          `Failed to store the hash of the confirmed verdict appeal ruling for case ${theCase.id}`,
          { reason },
        )
      }

      return binaryPdf
    } catch (reason) {
      this.logger.error(
        `Failed to create confirmed verdict appeal ruling for case ${theCase.id}`,
        { reason },
      )

      return undefined
    }
  }

  // The confirmed copy of the court of appeals' judgment or ruling carries the
  // date of its conclusion. Without a hash the copy is not trusted, so the
  // next read stamps the document again with the date now on record.
  async invalidateVerdictAppealRulingConfirmation(
    caseId: string,
    transaction: Transaction,
  ): Promise<void> {
    await this.caseFileRepositoryService.clearHashesForCaseAndCategory(
      caseId,
      CaseFileCategory.VERDICT_APPEAL_RULING,
      { transaction },
    )
  }

  // The verdict appeal whose confirmation a new or removed file of this
  // category takes back: one the court of appeals has confirmed but whose
  // outcome is not yet released.
  private confirmedVerdictAppealOfRuling(
    theCase: Case,
    category?: CaseFileCategory | null,
  ): AppealCase | undefined {
    const verdictAppealCase = theCase.verdictAppealCase

    if (
      category !== CaseFileCategory.VERDICT_APPEAL_RULING ||
      verdictAppealCase?.appealType !== AppealCaseType.VERDICT ||
      verdictAppealCase.appealState !== AppealCaseState.READY_TO_COMPLETE
    ) {
      return undefined
    }

    return verdictAppealCase
  }

  // The court of appeals confirmed a verdict appeal with the ruling document
  // it had then, so a new or removed one has the appeal confirmed again. The
  // appeal goes back to APPEALED with everything recorded kept, and the
  // stamped copy of the ruling is no longer trusted. Nothing is announced:
  // the outcome was never released.
  private async takeVerdictAppealConfirmationBack(
    theCase: Case,
    verdictAppealCase: AppealCase,
    transaction: Transaction,
  ): Promise<void> {
    const { appealCaseUpdate } = transitionAppealCase(
      AppealCaseTransition.UNMARK_APPEAL_READY_TO_COMPLETE,
      theCase,
      verdictAppealCase,
    )

    this.logger.debug(
      `Taking back the confirmation of verdict appeal ${verdictAppealCase.id} of case ${theCase.id}`,
    )

    await this.appealCaseRepositoryService.update(
      verdictAppealCase.id,
      appealCaseUpdate,
      { transaction },
    )

    await this.invalidateVerdictAppealRulingConfirmation(
      theCase.id,
      transaction,
    )
  }

  private shouldGetConfirmedDocument = (file: CaseFile, theCase: Case) => {
    // Only case files in indictment cases can be confirmed
    if (!isIndictmentCase(theCase.type)) {
      return false
    }

    // Rulings and court records are only confirmed when a case is completed
    if (
      (file.category === CaseFileCategory.RULING ||
        file.category === CaseFileCategory.COURT_RECORD) &&
      isCompletedCase(theCase.state)
    ) {
      return true
    }

    if (
      file.category === CaseFileCategory.COURT_INDICTMENT_RULING_ORDER &&
      file.submissionDate
    ) {
      return true
    }

    // The court of appeals' judgment or ruling on a verdict appeal is
    // confirmed once the court has confirmed the appeal
    if (
      file.category === CaseFileCategory.VERDICT_APPEAL_RULING &&
      isVerdictAppealConfirmed(theCase.verdictAppealCase)
    ) {
      return true
    }

    // Don't get confirmed document for any other file categories
    return false
  }

  async getCaseFileFromS3(theCase: Case, file: CaseFile): Promise<Buffer> {
    if (this.shouldGetConfirmedDocument(file, theCase)) {
      return this.awsS3Service.getConfirmedIndictmentCaseObject(
        theCase.type,
        file.key,
        !file.hash,
        (content: Buffer) =>
          this.confirmIndictmentCaseFile(theCase, file, content),
      )
    }

    return this.awsS3Service.getObject(theCase.type, file.key)
  }

  mimeTypeToExtension: Record<string, string> = {
    'application/pdf': '.pdf',
    'image/jpeg': '.jpg',
    'image/png': '.png',
  }

  private buildValidFilename = (baseName: string, mimeType: string): string => {
    const ext = this.mimeTypeToExtension[mimeType]

    if (!ext) {
      return baseName
    }

    const lowerBase = baseName.toLowerCase()

    const alreadyHasValidExt = Object.values(this.mimeTypeToExtension).some(
      (knownExt) => lowerBase.endsWith(knownExt),
    )

    return alreadyHasValidExt ? baseName : `${baseName}${ext}`
  }

  private async throttleUpload(
    file: CaseFile,
    theCase: Case,
    user: User,
  ): Promise<string> {
    // Serialise all uploads in this process
    await this.throttle.catch((reason) => {
      this.logger.info('Previous upload failed', { reason })
    })

    const rawFileName =
      theCase.caseFiles
        ?.find((f) => f.key === file.key)
        ?.userGeneratedFilename?.trim() || file.name

    // We need to do this because if there is no file extension in
    // the file name, the court file upload fails.
    // This also handles adding .jpg to files with .jpeg endings
    // (because the court system also rejects .jpeg)
    const fileName = this.buildValidFilename(rawFileName, file.type)

    const content = await this.getCaseFileFromS3(theCase, file)
    const courtDocumentFolder = this.getCourtDocumentFolder(file)

    return this.courtService.createDocument(
      user,
      theCase.id,
      theCase.courtId,
      theCase.courtCaseNumber,
      courtDocumentFolder,
      fileName,
      fileName,
      file.type,
      content,
    )
  }

  // Reads the file from the given transaction, so a caller acting on state a
  // concurrent request has just written sees it - unlike the case associations
  // loaded when the request began.
  async findByIdOrNull(
    fileId: string,
    caseId: string,
    transaction?: Transaction,
  ): Promise<CaseFile | null> {
    return this.caseFileRepositoryService.findLiveByIdAndCase(fileId, caseId, {
      transaction,
    })
  }

  async findById(fileId: string, caseId: string): Promise<CaseFile> {
    const caseFile = await this.findByIdOrNull(fileId, caseId)

    if (!caseFile) {
      throw new NotFoundException(
        `Case file ${fileId} of case ${caseId} does not exist`,
      )
    }

    return caseFile
  }

  async createPresignedPost(
    theCase: Case,
    createPresignedPost: CreatePresignedPostDto,
  ): Promise<PresignedPost> {
    const { fileName, type } = createPresignedPost

    const key = `${theCase.id}/${uuid()}/${fileName}`

    return this.awsS3Service
      .createPresignedPost(theCase.type, key, type)
      .then((presignedPost) => ({
        ...presignedPost,
        key,
      }))
  }

  async createCaseFile(
    theCase: Case,
    createFile: CreateFile,
    user: User,
    transaction: Transaction,
  ): Promise<CaseFile> {
    const { key, rulingFileId } = createFile

    if (
      createFile.category === CaseFileCategory.COURT_CASE_FILE &&
      !isDistrictCourtUser(user)
    ) {
      throw new ForbiddenException(
        'Only district court users can create court case files',
      )
    }

    if (!canUserAccessCaseFileCategory(user, createFile.category)) {
      throw new ForbiddenException(
        'Only court of appeals users can create a verdict appeal ruling',
      )
    }

    if (
      createFile.category === CaseFileCategory.VERDICT_APPEAL_RULING &&
      !theCase.verdictAppealCase
    ) {
      throw new BadRequestException(
        `Case ${theCase.id} has no verdict appeal to rule on`,
      )
    }

    // Once its outcome has been released, the court's document is part of it.
    if (
      createFile.category === CaseFileCategory.VERDICT_APPEAL_RULING &&
      theCase.verdictAppealCase?.appealState === AppealCaseState.COMPLETED
    ) {
      throw new ForbiddenException(
        `The verdict appeal of case ${theCase.id} has been completed and its ruling can no longer be replaced`,
      )
    }

    await this.verifyKeyForNewCaseFile(theCase, key, transaction)

    const isVerdictAppealStatementCategory =
      createFile.category !== undefined &&
      [
        CaseFileCategory.DEFENDANT_VERDICT_APPEAL_STATEMENT,
        CaseFileCategory.DEFENDANT_VERDICT_APPEAL_STATEMENT_CASE_FILE,
        CaseFileCategory.PROSECUTOR_VERDICT_APPEAL_STATEMENT,
        CaseFileCategory.PROSECUTOR_VERDICT_APPEAL_STATEMENT_CASE_FILE,
      ].includes(createFile.category)

    // Verdict-appeal statements only belong on an open verdict appeal. The
    // overview CTA already hides once the appeal is over, the party has filed,
    // or the deadline has passed; enforce the same here so a direct upload
    // cannot bypass it.
    if (isVerdictAppealStatementCategory) {
      const verdictAppealCase = theCase.verdictAppealCase

      if (!verdictAppealCase || isVerdictAppealOver(verdictAppealCase)) {
        throw new BadRequestException(
          `Cannot upload a verdict appeal statement when the verdict appeal of case ${theCase.id} is missing, completed, or withdrawn`,
        )
      }

      const isDefenceStatementCategory =
        createFile.category ===
          CaseFileCategory.DEFENDANT_VERDICT_APPEAL_STATEMENT ||
        createFile.category ===
          CaseFileCategory.DEFENDANT_VERDICT_APPEAL_STATEMENT_CASE_FILE

      const hasDefendantId = Boolean(createFile.defendantId)
      const hasCivilClaimantId = Boolean(createFile.civilClaimantId)

      // Defence categories are party-scoped; prosecution categories are not.
      // Without this, an unscoped defence upload matches the prosecution
      // deadline row and never satisfies a party's APPEAL_STATEMENT_SENT.
      if (isDefenceStatementCategory) {
        if (hasDefendantId === hasCivilClaimantId) {
          throw new BadRequestException(
            `Verdict appeal defence statement files for case ${theCase.id} require exactly one of defendantId or civilClaimantId`,
          )
        }
      } else if (hasDefendantId || hasCivilClaimantId) {
        throw new BadRequestException(
          `Verdict appeal prosecution statement files for case ${theCase.id} must not name a defendant or civil claimant`,
        )
      }

      const party = {
        defendantId: createFile.defendantId,
        civilClaimantId: createFile.civilClaimantId,
      }

      if (hasFiledAppealStatement(verdictAppealCase.appealEventLogs, party)) {
        throw new BadRequestException(
          `Cannot upload a verdict appeal statement after case ${theCase.id} party has already filed`,
        )
      }

      const statementDeadline = findAppealStatementDeadline(
        verdictAppealCase.statementDeadlines,
        party,
      )

      // An expired deadline still allows upload — late filing is accepted; only
      // a missing deadline blocks (the court has not opened the statement window).
      if (!statementDeadline?.deadline) {
        throw new BadRequestException(
          `Cannot upload a verdict appeal statement when the statement deadline for case ${theCase.id} is missing`,
        )
      }
    }

    if (rulingFileId) {
      // Verdict-appeal statements are case-level files. A rulingFileId would
      // bind them to the ruling-order appeal for deletion locks and delivery.
      if (isVerdictAppealStatementCategory) {
        throw new BadRequestException(
          `Verdict appeal file ${createFile.key} cannot reference a ruling order`,
        )
      }

      const rulingFile = theCase.caseFiles?.find((f) => f.id === rulingFileId)
      if (!rulingFile) {
        throw new BadRequestException(
          `Ruling file ${rulingFileId} does not belong to case ${theCase.id}`,
        )
      }
      if (
        rulingFile.category !== CaseFileCategory.COURT_INDICTMENT_RULING_ORDER
      ) {
        throw new BadRequestException(
          `Ruling file ${rulingFileId} is not a court indictment ruling order`,
        )
      }
    }

    const fileName = createFile.key.slice(NAME_BEGINS_INDEX)

    const file = await this.createCaseFileInDatabase(
      createFile,
      theCase,
      fileName,
      user,
      transaction,
    )

    const confirmedVerdictAppeal = this.confirmedVerdictAppealOfRuling(
      theCase,
      file.category,
    )

    if (confirmedVerdictAppeal) {
      await this.takeVerdictAppealConfirmationBack(
        theCase,
        confirmedVerdictAppeal,
        transaction,
      )
    }

    if (
      theCase.appealCase?.appealCaseNumber &&
      file.category &&
      [
        CaseFileCategory.PROSECUTOR_APPEAL_STATEMENT,
        CaseFileCategory.DEFENDANT_APPEAL_STATEMENT,
        CaseFileCategory.PROSECUTOR_APPEAL_STATEMENT_CASE_FILE,
        CaseFileCategory.DEFENDANT_APPEAL_STATEMENT_CASE_FILE,
        CaseFileCategory.PROSECUTOR_APPEAL_CASE_FILE,
        CaseFileCategory.DEFENDANT_APPEAL_CASE_FILE,
      ].includes(file.category)
    ) {
      const appealCase = findAppealCaseOfCaseFile(theCase, file)

      if (appealCase) {
        queueMessagesAfterCommit({
          type: MessageType.DELIVERY_TO_COURT_OF_APPEALS_CASE_FILE,
          user,
          caseId: theCase.id,
          elementId: [appealCase.id, file.id],
        })
      } else {
        // This should never happen, but log an error just in case
        this.logger.error(
          `Could not find appeal case for appeal case file ${file.id} of case ${theCase.id}`,
        )
      }
    }

    this.addMessagesForIndictmentCaseFileDeliveryToQueue(theCase, file, user)

    return file
  }

  // Additional case files of an indictment case are delivered to the police
  // and the courts as they arrive. Mid-case ruling orders are delivered to the
  // courts here too, but never to the police from this path — LÖKE gets them
  // on case completion when they are linked in a confirmed court session (see
  // addMessagesForMidCaseRulingOrdersToPolice). Also used when a ruling order
  // pronounced orally is written up, which is the first moment that file has a
  // document to deliver to the courts.
  private addMessagesForIndictmentCaseFileDeliveryToQueue(
    theCase: Case,
    file: CaseFile,
    user: User,
  ): void {
    if (
      !isIndictmentCase(theCase.type) ||
      !file.category ||
      ![
        ...indictmentAdditionalCaseFileCategories,
        CaseFileCategory.COURT_INDICTMENT_RULING_ORDER,
      ].includes(file.category)
    ) {
      return
    }

    // Mid-case ruling orders wait for case completion before going to LÖKE.
    // Write-ups after completion go through case correction and are delivered
    // when the case is completed again, not from here.
    if (
      theCase.origin === CaseOrigin.LOKE &&
      file.category !== CaseFileCategory.COURT_INDICTMENT_RULING_ORDER
    ) {
      queueMessagesAfterCommit({
        type: MessageType.DELIVERY_TO_POLICE_CASE_FILE,
        user,
        caseId: theCase.id,
        elementId: file.id,
      })
    }

    if (theCase.courtCaseNumber) {
      queueMessagesAfterCommit({
        type: MessageType.DELIVERY_TO_COURT_CASE_FILE,
        user,
        caseId: theCase.id,
        elementId: file.id,
      })
    }
  }

  // A ruling order pronounced orally in a court session gets its case file when
  // it is pronounced, before there is anything to store: the court record links
  // to it, and the parties' appeal decisions and any appeal are keyed on it. The
  // district court writes the ruling up and fills the document in later, and
  // only if the ruling is appealed - until then the key is empty.
  //
  // Deliberately not routed through createCaseFile, which expects a key for an
  // object already uploaded to S3 and would queue the file for delivery to the
  // police and the courts.
  async createRulingOrderPronouncedOrally(
    theCase: Case,
    name: string,
    user: User,
    transaction: Transaction,
  ): Promise<CaseFile> {
    return this.caseFileRepositoryService.create(
      theCase.id,
      {
        category: CaseFileCategory.COURT_INDICTMENT_RULING_ORDER,
        state: CaseFileState.STORED_IN_RVG,
        isPronouncedOrally: true,
        name,
        userGeneratedFilename: name,
        // No document, so no content type, no size and no key. The name is the
        // one the ruling was given when it was pronounced, and the document the
        // district court uploads later keeps it.
        type: '',
        size: 0,
        key: '',
        submittedBy: user.name,
      },
      { transaction },
    )
  }

  private async createCaseFileInDatabase(
    createFile: CreateFile,
    theCase: Case,
    fileName: string,
    user: User,
    transaction: Transaction,
  ): Promise<CaseFile> {
    let finalOrderWithinChapter = createFile.orderWithinChapter
    if (createFile.orderWithinChapter === undefined && !createFile.category) {
      // The repository locks the existing uncategorized files so concurrent
      // creates cannot read the same max orderWithinChapter before either
      // insert commits. The first ordered file of a case gets no order here.
      finalOrderWithinChapter =
        (await this.caseFileRepositoryService.getNextOrderWithinChapterForUpdate(
          theCase.id,
          { transaction },
        )) ?? undefined
    }

    const file = await this.caseFileRepositoryService.create(
      theCase.id,
      {
        ...createFile,
        orderWithinChapter: finalOrderWithinChapter,
        state: CaseFileState.STORED_IN_RVG,
        name: fileName,
        userGeneratedFilename:
          stripPdfExtension(createFile.userGeneratedFilename ?? fileName) ||
          stripPdfExtension(fileName),
        submittedBy: user.name,
      },
      { transaction },
    )

    if (
      isIndictmentCase(theCase.type) &&
      [CaseState.SUBMITTED, CaseState.RECEIVED].includes(theCase.state) &&
      theCase.withCourtSessions &&
      file.category &&
      indictmentAdditionalCaseFileCategories.includes(file.category)
    ) {
      await this.courtDocumentRepositoryService.create(
        theCase.id,
        {
          documentType: CourtDocumentType.UPLOADED_DOCUMENT,
          name: stripPdfExtension(file.userGeneratedFilename ?? file.name),
          caseFileId: file.id,
        },
        { transaction },
      )
    }

    return file
  }

  private async verifyCaseFile(file: CaseFile, theCase: Case) {
    // A ruling order pronounced orally has no document behind it until the
    // district court writes it up, so there is nothing to fetch. Rejected up
    // front: the object lookup below would come up empty for its blank key and
    // mark the file inaccessible, which is not what an unwritten ruling is.
    if (isRulingOrderWithoutDocument(file)) {
      throw new NotFoundException(
        `File ${file.id} has no document - the ruling order was pronounced orally and has not been written up`,
      )
    }

    if (!file.isKeyAccessible) {
      throw new NotFoundException(`File ${file.id} does not exist in AWS S3`)
    }

    const exists = await this.awsS3Service.objectExists(theCase.type, file.key)

    if (!exists) {
      // Fire and forget, no need to wait for the result
      this.caseFileRepositoryService.updateById(file.id, {
        isKeyAccessible: false,
      })

      throw new NotFoundException(`File ${file.id} does not exist in AWS S3`)
    }
  }

  private async getCaseFileSignedUrlFromS3(
    theCase: Case,
    file: CaseFile,
    timeToLive?: number,
    useFreshSession = false,
  ): Promise<string> {
    const downloadFilename = caseFileDownloadName(
      file.name,
      file.userGeneratedFilename,
    )

    if (this.shouldGetConfirmedDocument(file, theCase)) {
      return this.awsS3Service.getConfirmedIndictmentCaseSignedUrl(
        theCase.type,
        file.key,
        !file.hash,
        (content: Buffer) =>
          this.confirmIndictmentCaseFile(theCase, file, content),
        timeToLive,
        useFreshSession,
        downloadFilename,
      )
    }

    return this.awsS3Service.getSignedUrl(
      theCase.type,
      file.key,
      timeToLive,
      useFreshSession,
      downloadFilename,
    )
  }

  async getCaseFileSignedUrl(
    theCase: Case,
    file: CaseFile,
  ): Promise<SignedUrl> {
    await this.verifyCaseFile(file, theCase)

    return this.getCaseFileSignedUrlFromS3(theCase, file).then((url) => ({
      url,
    }))
  }

  async rejectCaseFile(
    theCase: Case,
    file: CaseFile,
    transaction: Transaction,
  ): Promise<CaseFile> {
    await this.courtDocumentRepositoryService.deleteByCaseFileId(
      theCase.id,
      file.id,
      { transaction },
    )

    return this.updateCaseFile(
      theCase.id,
      file.id,
      { state: CaseFileState.REJECTED },
      transaction,
    )
  }

  async deleteCaseFile(
    theCase: Case,
    file: CaseFile,
    transaction?: Transaction,
  ): Promise<DeleteFileResponse> {
    const confirmedVerdictAppeal = this.confirmedVerdictAppealOfRuling(
      theCase,
      file.category,
    )

    // The confirmation is taken back in the same transaction as the file is
    // deleted in, or the appeal could stay confirmed without its document.
    if (confirmedVerdictAppeal && !transaction) {
      throw new InternalServerErrorException(
        `File ${file.id} of case ${theCase.id} is the ruling of a confirmed verdict appeal and can only be deleted in a transaction`,
      )
    }

    const success = await this.deleteFileFromDatabase(file.id, transaction)

    if (success && confirmedVerdictAppeal && transaction) {
      await this.takeVerdictAppealConfirmationBack(
        theCase,
        confirmedVerdictAppeal,
        transaction,
      )
    }

    if (!success || !isRequestCase(theCase.type)) {
      return { success }
    }

    // The object is only removed with the last case file that points at it.
    // Read after the delete above and in the same transaction, so the file
    // being deleted no longer counts.
    const isObjectStillInUse =
      await this.caseFileRepositoryService.existsLiveByKey(file.key, {
        transaction,
      })

    if (!isObjectStillInUse) {
      if (transaction) {
        // Delete only once the request's work is durable, so a rolled-back
        // delete cannot leave a live case file whose object S3 has already
        // removed. Not transaction.afterCommit: Sequelize runs those hooks
        // even when the COMMIT itself fails. Still fire and forget: the
        // callback starts the delete and does not wait for it, as the
        // interceptor awaits its callbacks before the response is sent.
        // Nothing is left to reject either, tryDeleteFileFromS3 catches and
        // logs every failure.
        registerAfterCommit(async () => {
          this.tryDeleteFileFromS3(theCase, file)
        })
      } else {
        // Fire and forget, no need to wait for the result
        this.tryDeleteFileFromS3(theCase, file)
      }
    }

    return { success }
  }

  async uploadCaseFileToCourt(
    theCase: Case,
    file: CaseFile,
    user: User,
  ): Promise<UploadFileToCourtResponse> {
    // The destination is the district court's own system, which the court of
    // appeals' judgment or ruling on a verdict appeal must not reach.
    if (file.category === CaseFileCategory.VERDICT_APPEAL_RULING) {
      throw new ForbiddenException(
        `File ${file.id} of case ${theCase.id} is a verdict appeal ruling and is not uploaded to court`,
      )
    }

    if (file.state === CaseFileState.STORED_IN_COURT) {
      return { success: true }
    }

    await this.verifyCaseFile(file, theCase)

    if (file.size === 0) {
      this.logger.warn(
        `Ignoring upload for empty file ${file.id} of case ${theCase.id}`,
      )

      return { success: true }
    }

    this.throttle = this.throttleUpload(file, theCase, user)

    await this.throttle

    const numberOfAffectedRows =
      await this.caseFileRepositoryService.updateById(file.id, {
        state: CaseFileState.STORED_IN_COURT,
      })

    if (numberOfAffectedRows !== 1) {
      // Tolerate failure, but log error
      this.logger.error(
        `Unexpected number of rows (${numberOfAffectedRows}) affected when updating case file ${file.id}`,
      )
    }

    const success = numberOfAffectedRows > 0

    return { success }
  }

  async updateCaseFile(
    caseId: string,
    fileId: string,
    update: UpdateCaseFile,
    transaction?: Transaction,
  ): Promise<CaseFile> {
    const { numberOfAffectedRows, caseFiles: updatedCaseFiles } =
      await this.caseFileRepositoryService.updateByIdAndCase(
        fileId,
        caseId,
        update,
        { transaction },
      )

    if (numberOfAffectedRows > 1) {
      // Tolerate failure, but log error
      this.logger.error(
        `Unexpected number of rows (${numberOfAffectedRows}) affected when updating file ${fileId} of case ${caseId}`,
      )
    } else if (numberOfAffectedRows < 1) {
      throw new InternalServerErrorException(
        `Could not update file ${fileId} of case ${caseId}`,
      )
    }

    return updatedCaseFiles[0]
  }

  async confirmRulingOrder(
    theCase: Case,
    caseFile: CaseFile,
    transaction?: Transaction,
  ): Promise<CaseFile> {
    if (caseFile.category !== CaseFileCategory.COURT_INDICTMENT_RULING_ORDER) {
      throw new BadRequestException(
        'Only ruling orders uploaded during the course of a case can be confirmed',
      )
    }

    if (caseFile.submissionDate) {
      throw new BadRequestException('The ruling order is already confirmed')
    }

    // Setting the submission date marks the ruling order as confirmed by the
    // registered judge. The RVG confirmation stamp is added lazily on download
    // based on this date (see confirmIndictmentCaseFile).
    return this.updateCaseFile(
      theCase.id,
      caseFile.id,
      { submissionDate: nowFactory().toISOString() },
      transaction,
    )
  }

  // The district court writes up a ruling order that was pronounced orally and
  // uploads the document. It fills in the ruling that already exists rather than
  // creating a new file: the court record points at that one, and the parties'
  // appeal decisions and any appeal are keyed on it, so a new file would strand
  // all of it - and the ruling would lose the name it was given when it was
  // pronounced.
  async attachRulingOrderDocument(
    theCase: Case,
    caseFile: CaseFile,
    attachDocument: AttachRulingOrderDocumentDto,
    user: User,
    transaction: Transaction,
  ): Promise<CaseFile> {
    if (!isRulingOrderWithoutDocument(caseFile)) {
      throw new BadRequestException(
        'Only a ruling order that was pronounced orally and has not been written up can have a document attached',
      )
    }

    const { key, size, type, userGeneratedFilename } = attachDocument

    await this.verifyKeyForNewCaseFile(theCase, key, transaction)

    // Two uploads racing each other both pass the check above, each holding its
    // own copy of a ruling that had no document when it was read. The update is
    // therefore the only thing that can decide between them: it matches a ruling
    // that still has no document, so the loser affects no rows and is rejected
    // instead of replacing the document the winner just wrote up.
    const { numberOfAffectedRows: affectedRows, caseFiles: updatedCaseFiles } =
      await this.caseFileRepositoryService.updateByIdAndCaseWithoutDocument(
        caseFile.id,
        theCase.id,
        {
          key,
          size,
          type,
          name: key.slice(NAME_BEGINS_INDEX),
          ...(userGeneratedFilename ? { userGeneratedFilename } : {}),
        },
        { transaction },
      )

    if (affectedRows === 0) {
      throw new BadRequestException(
        'The ruling order has already been written up',
      )
    }

    const updatedCaseFile = updatedCaseFiles[0]

    // The ruling finally has a document to deliver to the court (police delivery
    // waits for case completion when the ruling is linked in a confirmed court
    // session), which is what createCaseFile would have queued had the ruling
    // arrived as an upload in the first place.
    this.addMessagesForIndictmentCaseFileDeliveryToQueue(
      theCase,
      updatedCaseFile,
      user,
    )

    return updatedCaseFile
  }

  async updateFiles(
    caseId: string,
    caseFileUpdates: UpdateFileDto[],
    transaction: Transaction,
  ): Promise<CaseFile[]> {
    const updates = caseFileUpdates.map(async (update) => {
      const { numberOfAffectedRows: affectedNumber, caseFiles: file } =
        await this.caseFileRepositoryService.updateByIdAndCase(
          update.id,
          caseId,
          update,
          { transaction },
        )
      if (affectedNumber !== 1 || !file[0]) {
        throw new InternalServerErrorException(
          `Could not update file ${update.id} of case ${caseId}`,
        )
      }
      return file[0]
    })

    return Promise.all(updates)
  }

  resetCaseFileStates(
    caseId: string,
    transaction: Transaction,
  ): Promise<number> {
    return this.caseFileRepositoryService.resetStoredInCourtFilesForCase(
      caseId,
      { transaction },
    )
  }

  async deliverCaseFileToCourtOfAppeals(
    theCase: Case,
    appealCase: AppealCase,
    file: CaseFile,
    user: User,
  ): Promise<DeliverResponse> {
    await this.verifyCaseFile(file, theCase)

    const url = await this.getCaseFileSignedUrlFromS3(
      theCase,
      file,
      this.config.robotS3TimeToLiveGet,
      true,
    )

    return this.courtService
      .updateAppealCaseWithFile(
        user,
        theCase.id,
        file.id,
        appealCase.appealCaseNumber,
        file.category,
        file.name,
        url,
        file.created,
      )
      .then(() => ({ delivered: true }))
      .catch((reason) => {
        this.logger.error(
          `Failed to update appeal case ${appealCase.id} of case ${theCase.id} with file ${file.id}`,
          { reason },
        )

        return { delivered: false }
      })
  }

  // Copies the S3 object behind a case file that was created by duplicating an
  // indictment. The row was created inside the duplication's transaction with
  // no object behind it, and the copy runs here, from the message queue, once
  // that transaction has committed - so a rolled back duplication leaves
  // nothing behind in S3. Safe to repeat: a file whose object is already there
  // is done. A failed copy leaves the row as it is, inaccessible but visible,
  // for the message handler to retry.
  async copyDuplicatedCaseFileObject(
    theCase: Case,
    file: CaseFile,
    sourceKey: string,
  ): Promise<DeliverResponse> {
    if (file.isKeyAccessible) {
      return { delivered: true }
    }

    try {
      await this.awsS3Service.copyObject(theCase.type, sourceKey, file.key)
    } catch (error) {
      this.logger.error(
        `Failed to copy the object behind duplicated file ${file.id} of case ${theCase.id}`,
        { error },
      )

      return { delivered: false }
    }

    const numberOfAffectedRows =
      await this.caseFileRepositoryService.updateById(file.id, {
        isKeyAccessible: true,
      })

    if (numberOfAffectedRows !== 1) {
      // Tolerate failure, but log error
      this.logger.error(
        `Unexpected number of rows (${numberOfAffectedRows}) affected when marking the object behind duplicated file ${file.id} accessible`,
      )
    }

    return { delivered: numberOfAffectedRows > 0 }
  }

  async deliverCaseFileToPolice(
    theCase: Case,
    file: CaseFile,
    user: User,
  ): Promise<DeliverResponse> {
    try {
      await this.verifyCaseFile(file, theCase)

      const content = await this.getCaseFileFromS3(theCase, file)

      const policeDocumentType =
        file.category === CaseFileCategory.DEFENDANT_CASE_FILE
          ? PoliceDocumentType.RVMV
          : file.category === CaseFileCategory.PROSECUTOR_CASE_FILE
          ? PoliceDocumentType.RVVS
          : file.category === CaseFileCategory.COURT_RECORD
          ? PoliceDocumentType.RVTB
          : file.category === CaseFileCategory.COURT_INDICTMENT_RULING_ORDER
          ? PoliceDocumentType.RVSUR
          : // Should not happen, but we would rather deliver the file than throw an error
            PoliceDocumentType.RVMG

      const delivered =
        await this.internalCaseService.deliverCaseToPoliceWithFiles(
          theCase,
          user,
          [
            {
              type: policeDocumentType,
              courtDocument: Base64.btoa(content.toString('binary')),
            },
          ],
        )

      return { delivered }
    } catch (error) {
      this.logger.error(
        `Failed to deliver file ${file.id} of case ${theCase.id} to police`,
        { error },
      )

      return { delivered: false }
    }
  }
}
