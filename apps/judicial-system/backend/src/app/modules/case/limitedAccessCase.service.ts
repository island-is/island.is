import archiver from 'archiver'
import { Transaction } from 'sequelize'
import { Writable } from 'stream'

import { Inject, Injectable, NotFoundException } from '@nestjs/common'

import type { Logger } from '@island.is/logging'
import { LOGGER_PROVIDER } from '@island.is/logging'

import {
  caseFileDownloadName,
  sanitizeZipEntryName,
} from '@island.is/judicial-system/formatters'
import type { User as TUser } from '@island.is/judicial-system/types'
import {
  CaseFileCategory,
  hasGeneratedCourtRecordPdf,
  isCompletedCase,
  isDefenceUser,
  isIndictmentCase,
  isRequestCase,
  isRulingOrderWithoutDocument,
} from '@island.is/judicial-system/types'

import { AppealAppointmentLetterService } from '../appeal-case/appealAppointmentLetter.service'
import { isRequestSharedWithDefender } from '../defendant'
import {
  canLimitedAccessUserViewCaseFile,
  FileService,
  getConfirmedDefendantsForDefender,
  getDefenceUserCaseFileCategories,
  getDefenceUserCutoffDate,
  getDefenceUserVisiblePoliceCaseNumbers,
  isRulingOrderInConfirmedCourtSession,
} from '../file'
import {
  Case,
  CaseFile,
  CaseRepositoryService,
  CivilClaimant,
  DateLog,
  Defendant,
} from '../repository'
import { PdfService } from './pdf.service'

export type LimitedAccessUpdateCase = Pick<
  Case,
  | 'caseModifiedExplanation'
  | 'isolationToDate'
  | 'validToDate'
  | 'openedByDefender'
>

@Injectable()
export class LimitedAccessCaseService {
  constructor(
    private readonly pdfService: PdfService,
    private readonly fileService: FileService,
    private readonly caseRepositoryService: CaseRepositoryService,
    private readonly appealAppointmentLetterService: AppealAppointmentLetterService,
    @Inject(LOGGER_PROVIDER) private readonly logger: Logger,
  ) {}

  async findById(
    caseId: string,
    options?: { transaction?: Transaction; user?: TUser },
  ): Promise<Case> {
    const defenceUserNationalId = this.defenceUserNationalId(options?.user)
    const theCase = await this.caseRepositoryService.findLimitedAccessById(
      caseId,
      {
        defenceUserNationalId,
        transaction: options?.transaction,
      },
    )

    if (!theCase) {
      throw new NotFoundException(`Case ${caseId} does not exist`)
    }

    return this.restrictCaseFilesForDefenceUser(theCase, options?.user)
  }

  /**
   * findById with the case row locked for the rest of the transaction. Used
   * by `LimitedAccessCaseExistsForUpdateGuard` so that a limited access route
   * that mutates decides against a case row no one else can change until it
   * commits. The user narrows the read exactly as in findById.
   */
  async findByIdForUpdate(
    caseId: string,
    transaction: Transaction,
    user?: TUser,
  ): Promise<Case> {
    const defenceUserNationalId = this.defenceUserNationalId(user)
    const theCase =
      await this.caseRepositoryService.findLimitedAccessByIdForUpdate(caseId, {
        defenceUserNationalId,
        transaction,
      })

    if (!theCase) {
      throw new NotFoundException(`Case ${caseId} does not exist`)
    }

    return this.restrictCaseFilesForDefenceUser(theCase, user)
  }

  // Only a defence user has their view of the linked cases narrowed
  private defenceUserNationalId(user?: TUser): string | undefined {
    return user && isDefenceUser(user) ? user.nationalId : undefined
  }

  // Case / merged / split caseFiles the defence user may see, each with the
  // owning case (for S3) and the access-control case. Same per-file rules as
  // downloads / LimitedAccessCaseFileInterceptor. Merged files are judged
  // against the parent (merged includes omit sharing / appeal fields); split
  // files against the split case.
  private getDefenceUserAccessibleCaseFiles(
    theCase: Case,
    user: TUser,
  ): { file: CaseFile; owningCase: Case }[] {
    const accessible: { file: CaseFile; owningCase: Case }[] = []

    const consider = (file: CaseFile, owningCase: Case, accessCase: Case) => {
      if (
        canLimitedAccessUserViewCaseFile({
          user,
          caseType: accessCase.type,
          caseState: accessCase.state,
          submittedBy: file.submittedBy,
          fileRepresentative: file.fileRepresentative,
          caseFileCategory: file.category,
          defendants: accessCase.defendants,
          civilClaimants: accessCase.civilClaimants,
          defendantId: file.defendantId,
          fileCreated: file.created,
          civilClaimantId: file.civilClaimantId,
          isRulingOrderInConfirmedCourtSession:
            isRulingOrderInConfirmedCourtSession(
              file.id,
              accessCase.courtSessions,
            ),
          appealEventLogs: accessCase.verdictAppealCase?.appealEventLogs,
        })
      ) {
        accessible.push({ file, owningCase })
      }
    }

    const sources = [
      { owningCase: theCase, accessCase: theCase },
      ...(theCase.mergedCases ?? []).map((merged) => ({
        owningCase: merged,
        accessCase: theCase,
      })),
      ...(theCase.splitCases ?? []).map((split) => ({
        owningCase: split,
        accessCase: split,
      })),
    ]

    for (const { owningCase, accessCase } of sources) {
      for (const file of owningCase.caseFiles ?? []) {
        consider(file, owningCase, accessCase)
      }
    }

    return accessible
  }

  // Strip rows the defence user may not see before the limited-access payload
  // leaves the service.
  private restrictCaseFilesForDefenceUser(theCase: Case, user?: TUser): Case {
    if (!user || !isDefenceUser(user)) {
      return theCase
    }

    const filesByOwningCase = new Map<Case, CaseFile[]>()

    for (const { file, owningCase } of this.getDefenceUserAccessibleCaseFiles(
      theCase,
      user,
    )) {
      const files = filesByOwningCase.get(owningCase) ?? []
      files.push(file)
      filesByOwningCase.set(owningCase, files)
    }

    if (theCase.caseFiles) {
      theCase.caseFiles = filesByOwningCase.get(theCase) ?? []
    }

    for (const merged of theCase.mergedCases ?? []) {
      if (merged.caseFiles) {
        merged.caseFiles = filesByOwningCase.get(merged) ?? []
      }
    }

    for (const split of theCase.splitCases ?? []) {
      if (split.caseFiles) {
        split.caseFiles = filesByOwningCase.get(split) ?? []
      }
    }

    return theCase
  }

  async update(
    theCase: Case,
    update: LimitedAccessUpdateCase,
    user: TUser,
    transaction: Transaction,
  ): Promise<Case> {
    await this.caseRepositoryService.update(theCase.id, update, { transaction })

    // Return limited access case (read within transaction so we see the updated row)
    return this.findById(theCase.id, { transaction, user })
  }

  private withUniqueZipEntryNames(
    files: { data: Buffer; name: string }[],
  ): { data: Buffer; name: string }[] {
    // Case-insensitive keys: Windows/macOS treat Gagn.pdf and gagn.pdf as one file.
    const used = new Set<string>()
    const uniquenessKey = (n: string) => n.normalize('NFC').toLowerCase()

    return files.map((file) => {
      // Sanitize before uniqueness so suffixes apply to the final entry name.
      let name = sanitizeZipEntryName(file.name)

      if (used.has(uniquenessKey(name))) {
        const extensionMatch = /\.[^.]+$/.exec(name)
        const extension = extensionMatch?.[0] ?? ''
        const stem = extension ? name.slice(0, -extension.length) : name
        let suffix = 2

        do {
          name = `${stem} (${suffix})${extension}`
          suffix += 1
        } while (used.has(uniquenessKey(name)))
      }

      used.add(uniquenessKey(name))

      return { ...file, name }
    })
  }

  private zipFiles(files: { data: Buffer; name: string }[]): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const sinc: Uint8Array[] = []
      const converter = new Writable()

      converter._write = (chunk, _encoding, cb) => {
        sinc.push(chunk)
        process.nextTick(cb)
      }

      converter.on('finish', () => {
        resolve(Buffer.concat(sinc))
      })

      const archive = archiver('zip')

      archive.on('error', (err) => {
        reject(err)
      })

      archive.pipe(converter)

      for (const file of files) {
        archive.append(file.data, { name: file.name })
      }

      archive.finalize()
    })
  }

  private async tryAddFileToFilesToZip(
    bufferPromise: Promise<Buffer>,
    name: string,
    filesToZip: { data: Buffer; name: string }[] = [],
  ) {
    const data = await bufferPromise

    filesToZip.push({ data, name: name })
  }

  private async tryAddGeneratedPdfToFilesToZip(
    pdfPromise: Promise<Buffer>,
    name: string,
    filesToZip: { data: Buffer; name: string }[] = [],
  ) {
    try {
      await this.tryAddFileToFilesToZip(pdfPromise, name, filesToZip)
    } catch (error) {
      // Tolerate failure, but log what happened
      this.logger.warn(`Could not generate PDF ${name}`, { error })
    }
  }

  private async tryAddAppealAppointmentLetterToFilesToZip(
    theCase: Case,
    party: { defendant?: Defendant; civilClaimant?: CivilClaimant },
    filesToZip: { data: Buffer; name: string }[] = [],
  ) {
    try {
      const file = await this.appealAppointmentLetterService.getPdf(
        theCase,
        party,
      )

      if (file) {
        filesToZip.push(file)
      }
    } catch (error) {
      const partyId = party.defendant?.id ?? party.civilClaimant?.id
      this.logger.warn(
        `Could not generate appeal appointment letter for party ${partyId} of case ${theCase.id}`,
        { error },
      )
    }
  }

  private async tryAddCaseFileFromS3ToFilesToZip(
    theCase: Case,
    file: CaseFile,
    filesToZip: { data: Buffer; name: string }[] = [],
  ) {
    try {
      await this.tryAddFileToFilesToZip(
        this.fileService.getCaseFileFromS3(theCase, file),
        caseFileDownloadName(file.name, file.userGeneratedFilename),
        filesToZip,
      )
    } catch (error) {
      // Tolerate failure, but log what happened
      this.logger.warn(
        `Could not get file ${file.id} of case ${file.caseId} from AWS S3`,
        { error },
      )
    }
  }

  async getAllFilesZip(
    theCase: Case,
    user: TUser,
    transaction: Transaction,
  ): Promise<Buffer> {
    const allowedCaseFileCategories = getDefenceUserCaseFileCategories(
      user.nationalId,
      theCase.type,
      theCase.defendants,
      theCase.civilClaimants,
    )

    const promises: Promise<void>[] = []
    const filesToZip: { data: Buffer; name: string }[] = []

    // Same visibility as the limited-access payload; skip oral ruling orders
    // with no document and keys we cannot fetch.
    for (const { file, owningCase } of this.getDefenceUserAccessibleCaseFiles(
      theCase,
      user,
    )) {
      if (!file.isKeyAccessible || isRulingOrderWithoutDocument(file)) {
        continue
      }

      promises.push(
        this.tryAddCaseFileFromS3ToFilesToZip(owningCase, file, filesToZip),
      )
    }

    // The zip is available while the case is still open, so each generated
    // document is held to the same condition as its own download: the request
    // follows the prosecutor's sharing choice, and the court record and ruling
    // are drafts until the case is completed.
    if (isRequestCase(theCase.type)) {
      if (
        isRequestSharedWithDefender({
          state: theCase.state,
          defendants: theCase.defendants,
          nationalId: user.nationalId,
          hasArraignmentDate: Boolean(
            DateLog.arraignmentDate(theCase.dateLogs),
          ),
        })
      ) {
        promises.push(
          this.tryAddGeneratedPdfToFilesToZip(
            this.pdfService.getRequestPdf(theCase),
            'Krafa.pdf',
            filesToZip,
          ),
        )
      }

      if (isCompletedCase(theCase.state)) {
        promises.push(
          this.tryAddGeneratedPdfToFilesToZip(
            this.pdfService.getCourtRecordPdf(theCase, user),
            'Þingbók.pdf',
            filesToZip,
          ),
        )

        if (!theCase.isCompletedWithoutRuling) {
          promises.push(
            this.tryAddGeneratedPdfToFilesToZip(
              this.pdfService.getRulingPdf(theCase),
              'Úrskurður.pdf',
              filesToZip,
            ),
          )
        }
      }
    }

    const hasIndictmentFileAccess =
      Defendant.isConfirmedDefenderOfDefendantWithCaseFileAccess(
        user.nationalId,
        theCase.defendants,
      ) ||
      CivilClaimant.isConfirmedSpokespersonOfCivilClaimantWithCaseFileAccess(
        user.nationalId,
        theCase.civilClaimants,
      ) ||
      Defendant.isConfirmedAppealDefenderOfDefendant(
        user.nationalId,
        theCase.defendants,
      ) ||
      CivilClaimant.isConfirmedAppealSpokespersonOfCivilClaimant(
        user.nationalId,
        theCase.civilClaimants,
      )

    if (isIndictmentCase(theCase.type) && hasIndictmentFileAccess) {
      promises.push(
        this.tryAddGeneratedPdfToFilesToZip(
          this.pdfService.getIndictmentPdf(theCase, transaction),
          'Ákæra.pdf',
          filesToZip,
        ),
      )

      const policeCaseNumbersForZip = getDefenceUserVisiblePoliceCaseNumbers(
        user.nationalId,
        theCase.defendants,
        theCase.civilClaimants,
        theCase.policeCaseNumbers,
      )

      policeCaseNumbersForZip.forEach((policeCaseNumber) => {
        promises.push(
          this.tryAddGeneratedPdfToFilesToZip(
            this.pdfService.getCaseFilesRecordPdf(theCase, policeCaseNumber),
            `Skjalaskrá-${policeCaseNumber}.pdf`,
            filesToZip,
          ),
        )
      })

      const myDefendantsById = new Map(
        getConfirmedDefendantsForDefender(
          user.nationalId,
          theCase.defendants,
        ).map((defendant) => [defendant.id, defendant]),
      )

      for (const defendant of theCase.defendants ?? []) {
        if (
          Defendant.isConfirmedAppealDefenderOfDefendant(user.nationalId, [
            defendant,
          ])
        ) {
          myDefendantsById.set(defendant.id, defendant)
        }
      }

      const myDefendants = [...myDefendantsById.values()]

      myDefendants.forEach((defendant) =>
        defendant.subpoenas?.forEach((subpoena) =>
          promises.push(
            this.tryAddGeneratedPdfToFilesToZip(
              this.pdfService.getSubpoenaPdf(
                theCase,
                defendant,
                transaction,
                subpoena,
              ),
              `Fyrirkall-${defendant.name}.pdf`,
              filesToZip,
            ),
          ),
        ),
      )

      const allMyDefendantsDismissed = Boolean(
        getDefenceUserCutoffDate(
          user.nationalId,
          theCase.defendants,
          theCase.civilClaimants,
        ),
      )

      const shouldIncludeGeneratedCourtRecord =
        allowedCaseFileCategories.includes(CaseFileCategory.COURT_RECORD) &&
        !theCase.caseFiles?.some(
          (file) => file.category === CaseFileCategory.COURT_RECORD,
        ) &&
        !allMyDefendantsDismissed &&
        hasGeneratedCourtRecordPdf(
          theCase.state,
          theCase.indictmentRulingDecision,
          theCase.withCourtSessions,
          theCase.courtSessions,
          user,
        )

      if (shouldIncludeGeneratedCourtRecord) {
        promises.push(
          this.tryAddGeneratedPdfToFilesToZip(
            this.pdfService.getCourtRecordPdfForIndictmentCase(
              theCase,
              user,
              transaction,
            ),
            'Þingbók.pdf',
            filesToZip,
          ),
        )
      }
    }

    // Outside the indictment case-file gate: a district defender without
    // shared case files can still download their appointment letter alone,
    // so the zip should include it too. Same party predicates as the
    // limited-access appointment-letter route.
    if (isIndictmentCase(theCase.type)) {
      for (const defendant of theCase.defendants ?? []) {
        if (
          Defendant.isConfirmedDefenderOfDefendant(user.nationalId, [
            defendant,
          ]) ||
          Defendant.isConfirmedAppealDefenderOfDefendant(user.nationalId, [
            defendant,
          ])
        ) {
          promises.push(
            this.tryAddAppealAppointmentLetterToFilesToZip(
              theCase,
              { defendant },
              filesToZip,
            ),
          )
        }
      }

      for (const civilClaimant of theCase.civilClaimants ?? []) {
        if (
          CivilClaimant.isConfirmedSpokespersonOfCivilClaimant(
            user.nationalId,
            [civilClaimant],
          ) ||
          CivilClaimant.isConfirmedAppealSpokespersonOfCivilClaimant(
            user.nationalId,
            [civilClaimant],
          )
        ) {
          promises.push(
            this.tryAddAppealAppointmentLetterToFilesToZip(
              theCase,
              { civilClaimant },
              filesToZip,
            ),
          )
        }
      }
    }

    await Promise.all(promises)

    return this.zipFiles(this.withUniqueZipEntryNames(filesToZip))
  }
}
