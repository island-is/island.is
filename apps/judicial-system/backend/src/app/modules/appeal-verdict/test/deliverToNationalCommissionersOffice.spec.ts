import { Transaction } from 'sequelize'
import { v4 as uuid } from 'uuid'

import { PayloadTooLargeException } from '@nestjs/common'

import {
  AppealCaseState,
  CaseFileCategory,
  HashAlgorithm,
  PoliceFileTypeCode,
  ServiceRequirement,
} from '@island.is/judicial-system/types'

import { createTestingAppealVerdictModule } from './createTestingAppealVerdictModule'

import { getCaseFileHash } from '../../../formatters'
import { FileService } from '../../file'
import { PoliceService } from '../../police/police.service'
import {
  AppealVerdict,
  Case,
  CaseRepositoryService,
  Defendant,
} from '../../repository'
import { DeliverDto } from '../dto/deliver.dto'
import { InternalAppealVerdictController } from '../internalAppealVerdict.controller'
import { DeliverResponse } from '../models/deliver.response'

interface Then {
  result: DeliverResponse
  error: Error
}

type GivenWhenThen = (caseToDeliver?: Case) => Promise<Then>

describe('InternalAppealVerdictController - Deliver appeal verdict to national commissioners office', () => {
  const caseId = uuid()
  const defendantId = uuid()
  const appealVerdictId = uuid()
  const appealCaseId = uuid()
  const appealCaseNumber = 'L-100/2026'
  const appealRulingDate = new Date(2026, 2, 15)

  const caseFiles = [
    {
      name: 'Dómur Landsréttar',
      created: new Date(2026, 2, 15),
      category: CaseFileCategory.VERDICT_APPEAL_RULING,
      hash: 'hash',
      hashAlgorithm: 'SHA-256',
    },
  ]

  const buffer = Buffer.from('Dómur Landsréttar')

  const appealVerdict = {
    id: appealVerdictId,
    caseId,
    appealCaseId,
    defendantId,
    serviceRequirement: ServiceRequirement.REQUIRED,
    sentToServiceDate: new Date(2026, 2, 16),
  } as AppealVerdict

  const defendant = {
    id: defendantId,
    nationalId: '0000000000',
    appealVerdicts: [appealVerdict],
  } as Defendant

  const theCase = {
    id: caseId,
    defendants: [defendant],
    courtCaseNumber: 'S-1/2025',
    policeCaseNumbers: ['007-2025-1'],
    caseFiles,
    verdictAppealCase: {
      id: appealCaseId,
      appealCaseNumber,
      appealRulingDate,
      appealState: AppealCaseState.COMPLETED,
    },
    prosecutorsOffice: { name: 'Lögreglustjórinn á höfuðborgarsvæðinu' },
  } as Case

  const user = { id: uuid() }
  const dto = { user } as DeliverDto

  let mockPoliceService: PoliceService
  let mockFileService: FileService
  let mockCaseRepositoryService: CaseRepositoryService
  let mockAppealVerdictRepositoryService: {
    findByIdForUpdate: jest.Mock
    update: jest.Mock
  }
  let transaction: Transaction
  let attemptTransaction: Transaction
  let internalAppealVerdictController: InternalAppealVerdictController

  let givenWhenThen: GivenWhenThen

  beforeEach(async () => {
    const testingModule = await createTestingAppealVerdictModule()

    mockPoliceService = testingModule.policeService
    mockCaseRepositoryService = testingModule.caseRepositoryService
    mockAppealVerdictRepositoryService =
      testingModule.appealVerdictRepositoryService as unknown as {
        findByIdForUpdate: jest.Mock
        update: jest.Mock
      }
    internalAppealVerdictController =
      testingModule.internalAppealVerdictController
    transaction = {
      commit: jest.fn(),
      rollback: jest.fn(),
    } as unknown as Transaction
    attemptTransaction = {
      commit: jest.fn(),
      rollback: jest.fn(),
      LOCK: { UPDATE: 'UPDATE' },
    } as unknown as Transaction
    ;(testingModule.sequelize.transaction as jest.Mock).mockImplementation(
      (run?: (running: Transaction) => Promise<unknown>) => {
        if (typeof run === 'function') {
          return run(attemptTransaction)
        }

        return Promise.resolve(transaction)
      },
    )

    mockAppealVerdictRepositoryService.findByIdForUpdate.mockResolvedValue(
      appealVerdict,
    )
    mockAppealVerdictRepositoryService.update.mockResolvedValue(appealVerdict)

    const mockCreateDocument = mockPoliceService.createDocument as jest.Mock
    mockCreateDocument.mockRejectedValue(new Error('Some error'))

    mockFileService = testingModule.fileService
    const mockGetCaseFileFromS3 = mockFileService.getCaseFileFromS3 as jest.Mock
    mockGetCaseFileFromS3.mockResolvedValue(buffer)

    givenWhenThen = async (caseToDeliver = theCase): Promise<Then> => {
      const then = {} as Then

      await internalAppealVerdictController
        .deliverAppealVerdictToNationalCommissionersOffice(
          caseToDeliver.id,
          appealVerdictId,
          caseToDeliver,
          appealVerdict,
          dto,
        )
        .then((result) => (then.result = result))
        .catch((error) => (then.error = error))

      return then
    }
  })

  describe('appeal verdict delivered to police central file system', () => {
    const createDocumentResponse = { externalPoliceDocumentId: uuid() }

    beforeEach(async () => {
      const mockCreateDocument = mockPoliceService.createDocument as jest.Mock
      mockCreateDocument.mockResolvedValue(createDocumentResponse)

      await givenWhenThen()
    })

    it('should walk to the original ancestor in the delivery transaction', () => {
      expect(
        mockCaseRepositoryService.findOriginalAncestorId,
      ).toHaveBeenCalledWith(theCase, { transaction })
    })

    it('should call createDocument with COA verdict file type', () => {
      expect(mockPoliceService.createDocument).toHaveBeenCalledWith({
        caseId,
        defendantId,
        user,
        documentName: `Dómur Landsréttar í máli ${appealCaseNumber}`,
        documentFiles: [
          {
            name: 'Dómur Landsréttar',
            documentBase64: 'RMOzbXVyIExhbmRzcsOpdHRhcg==',
          },
        ],
        documentDates: [
          { code: 'ORDER_BY_DATE', value: new Date(2026, 4, 16) },
          { code: 'RULING_DATE', value: appealRulingDate },
        ],
        fileTypeCode: PoliceFileTypeCode.APPEAL_VERDICT,
        caseSupplements: [
          { code: 'RVG_CASE_ID', value: caseId },
          { code: 'RVG_DOCUMENT_ID', value: appealVerdictId },
          { code: 'RECEIVER_SSN', value: '0000000000' },
          { code: 'RECEIVER_TYPE', value: 'DEFENDANT' },
          { code: 'VERDICT_COURT_CASE_NUMBER', value: appealCaseNumber },
          { code: 'POLICE_CASE_NUMBERS', value: '007-2025-1' },
          {
            code: 'PROSECUTOR_OFFICE',
            value: 'Lögreglustjórinn á höfuðborgarsvæðinu',
          },
        ],
      })
    })

    it('should persist the police document id and hash of the sent buffer', () => {
      const { hash, hashAlgorithm } = getCaseFileHash(buffer)

      expect(mockAppealVerdictRepositoryService.update).toHaveBeenCalledWith(
        appealVerdictId,
        { policeDeliveryAttemptedDate: expect.any(Date) },
        { transaction: attemptTransaction },
      )
      expect(mockAppealVerdictRepositoryService.update).toHaveBeenCalledWith(
        appealVerdictId,
        {
          ...createDocumentResponse,
          hash,
          hashAlgorithm,
        },
        { transaction },
      )
      const attemptOrder = (
        mockAppealVerdictRepositoryService.update as jest.Mock
      ).mock.invocationCallOrder[0]
      const policeCallOrder = (mockPoliceService.createDocument as jest.Mock)
        .mock.invocationCallOrder[0]
      expect(attemptOrder).toBeLessThan(policeCallOrder)
      expect(hashAlgorithm).toBe(HashAlgorithm.SHA256)
    })

    it('should commit the transaction', () => {
      expect(transaction.commit).toHaveBeenCalled()
    })
  })

  describe('appeal verdict already has a police document id', () => {
    let then: Then

    beforeEach(async () => {
      mockAppealVerdictRepositoryService.findByIdForUpdate.mockResolvedValue({
        ...appealVerdict,
        externalPoliceDocumentId: uuid(),
      })

      then = await givenWhenThen()
    })

    it('skips CreateDocument when the police document id is already set', () => {
      expect(mockPoliceService.createDocument).not.toHaveBeenCalled()
      expect(mockAppealVerdictRepositoryService.update).not.toHaveBeenCalled()
      expect(then.result).toEqual({ delivered: true })
      expect(transaction.commit).toHaveBeenCalled()
    })
  })

  describe('service requirement is no longer REQUIRED', () => {
    let then: Then

    beforeEach(async () => {
      mockAppealVerdictRepositoryService.findByIdForUpdate.mockResolvedValue({
        ...appealVerdict,
        serviceRequirement: ServiceRequirement.NOT_REQUIRED,
      })

      then = await givenWhenThen()
    })

    it('drains the delivery message without calling police', () => {
      expect(mockPoliceService.createDocument).not.toHaveBeenCalled()
      expect(mockAppealVerdictRepositoryService.update).not.toHaveBeenCalled()
      expect(then.result).toEqual({ delivered: true })
      expect(transaction.commit).toHaveBeenCalled()
    })
  })

  describe('LOKE already accepted the document but the police id is missing', () => {
    const createDocumentResponse = { externalPoliceDocumentId: uuid() }
    let then: Then

    beforeEach(async () => {
      mockAppealVerdictRepositoryService.findByIdForUpdate.mockResolvedValue({
        ...appealVerdict,
        serviceRequirement: ServiceRequirement.NOT_REQUIRED,
        sentToServiceDate: null,
        policeDeliveryAttemptedDate: new Date(2026, 2, 16),
      })
      ;(mockPoliceService.createDocument as jest.Mock).mockResolvedValue(
        createDocumentResponse,
      )

      then = await givenWhenThen()
    })

    it('calls LOKE again so the police id can be recorded', () => {
      expect(mockPoliceService.createDocument).toHaveBeenCalled()
      expect(mockAppealVerdictRepositoryService.update).toHaveBeenCalledWith(
        appealVerdictId,
        expect.objectContaining(createDocumentResponse),
        { transaction },
      )
      expect(
        mockAppealVerdictRepositoryService.update,
      ).not.toHaveBeenCalledWith(
        appealVerdictId,
        { policeDeliveryAttemptedDate: expect.any(Date) },
        { transaction: attemptTransaction },
      )
      expect(then.result).toEqual({ delivered: true })
      expect(transaction.commit).toHaveBeenCalled()
    })
  })

  describe('staff reconfirm during the download', () => {
    const reconfirmedAt = new Date(2026, 3, 1)

    beforeEach(async () => {
      mockAppealVerdictRepositoryService.findByIdForUpdate
        .mockResolvedValueOnce(appealVerdict)
        .mockResolvedValueOnce({
          ...appealVerdict,
          sentToServiceDate: reconfirmedAt,
        })
      ;(mockPoliceService.createDocument as jest.Mock).mockResolvedValue({
        externalPoliceDocumentId: uuid(),
      })

      await givenWhenThen()
    })

    it('sends the order-by date from the reconfirmed send stamp', () => {
      expect(mockPoliceService.createDocument).toHaveBeenCalledWith(
        expect.objectContaining({
          documentDates: expect.arrayContaining([
            { code: 'ORDER_BY_DATE', value: new Date(2026, 5, 1) },
          ]),
        }),
      )
    })
  })

  describe('staff correct the decision after the first read and before LOKE', () => {
    let then: Then

    beforeEach(async () => {
      mockAppealVerdictRepositoryService.findByIdForUpdate
        .mockResolvedValueOnce(appealVerdict)
        .mockResolvedValueOnce({
          ...appealVerdict,
          serviceRequirement: ServiceRequirement.NOT_REQUIRED,
          sentToServiceDate: null,
        })
      ;(mockPoliceService.createDocument as jest.Mock).mockResolvedValue({
        externalPoliceDocumentId: uuid(),
      })

      then = await givenWhenThen()
    })

    it('does not call LOKE for a correction that committed before the call', () => {
      expect(mockPoliceService.createDocument).not.toHaveBeenCalled()
      expect(mockAppealVerdictRepositoryService.update).not.toHaveBeenCalled()
      expect(then.result).toEqual({ delivered: true })
      expect(transaction.commit).toHaveBeenCalled()
    })
  })

  describe('sentToServiceDate was cleared after a correction', () => {
    let then: Then

    beforeEach(async () => {
      mockAppealVerdictRepositoryService.findByIdForUpdate.mockResolvedValue({
        ...appealVerdict,
        serviceRequirement: ServiceRequirement.REQUIRED,
        sentToServiceDate: null,
      })

      then = await givenWhenThen()
    })

    it('drains a stale queued delivery without calling police', () => {
      expect(mockPoliceService.createDocument).not.toHaveBeenCalled()
      expect(mockAppealVerdictRepositoryService.update).not.toHaveBeenCalled()
      expect(then.result).toEqual({ delivered: true })
      expect(transaction.commit).toHaveBeenCalled()
    })
  })

  describe('verdict appeal is not completed', () => {
    let then: Then

    beforeEach(async () => {
      then = await givenWhenThen({
        ...theCase,
        verdictAppealCase: {
          ...theCase.verdictAppealCase,
          appealState: AppealCaseState.RECEIVED,
        },
      } as Case)
    })

    it('should reject delivery before calling police', () => {
      expect(mockPoliceService.createDocument).not.toHaveBeenCalled()
      expect(transaction.rollback).toHaveBeenCalled()
      expect(then.error).toBeDefined()
      expect(then.result).toBeUndefined()
    })
  })

  describe('delivery fails', () => {
    let then: Then

    beforeEach(async () => {
      then = await givenWhenThen()
    })

    it('should roll back and rethrow', () => {
      expect(mockAppealVerdictRepositoryService.update).toHaveBeenCalledWith(
        appealVerdictId,
        { policeDeliveryAttemptedDate: expect.any(Date) },
        { transaction: attemptTransaction },
      )
      expect(transaction.rollback).toHaveBeenCalled()
      expect(attemptTransaction.rollback).not.toHaveBeenCalled()
      expect(then.error).toBeDefined()
      expect(then.result).toBeUndefined()
    })
  })

  describe('LOKE rejects the file and clearing the attempt date fails', () => {
    let then: Then

    beforeEach(async () => {
      ;(mockPoliceService.createDocument as jest.Mock).mockRejectedValue(
        new PayloadTooLargeException('too large'),
      )
      mockAppealVerdictRepositoryService.update
        .mockResolvedValueOnce(appealVerdict)
        .mockRejectedValueOnce(new Error('clear failed'))

      then = await givenWhenThen()
    })

    it('propagates the cleanup failure so the delivery can be retried', () => {
      expect(transaction.rollback).toHaveBeenCalled()
      expect(then.error).toBeDefined()
      expect(then.result).toBeUndefined()
      expect(transaction.commit).not.toHaveBeenCalled()
    })
  })
})
