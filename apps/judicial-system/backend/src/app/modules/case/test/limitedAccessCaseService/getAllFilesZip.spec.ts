import { Transaction } from 'sequelize'
import { v4 as uuid } from 'uuid'

import {
  CaseFileCategory,
  CaseState,
  CaseType,
  DateType,
  DefendantEventType,
  RequestSharedWithDefender,
  User,
  UserRole,
} from '@island.is/judicial-system/types'

import { createTestingCaseModule } from '../createTestingCaseModule'

import { AppealAppointmentLetterService } from '../../../appeal-case/appealAppointmentLetter.service'
import { FileService } from '../../../file'
import {
  Case,
  CaseFile,
  Defendant,
  DefendantEventLog,
  Subpoena,
} from '../../../repository'
import { LimitedAccessCaseService } from '../../limitedAccessCase.service'
import { PdfService } from '../../pdf.service'

const defenderNationalId = '0101010101'
const pdfBuffer = Buffer.from('pdf')

const makeDefendant = (overrides: Partial<Defendant> = {}): Defendant =>
  ({
    id: uuid(),
    name: 'Defendant',
    isDefenderChoiceConfirmed: true,
    caseFilesSharedWithDefender: true,
    defenderNationalId,
    eventLogs: [],
    subpoenas: [],
    policeCaseNumbers: ['007-2026-1'],
    ...overrides,
  } as Defendant)

const makeEventLog = (
  eventType: DefendantEventType,
  created: Date,
): DefendantEventLog => ({ eventType, created } as unknown as DefendantEventLog)

const makeIndictmentCase = (overrides: Partial<Case> = {}): Case =>
  ({
    id: uuid(),
    type: CaseType.INDICTMENT,
    state: CaseState.SUBMITTED,
    defendants: [makeDefendant()],
    civilClaimants: [],
    caseFiles: [],
    policeCaseNumbers: ['007-2026-1'],
    withCourtSessions: true,
    courtSessions: [{ isConfirmed: true }],
    ...overrides,
  } as Case)

const makeRequestCase = (overrides: Partial<Case> = {}): Case =>
  ({
    id: uuid(),
    type: CaseType.CUSTODY,
    state: CaseState.RECEIVED,
    defendants: [
      makeDefendant({
        requestSharedWithDefender: RequestSharedWithDefender.NOT_SHARED,
      }),
    ],
    caseFiles: [],
    dateLogs: [],
    ...overrides,
  } as Case)

describe('LimitedAccessCaseService - getAllFilesZip', () => {
  let limitedAccessCaseService: LimitedAccessCaseService
  let mockPdfService: PdfService
  let mockFileService: FileService
  let mockAppealAppointmentLetterService: AppealAppointmentLetterService
  let transaction: Transaction
  let zipFilesSpy: jest.SpyInstance

  const user = {
    nationalId: defenderNationalId,
    role: UserRole.DEFENDER,
  } as User

  beforeEach(async () => {
    const { limitedAccessCaseService: service, fileService } =
      await createTestingCaseModule()

    limitedAccessCaseService = service
    mockFileService = fileService
    mockPdfService = (
      limitedAccessCaseService as unknown as { pdfService: PdfService }
    ).pdfService
    mockAppealAppointmentLetterService = (
      limitedAccessCaseService as unknown as {
        appealAppointmentLetterService: AppealAppointmentLetterService
      }
    ).appealAppointmentLetterService
    transaction = {} as Transaction

    zipFilesSpy = jest
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .spyOn(limitedAccessCaseService as any, 'zipFiles')
      .mockResolvedValue(Buffer.from('zip'))

    jest.spyOn(mockPdfService, 'getIndictmentPdf').mockResolvedValue(pdfBuffer)
    jest
      .spyOn(mockPdfService, 'getCaseFilesRecordPdf')
      .mockResolvedValue(pdfBuffer)
    jest.spyOn(mockPdfService, 'getSubpoenaPdf').mockResolvedValue(pdfBuffer)
    jest
      .spyOn(mockPdfService, 'getCourtRecordPdfForIndictmentCase')
      .mockResolvedValue(pdfBuffer)
    jest.spyOn(mockPdfService, 'getRequestPdf').mockResolvedValue(pdfBuffer)
    jest.spyOn(mockPdfService, 'getCourtRecordPdf').mockResolvedValue(pdfBuffer)
    jest.spyOn(mockPdfService, 'getRulingPdf').mockResolvedValue(pdfBuffer)
    jest
      .spyOn(mockFileService, 'getCaseFileFromS3')
      .mockResolvedValue(pdfBuffer)
    jest
      .spyOn(mockAppealAppointmentLetterService, 'getPdf')
      .mockResolvedValue(undefined)
  })

  afterEach(() => {
    zipFilesSpy.mockRestore()
    jest.restoreAllMocks()
  })

  describe('request case that is still open', () => {
    const arraignmentDateLogs = [
      { dateType: DateType.ARRAIGNMENT_DATE, date: new Date('2026-11-20') },
    ] as Case['dateLogs']

    it('should not include the request when it is not shared with the defender', async () => {
      const theCase = makeRequestCase({ dateLogs: arraignmentDateLogs })

      await limitedAccessCaseService.getAllFilesZip(theCase, user, transaction)

      expect(mockPdfService.getRequestPdf).not.toHaveBeenCalled()
    })

    it('should not include a request shared at court date before a court date is set', async () => {
      const theCase = makeRequestCase({
        defendants: [
          makeDefendant({
            requestSharedWithDefender: RequestSharedWithDefender.COURT_DATE,
          }),
        ],
      })

      await limitedAccessCaseService.getAllFilesZip(theCase, user, transaction)

      expect(mockPdfService.getRequestPdf).not.toHaveBeenCalled()
    })

    it('should include a request shared at court date once a court date is set', async () => {
      const theCase = makeRequestCase({
        defendants: [
          makeDefendant({
            requestSharedWithDefender: RequestSharedWithDefender.COURT_DATE,
          }),
        ],
        dateLogs: arraignmentDateLogs,
      })

      await limitedAccessCaseService.getAllFilesZip(theCase, user, transaction)

      expect(mockPdfService.getRequestPdf).toHaveBeenCalledWith(theCase)
    })

    it('should include a request shared when ready for court', async () => {
      const theCase = makeRequestCase({
        state: CaseState.SUBMITTED,
        defendants: [
          makeDefendant({
            requestSharedWithDefender:
              RequestSharedWithDefender.READY_FOR_COURT,
          }),
        ],
      })

      await limitedAccessCaseService.getAllFilesZip(theCase, user, transaction)

      expect(mockPdfService.getRequestPdf).toHaveBeenCalledWith(theCase)
    })

    it('should not include the draft court record or ruling', async () => {
      const theCase = makeRequestCase({
        defendants: [
          makeDefendant({
            requestSharedWithDefender:
              RequestSharedWithDefender.READY_FOR_COURT,
          }),
        ],
      })

      await limitedAccessCaseService.getAllFilesZip(theCase, user, transaction)

      expect(mockPdfService.getCourtRecordPdf).not.toHaveBeenCalled()
      expect(mockPdfService.getRulingPdf).not.toHaveBeenCalled()
    })
  })

  describe('completed request case', () => {
    it('should include the request, court record and ruling even when the request was never shared', async () => {
      const theCase = makeRequestCase({ state: CaseState.ACCEPTED })

      await limitedAccessCaseService.getAllFilesZip(theCase, user, transaction)

      expect(mockPdfService.getRequestPdf).toHaveBeenCalledWith(theCase)
      expect(mockPdfService.getCourtRecordPdf).toHaveBeenCalledWith(
        theCase,
        user,
      )
      expect(mockPdfService.getRulingPdf).toHaveBeenCalledWith(theCase)
    })

    it('should not include a ruling when the case was completed without one', async () => {
      const theCase = makeRequestCase({
        state: CaseState.ACCEPTED,
        isCompletedWithoutRuling: true,
      })

      await limitedAccessCaseService.getAllFilesZip(theCase, user, transaction)

      expect(mockPdfService.getCourtRecordPdf).toHaveBeenCalled()
      expect(mockPdfService.getRulingPdf).not.toHaveBeenCalled()
    })
  })

  describe('indictment case that is still open', () => {
    it('should include the indictment and case files record for a defender with case file access', async () => {
      const theCase = makeIndictmentCase({ state: CaseState.RECEIVED })

      await limitedAccessCaseService.getAllFilesZip(theCase, user, transaction)

      expect(mockPdfService.getIndictmentPdf).toHaveBeenCalledWith(
        theCase,
        transaction,
      )
      expect(mockPdfService.getCaseFilesRecordPdf).toHaveBeenCalledWith(
        theCase,
        '007-2026-1',
      )
    })

    it('should not include generated documents for a defender without case file access', async () => {
      const theCase = makeIndictmentCase({
        state: CaseState.RECEIVED,
        defendants: [makeDefendant({ caseFilesSharedWithDefender: false })],
      })

      await limitedAccessCaseService.getAllFilesZip(theCase, user, transaction)

      expect(mockPdfService.getIndictmentPdf).not.toHaveBeenCalled()
      expect(mockPdfService.getCaseFilesRecordPdf).not.toHaveBeenCalled()
    })
  })

  describe('subpoenas', () => {
    it('should only generate subpoena pdfs for defendants the defender is confirmed for', async () => {
      const subpoenaForDefendant = { id: uuid() } as Subpoena
      const subpoenaForOtherDefendant = { id: uuid() } as Subpoena
      const representedDefendant = makeDefendant({
        id: 'defendant-1',
        name: 'Defendant One',
        subpoenas: [subpoenaForDefendant],
      })
      const otherDefendant = makeDefendant({
        id: 'defendant-2',
        name: 'Defendant Two',
        defenderNationalId: '0202020202',
        subpoenas: [subpoenaForOtherDefendant],
      })
      const theCase = makeIndictmentCase({
        defendants: [representedDefendant, otherDefendant],
      })

      await limitedAccessCaseService.getAllFilesZip(theCase, user, transaction)

      expect(mockPdfService.getSubpoenaPdf).toHaveBeenCalledTimes(1)
      expect(mockPdfService.getSubpoenaPdf).toHaveBeenCalledWith(
        theCase,
        representedDefendant,
        transaction,
        subpoenaForDefendant,
      )
    })
  })

  describe('generated court record', () => {
    it('should not generate court record pdf when withCourtSessions is false', async () => {
      const theCase = makeIndictmentCase({
        withCourtSessions: false,
        courtSessions: [{ isConfirmed: true }],
      })

      await limitedAccessCaseService.getAllFilesZip(theCase, user, transaction)

      expect(
        mockPdfService.getCourtRecordPdfForIndictmentCase,
      ).not.toHaveBeenCalled()
    })

    it('should not generate court record pdf when all represented defendants are dismissed', async () => {
      const dismissedAt = new Date('2024-01-10')
      const theCase = makeIndictmentCase({
        defendants: [
          makeDefendant({
            eventLogs: [
              makeEventLog(
                DefendantEventType.INDICTMENT_DISMISSED,
                dismissedAt,
              ),
            ],
          }),
        ],
      })

      await limitedAccessCaseService.getAllFilesZip(theCase, user, transaction)

      expect(
        mockPdfService.getCourtRecordPdfForIndictmentCase,
      ).not.toHaveBeenCalled()
    })

    it('should generate court record pdf when court sessions are confirmed and no uploaded court record exists', async () => {
      const theCase = makeIndictmentCase({
        withCourtSessions: true,
        courtSessions: [{ isConfirmed: true }],
        caseFiles: [],
      })

      await limitedAccessCaseService.getAllFilesZip(theCase, user, transaction)

      expect(
        mockPdfService.getCourtRecordPdfForIndictmentCase,
      ).toHaveBeenCalledWith(theCase, user, transaction)
    })
  })

  describe('ruling orders', () => {
    const makeRulingOrder = (overrides: Partial<CaseFile> = {}): CaseFile =>
      ({
        id: uuid(),
        name: 'S-1/2026 Úrskurður 12.11.2026',
        category: CaseFileCategory.COURT_INDICTMENT_RULING_ORDER,
        key: `${uuid()}/${uuid()}/ruling.pdf`,
        isKeyAccessible: true,
        ...overrides,
      } as CaseFile)

    it('should skip a ruling order that was pronounced orally and not yet written up', async () => {
      const pronouncedOrally = makeRulingOrder({
        isPronouncedOrally: true,
        key: '',
      })
      const theCase = makeIndictmentCase({
        caseFiles: [pronouncedOrally],
        courtSessions: [
          { isConfirmed: true, rulingFileId: pronouncedOrally.id },
        ] as Case['courtSessions'],
      })

      await limitedAccessCaseService.getAllFilesZip(theCase, user, transaction)

      expect(mockFileService.getCaseFileFromS3).not.toHaveBeenCalled()
    })

    it('should include a ruling order that was pronounced orally once it has been written up', async () => {
      const writtenUp = makeRulingOrder({ isPronouncedOrally: true })
      const theCase = makeIndictmentCase({
        caseFiles: [writtenUp],
        courtSessions: [
          { isConfirmed: true, rulingFileId: writtenUp.id },
        ] as Case['courtSessions'],
      })

      await limitedAccessCaseService.getAllFilesZip(theCase, user, transaction)

      expect(mockFileService.getCaseFileFromS3).toHaveBeenCalledWith(
        theCase,
        writtenUp,
      )
    })
  })

  describe('uploaded case files the defender can see', () => {
    const makeAccessibleFile = (overrides: Partial<CaseFile> = {}): CaseFile =>
      ({
        id: uuid(),
        name: 'uploaded.pdf',
        category: CaseFileCategory.CASE_FILE,
        key: `${uuid()}/${uuid()}/uploaded.pdf`,
        isKeyAccessible: true,
        created: new Date('2024-01-01'),
        ...overrides,
      } as CaseFile)

    it('should include case files visible to the defender on the case itself', async () => {
      const caseFile = makeAccessibleFile({
        name: 'sakavottord.pdf',
        category: CaseFileCategory.CASE_FILE,
      })
      const prosecutorUpload = makeAccessibleFile({
        name: 'sækjandi.pdf',
        category: CaseFileCategory.PROSECUTOR_CASE_FILE,
      })
      const courtUpload = makeAccessibleFile({
        name: 'dómari.pdf',
        category: CaseFileCategory.COURT_CASE_FILE,
      })
      const theCase = makeIndictmentCase({
        caseFiles: [caseFile, prosecutorUpload, courtUpload],
      })

      await limitedAccessCaseService.getAllFilesZip(theCase, user, transaction)

      expect(mockFileService.getCaseFileFromS3).toHaveBeenCalledWith(
        theCase,
        caseFile,
      )
      expect(mockFileService.getCaseFileFromS3).toHaveBeenCalledWith(
        theCase,
        prosecutorUpload,
      )
      expect(mockFileService.getCaseFileFromS3).toHaveBeenCalledWith(
        theCase,
        courtUpload,
      )
    })

    it('should zip renamed case files under the display name', async () => {
      const renamedFile = makeAccessibleFile({
        name: 'kkslsls.pdf',
        userGeneratedFilename: 'Gagn',
        category: CaseFileCategory.PROSECUTOR_CASE_FILE,
      })
      const unchangedFile = makeAccessibleFile({
        name: 'original.pdf',
        category: CaseFileCategory.CASE_FILE,
      })
      const theCase = makeIndictmentCase({
        caseFiles: [renamedFile, unchangedFile],
      })

      await limitedAccessCaseService.getAllFilesZip(theCase, user, transaction)

      expect(zipFilesSpy).toHaveBeenCalledWith(
        expect.arrayContaining([
          { data: pdfBuffer, name: 'Gagn.pdf' },
          { data: pdfBuffer, name: 'original.pdf' },
        ]),
      )
      expect(zipFilesSpy).not.toHaveBeenCalledWith(
        expect.arrayContaining([{ data: pdfBuffer, name: 'kkslsls.pdf' }]),
      )
    })

    it('should disambiguate duplicate display names in the zip', async () => {
      const first = makeAccessibleFile({
        name: 'one.pdf',
        userGeneratedFilename: 'Gagn',
        category: CaseFileCategory.PROSECUTOR_CASE_FILE,
      })
      const second = makeAccessibleFile({
        name: 'two.pdf',
        userGeneratedFilename: 'Gagn',
        category: CaseFileCategory.CASE_FILE,
      })
      const theCase = makeIndictmentCase({
        caseFiles: [first, second],
      })

      await limitedAccessCaseService.getAllFilesZip(theCase, user, transaction)

      expect(zipFilesSpy).toHaveBeenCalledWith(
        expect.arrayContaining([
          { data: pdfBuffer, name: 'Gagn.pdf' },
          { data: pdfBuffer, name: 'Gagn (2).pdf' },
        ]),
      )
    })

    it('should disambiguate case-insensitive duplicate display names in the zip', async () => {
      const first = makeAccessibleFile({
        name: 'one.pdf',
        userGeneratedFilename: 'Gagn',
        category: CaseFileCategory.PROSECUTOR_CASE_FILE,
      })
      const second = makeAccessibleFile({
        name: 'two.pdf',
        userGeneratedFilename: 'gagn',
        category: CaseFileCategory.CASE_FILE,
      })
      const theCase = makeIndictmentCase({
        caseFiles: [first, second],
      })

      await limitedAccessCaseService.getAllFilesZip(theCase, user, transaction)

      expect(zipFilesSpy).toHaveBeenCalledWith(
        expect.arrayContaining([
          { data: pdfBuffer, name: 'Gagn.pdf' },
          { data: pdfBuffer, name: 'gagn (2).pdf' },
        ]),
      )
    })

    it('should sanitize path traversal out of zip entry names before uniqueness', async () => {
      const traversalName = makeAccessibleFile({
        name: 'stored.pdf',
        userGeneratedFilename: 'folder/../../outside',
        category: CaseFileCategory.PROSECUTOR_CASE_FILE,
      })
      const theCase = makeIndictmentCase({
        caseFiles: [traversalName],
      })

      await limitedAccessCaseService.getAllFilesZip(theCase, user, transaction)

      expect(zipFilesSpy).toHaveBeenCalledWith(
        expect.arrayContaining([
          { data: pdfBuffer, name: 'folder_outside.pdf' },
        ]),
      )
      expect(zipFilesSpy).not.toHaveBeenCalledWith(
        expect.arrayContaining([
          {
            data: pdfBuffer,
            name: 'folder/../../outside.pdf',
          },
        ]),
      )
    })

    it('should include case files from cases merged into this case', async () => {
      const mergedFile = makeAccessibleFile({
        name: 'merged-case-file.pdf',
        category: CaseFileCategory.PROSECUTOR_CASE_FILE,
      })
      const mergedCase = {
        id: uuid(),
        type: CaseType.INDICTMENT,
        state: CaseState.COMPLETED,
        caseFiles: [mergedFile],
      } as Case
      const theCase = makeIndictmentCase({
        caseFiles: [],
        mergedCases: [mergedCase],
      })

      await limitedAccessCaseService.getAllFilesZip(theCase, user, transaction)

      expect(mockFileService.getCaseFileFromS3).toHaveBeenCalledWith(
        mergedCase,
        mergedFile,
      )
    })

    it('should include case files from cases split from this case', async () => {
      const splitFile = makeAccessibleFile({
        name: 'split-case-file.pdf',
        category: CaseFileCategory.COURT_CASE_FILE,
      })
      const splitCase = {
        id: uuid(),
        type: CaseType.INDICTMENT,
        state: CaseState.COMPLETED,
        defendants: [makeDefendant()],
        civilClaimants: [],
        caseFiles: [splitFile],
        courtSessions: [],
      } as Case
      const theCase = makeIndictmentCase({
        caseFiles: [],
        splitCases: [splitCase],
      })

      await limitedAccessCaseService.getAllFilesZip(theCase, user, transaction)

      expect(mockFileService.getCaseFileFromS3).toHaveBeenCalledWith(
        splitCase,
        splitFile,
      )
    })

    it('should include a file the defender submitted even without case-file sharing', async () => {
      const submittedByDefender = makeAccessibleFile({
        name: 'verjandi.pdf',
        category: CaseFileCategory.DEFENDANT_CASE_FILE,
        submittedBy: 'Defender Name',
      })
      const theCase = makeIndictmentCase({
        defendants: [
          makeDefendant({
            caseFilesSharedWithDefender: false,
          }),
        ],
        caseFiles: [submittedByDefender],
      })
      const defenderUser = {
        ...user,
        name: 'Defender Name',
      } as User

      await limitedAccessCaseService.getAllFilesZip(
        theCase,
        defenderUser,
        transaction,
      )

      expect(mockFileService.getCaseFileFromS3).toHaveBeenCalledWith(
        theCase,
        submittedByDefender,
      )
    })

    it('should include split-case files for a confirmed appeal spokesperson', async () => {
      const appealSpokespersonNationalId = defenderNationalId
      const splitFile = makeAccessibleFile({
        name: 'split-appeal-spokesperson.pdf',
        category: CaseFileCategory.CASE_FILE,
      })
      const splitCase = {
        id: uuid(),
        type: CaseType.INDICTMENT,
        state: CaseState.COMPLETED,
        defendants: [],
        civilClaimants: [
          {
            id: uuid(),
            hasAppealSpokesperson: true,
            appealSpokespersonNationalId,
            isAppealSpokespersonConfirmed: true,
          },
        ],
        caseFiles: [splitFile],
        courtSessions: [],
      } as Case
      const theCase = makeIndictmentCase({
        defendants: [],
        civilClaimants: [],
        caseFiles: [],
        splitCases: [splitCase],
      })

      await limitedAccessCaseService.getAllFilesZip(theCase, user, transaction)

      expect(mockFileService.getCaseFileFromS3).toHaveBeenCalledWith(
        splitCase,
        splitFile,
      )
    })

    it("should not include another defendant's criminal record", async () => {
      const myDefendant = makeDefendant({ id: 'defendant-mine' })
      const otherDefendant = makeDefendant({
        id: 'defendant-other',
        defenderNationalId: '0202020202',
      })
      const myCriminalRecord = makeAccessibleFile({
        name: 'sakavottord-minn.pdf',
        category: CaseFileCategory.CRIMINAL_RECORD,
        defendantId: myDefendant.id,
      })
      const otherCriminalRecord = makeAccessibleFile({
        name: 'sakavottord-annar.pdf',
        category: CaseFileCategory.CRIMINAL_RECORD,
        defendantId: otherDefendant.id,
      })
      const theCase = makeIndictmentCase({
        defendants: [myDefendant, otherDefendant],
        caseFiles: [myCriminalRecord, otherCriminalRecord],
      })

      await limitedAccessCaseService.getAllFilesZip(theCase, user, transaction)

      expect(mockFileService.getCaseFileFromS3).toHaveBeenCalledWith(
        theCase,
        myCriminalRecord,
      )
      expect(mockFileService.getCaseFileFromS3).not.toHaveBeenCalledWith(
        theCase,
        otherCriminalRecord,
      )
    })
  })

  describe('appeal appointment letters', () => {
    it('should include the appointment letter for a defendant the defender represents', async () => {
      const representedDefendant = makeDefendant({
        id: 'defendant-1',
        isAppealDefenderConfirmed: true,
        appealDefenderNationalId: defenderNationalId,
        appealDefenderName: 'Defender Name',
      })
      const theCase = makeIndictmentCase({
        defendants: [representedDefendant],
      })
      const letterPdf = {
        data: Buffer.from('skipunarbréf'),
        name: 'Skipunarbréf Defender Name - Defendant.pdf',
      }
      ;(
        mockAppealAppointmentLetterService.getPdf as jest.Mock
      ).mockResolvedValue(letterPdf)

      await limitedAccessCaseService.getAllFilesZip(theCase, user, transaction)

      expect(mockAppealAppointmentLetterService.getPdf).toHaveBeenCalledWith(
        theCase,
        { defendant: representedDefendant },
      )
      expect(zipFilesSpy).toHaveBeenCalledWith(
        expect.arrayContaining([letterPdf]),
      )
    })

    it('should still request the letter for a district defender without case-file access', async () => {
      const representedDefendant = makeDefendant({
        id: 'defendant-1',
        caseFilesSharedWithDefender: false,
      })
      const theCase = makeIndictmentCase({
        defendants: [representedDefendant],
      })

      await limitedAccessCaseService.getAllFilesZip(theCase, user, transaction)

      expect(mockPdfService.getIndictmentPdf).not.toHaveBeenCalled()
      expect(mockAppealAppointmentLetterService.getPdf).toHaveBeenCalledWith(
        theCase,
        { defendant: representedDefendant },
      )
    })

    it("should not request another defendant's appointment letter", async () => {
      const representedDefendant = makeDefendant({
        id: 'defendant-1',
        appealDefenderNationalId: defenderNationalId,
        isAppealDefenderConfirmed: true,
      })
      const otherDefendant = makeDefendant({
        id: 'defendant-2',
        defenderNationalId: '0202020202',
        appealDefenderNationalId: '0202020202',
        isAppealDefenderConfirmed: true,
        appealDefenderName: 'Other Defender',
      })
      const theCase = makeIndictmentCase({
        defendants: [representedDefendant, otherDefendant],
      })

      await limitedAccessCaseService.getAllFilesZip(theCase, user, transaction)

      expect(mockAppealAppointmentLetterService.getPdf).toHaveBeenCalledWith(
        theCase,
        { defendant: representedDefendant },
      )
      expect(
        mockAppealAppointmentLetterService.getPdf,
      ).not.toHaveBeenCalledWith(theCase, { defendant: otherDefendant })
    })
  })
})
