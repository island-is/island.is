import { Transaction } from 'sequelize'
import { Sequelize } from 'sequelize-typescript'
import { v4 as uuid } from 'uuid'

import { BadRequestException, NotFoundException } from '@nestjs/common'

import { MessageType } from '@island.is/judicial-system/message'
import {
  AppealCaseState,
  AppealEventType,
  CaseFileCategory,
  InstitutionType,
  ServiceRequirement,
  User,
  UserRole,
} from '@island.is/judicial-system/types'

import { createTestingAppealVerdictModule } from './createTestingAppealVerdictModule'

import {
  getOrCreateTransaction,
  queueMessagesAfterCommit,
} from '../../../middleware'
import { runInRequestContext } from '../../../test'
import {
  AppealVerdict,
  AppealVerdictRepositoryService,
  Case,
} from '../../repository'
import { AppealVerdictController } from '../appealVerdict.controller'

jest.mock('../../../middleware/queueMessagesAfterCommit')

describe('AppealVerdictController - Confirm and clear service decision', () => {
  const caseId = uuid()
  const appealCaseId = uuid()
  const defendantId = uuid()
  const appealVerdictId = uuid()
  const user = {
    id: uuid(),
    role: UserRole.PUBLIC_PROSECUTOR_STAFF,
    nationalId: '0000009999',
    name: 'Skrifstofa',
    title: 'fulltrúi',
    institution: {
      type: InstitutionType.PUBLIC_PROSECUTORS_OFFICE,
      name: 'Ríkissaksóknari',
    },
  } as User

  const theCase = {
    id: caseId,
    defendants: [{ id: defendantId, nationalId: '0000000000' }],
    caseFiles: [
      {
        name: 'Dómur Landsréttar',
        category: CaseFileCategory.VERDICT_APPEAL_RULING,
      },
    ],
    verdictAppealCase: {
      id: appealCaseId,
      appealCaseNumber: 'L-1/2026',
      appealState: AppealCaseState.COMPLETED,
      appealEventLogs: [
        {
          defendantId,
          eventType: AppealEventType.APPEALED,
          created: new Date('2026-01-01'),
          userRole: UserRole.DEFENDER,
        },
      ],
    },
  } as Case

  let mockAppealVerdictRepositoryService: AppealVerdictRepositoryService
  let mockSequelize: Sequelize
  let transaction: Transaction
  let appealVerdictController: AppealVerdictController

  beforeEach(async () => {
    const {
      sequelize,
      appealVerdictRepositoryService,
      appealVerdictController: controller,
    } = await createTestingAppealVerdictModule()

    mockSequelize = sequelize
    mockAppealVerdictRepositoryService = appealVerdictRepositoryService
    appealVerdictController = controller

    const mockTransaction = sequelize.transaction as jest.Mock
    transaction = {} as Transaction
    mockTransaction.mockResolvedValue(transaction)
    ;(queueMessagesAfterCommit as jest.Mock).mockClear()
  })

  const confirm = (caseToConfirm: Case = theCase) =>
    runInRequestContext(async () => {
      await getOrCreateTransaction(mockSequelize)

      return appealVerdictController.confirmServiceDecision(
        caseId,
        caseToConfirm,
        user,
      )
    })

  const clear = (caseToClear: Case = theCase) =>
    runInRequestContext(async () => {
      await getOrCreateTransaction(mockSequelize)

      return appealVerdictController.clearServiceDecisionConfirmation(
        caseId,
        caseToClear,
      )
    })

  it('sets the confirmation stamp on every standing appellant', async () => {
    const existing = {
      id: appealVerdictId,
      defendantId,
      serviceRequirement: ServiceRequirement.NOT_REQUIRED,
    } as AppealVerdict
    const confirmed = {
      ...existing,
      serviceDecisionConfirmedDate: new Date('2026-12-02T12:00:00.000Z'),
    } as AppealVerdict

    const mockFind =
      mockAppealVerdictRepositoryService.findByDefendantIdForUpdate as jest.Mock
    mockFind.mockResolvedValueOnce(existing)

    const mockUpdate = mockAppealVerdictRepositoryService.update as jest.Mock
    mockUpdate.mockResolvedValueOnce(confirmed)

    const then = await confirm()

    expect(mockFind).toHaveBeenCalledWith(defendantId, { transaction })
    expect(mockUpdate).toHaveBeenCalledWith(
      appealVerdictId,
      { serviceDecisionConfirmedDate: expect.any(Date) },
      { transaction },
    )
    expect(queueMessagesAfterCommit).not.toHaveBeenCalled()
    expect(then).toEqual([confirmed])
  })

  it('hands a REQUIRED verdict to service in the same confirmation', async () => {
    const existing = {
      id: appealVerdictId,
      defendantId,
      serviceRequirement: ServiceRequirement.REQUIRED,
    } as AppealVerdict
    const confirmed = {
      ...existing,
      serviceDecisionConfirmedDate: new Date('2026-12-02T12:00:00.000Z'),
      sentToServiceDate: new Date('2026-12-02T12:00:00.000Z'),
    } as AppealVerdict

    ;(
      mockAppealVerdictRepositoryService.findByDefendantIdForUpdate as jest.Mock
    ).mockResolvedValueOnce(existing)
    ;(
      mockAppealVerdictRepositoryService.update as jest.Mock
    ).mockResolvedValueOnce(confirmed)

    const then = await confirm()

    expect(mockAppealVerdictRepositoryService.update).toHaveBeenCalledWith(
      appealVerdictId,
      {
        serviceDecisionConfirmedDate: expect.any(Date),
        sentToServiceDate: expect.any(Date),
      },
      { transaction },
    )
    expect(queueMessagesAfterCommit).toHaveBeenCalledWith({
      type: MessageType.DELIVERY_TO_NATIONAL_COMMISSIONERS_OFFICE_APPEAL_VERDICT,
      user,
      caseId,
      elementId: appealVerdictId,
    })
    expect(then).toEqual([confirmed])
  })

  it('does not re-queue a REQUIRED row that was already sent', async () => {
    const existing = {
      id: appealVerdictId,
      defendantId,
      serviceRequirement: ServiceRequirement.REQUIRED,
      sentToServiceDate: new Date('2026-08-17T10:00:00.000Z'),
    } as AppealVerdict
    const confirmed = {
      ...existing,
      serviceDecisionConfirmedDate: new Date('2026-12-02T12:00:00.000Z'),
    } as AppealVerdict

    ;(
      mockAppealVerdictRepositoryService.findByDefendantIdForUpdate as jest.Mock
    ).mockResolvedValueOnce(existing)
    ;(
      mockAppealVerdictRepositoryService.update as jest.Mock
    ).mockResolvedValueOnce(confirmed)

    const then = await confirm()

    expect(mockAppealVerdictRepositoryService.update).toHaveBeenCalledWith(
      appealVerdictId,
      { serviceDecisionConfirmedDate: expect.any(Date) },
      { transaction },
    )
    expect(queueMessagesAfterCommit).not.toHaveBeenCalled()
    expect(then).toEqual([confirmed])
  })

  it('refuses to confirm when a standing appellant has no decision row', async () => {
    ;(
      mockAppealVerdictRepositoryService.findByDefendantIdForUpdate as jest.Mock
    ).mockResolvedValueOnce(null)

    await expect(confirm()).rejects.toThrow(BadRequestException)
    expect(mockAppealVerdictRepositoryService.update).not.toHaveBeenCalled()
    expect(queueMessagesAfterCommit).not.toHaveBeenCalled()
  })

  it.each([
    [
      'only records an acquittal',
      { isAcquittedByPublicProsecutionOffice: true },
    ],
    [
      'is NOT_APPLICABLE without an appeal decision',
      { serviceRequirement: ServiceRequirement.NOT_APPLICABLE },
    ],
  ])('refuses to confirm a row that %s', async (_description, fields) => {
    ;(
      mockAppealVerdictRepositoryService.findByDefendantIdForUpdate as jest.Mock
    ).mockResolvedValueOnce({
      id: appealVerdictId,
      defendantId,
      ...fields,
    } as AppealVerdict)

    await expect(confirm()).rejects.toThrow(BadRequestException)
    expect(mockAppealVerdictRepositoryService.update).not.toHaveBeenCalled()
    expect(queueMessagesAfterCommit).not.toHaveBeenCalled()
  })

  it('refuses to hand off a REQUIRED row when the COA ruling file is missing', async () => {
    ;(
      mockAppealVerdictRepositoryService.findByDefendantIdForUpdate as jest.Mock
    ).mockResolvedValueOnce({
      id: appealVerdictId,
      defendantId,
      serviceRequirement: ServiceRequirement.REQUIRED,
    } as AppealVerdict)

    await expect(
      confirm({ ...theCase, caseFiles: [] } as Case),
    ).rejects.toBeInstanceOf(NotFoundException)
    expect(mockAppealVerdictRepositoryService.update).not.toHaveBeenCalled()
    expect(queueMessagesAfterCommit).not.toHaveBeenCalled()
  })

  it('refuses to hand off a REQUIRED row when the defendant has no national id', async () => {
    ;(
      mockAppealVerdictRepositoryService.findByDefendantIdForUpdate as jest.Mock
    ).mockResolvedValueOnce({
      id: appealVerdictId,
      defendantId,
      serviceRequirement: ServiceRequirement.REQUIRED,
    } as AppealVerdict)

    await expect(
      confirm({
        ...theCase,
        defendants: [{ id: defendantId, noNationalId: true }],
      } as Case),
    ).rejects.toThrow(BadRequestException)
    expect(mockAppealVerdictRepositoryService.update).not.toHaveBeenCalled()
    expect(queueMessagesAfterCommit).not.toHaveBeenCalled()
  })

  it('skips a standing appellant with no row when clearing', async () => {
    ;(
      mockAppealVerdictRepositoryService.findByDefendantIdForUpdate as jest.Mock
    ).mockResolvedValueOnce(null)

    const then = await clear()

    expect(mockAppealVerdictRepositoryService.update).not.toHaveBeenCalled()
    expect(then).toEqual([])
  })

  it('clears the confirmation stamp so staff can correct the decision', async () => {
    const existing = {
      id: appealVerdictId,
      defendantId,
      serviceRequirement: ServiceRequirement.NOT_REQUIRED,
      serviceDecisionConfirmedDate: new Date('2026-12-02T12:00:00.000Z'),
    } as AppealVerdict
    const cleared = {
      ...existing,
      serviceDecisionConfirmedDate: null,
    } as AppealVerdict

    ;(
      mockAppealVerdictRepositoryService.findByDefendantIdForUpdate as jest.Mock
    ).mockResolvedValueOnce(existing)
    ;(
      mockAppealVerdictRepositoryService.update as jest.Mock
    ).mockResolvedValueOnce(cleared)

    const then = await clear()

    expect(mockAppealVerdictRepositoryService.update).toHaveBeenCalledWith(
      appealVerdictId,
      { serviceDecisionConfirmedDate: null },
      { transaction },
    )
    expect(then).toEqual([cleared])
  })

  it('cancels a pending send when clearing confirmation on an undelivered REQUIRED row', async () => {
    const existing = {
      id: appealVerdictId,
      defendantId,
      serviceRequirement: ServiceRequirement.REQUIRED,
      serviceDecisionConfirmedDate: new Date('2026-12-02T12:00:00.000Z'),
      sentToServiceDate: new Date('2026-12-02T12:00:00.000Z'),
    } as AppealVerdict
    const cleared = {
      ...existing,
      serviceDecisionConfirmedDate: null,
      sentToServiceDate: null,
    } as AppealVerdict

    ;(
      mockAppealVerdictRepositoryService.findByDefendantIdForUpdate as jest.Mock
    ).mockResolvedValueOnce(existing)
    ;(
      mockAppealVerdictRepositoryService.update as jest.Mock
    ).mockResolvedValueOnce(cleared)

    const then = await clear()

    expect(mockAppealVerdictRepositoryService.update).toHaveBeenCalledWith(
      appealVerdictId,
      {
        serviceDecisionConfirmedDate: null,
        sentToServiceDate: null,
      },
      { transaction },
    )
    expect(then).toEqual([cleared])
  })

  it('keeps sentToServiceDate when clearing confirmation on a row already with police', async () => {
    const existing = {
      id: appealVerdictId,
      defendantId,
      serviceRequirement: ServiceRequirement.REQUIRED,
      serviceDecisionConfirmedDate: new Date('2026-12-02T12:00:00.000Z'),
      sentToServiceDate: new Date('2026-12-02T12:00:00.000Z'),
      externalPoliceDocumentId: 'police-doc-1',
    } as AppealVerdict
    const cleared = {
      ...existing,
      serviceDecisionConfirmedDate: null,
    } as AppealVerdict

    ;(
      mockAppealVerdictRepositoryService.findByDefendantIdForUpdate as jest.Mock
    ).mockResolvedValueOnce(existing)
    ;(
      mockAppealVerdictRepositoryService.update as jest.Mock
    ).mockResolvedValueOnce(cleared)

    const then = await clear()

    expect(mockAppealVerdictRepositoryService.update).toHaveBeenCalledWith(
      appealVerdictId,
      { serviceDecisionConfirmedDate: null },
      { transaction },
    )
    expect(then).toEqual([cleared])
  })

  it('keeps sentToServiceDate when a police delivery was already accepted', async () => {
    const existing = {
      id: appealVerdictId,
      defendantId,
      serviceRequirement: ServiceRequirement.REQUIRED,
      serviceDecisionConfirmedDate: new Date('2026-12-02T12:00:00.000Z'),
      sentToServiceDate: new Date('2026-12-02T12:00:00.000Z'),
      policeDeliveryAttemptedDate: new Date('2026-12-02T12:05:00.000Z'),
    } as AppealVerdict
    const cleared = {
      ...existing,
      serviceDecisionConfirmedDate: null,
    } as AppealVerdict

    ;(
      mockAppealVerdictRepositoryService.findByDefendantIdForUpdate as jest.Mock
    ).mockResolvedValueOnce(existing)
    ;(
      mockAppealVerdictRepositoryService.update as jest.Mock
    ).mockResolvedValueOnce(cleared)

    const then = await clear()

    expect(mockAppealVerdictRepositoryService.update).toHaveBeenCalledWith(
      appealVerdictId,
      { serviceDecisionConfirmedDate: null },
      { transaction },
    )
    expect(then).toEqual([cleared])
  })
})
