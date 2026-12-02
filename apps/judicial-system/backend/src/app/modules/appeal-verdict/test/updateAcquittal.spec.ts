import { Transaction } from 'sequelize'
import { Sequelize } from 'sequelize-typescript'
import { v4 as uuid } from 'uuid'

import { BadRequestException } from '@nestjs/common'

import {
  AppealCaseState,
  AppealEventType,
  InstitutionType,
  User,
  UserRole,
} from '@island.is/judicial-system/types'

import { createTestingAppealVerdictModule } from './createTestingAppealVerdictModule'

import { getOrCreateTransaction } from '../../../middleware'
import { runInRequestContext } from '../../../test'
import {
  AppealVerdict,
  AppealVerdictRepositoryService,
  Case,
} from '../../repository'
import { AppealVerdictController } from '../appealVerdict.controller'

describe('AppealVerdictController - Update acquittal', () => {
  const caseId = uuid()
  const appealCaseId = uuid()
  const defendantId = uuid()
  const otherDefendantId = uuid()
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
    defendants: [{ id: defendantId }, { id: otherDefendantId }],
    verdictAppealCase: {
      id: appealCaseId,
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

  const updateAcquittal = (
    caseToUpdate: Case,
    targetDefendantId: string,
    isAcquittedByPublicProsecutionOffice: boolean,
  ) =>
    runInRequestContext(async () => {
      await getOrCreateTransaction(mockSequelize)

      return appealVerdictController.updateAcquittal(
        caseId,
        targetDefendantId,
        caseToUpdate,
        user,
        { isAcquittedByPublicProsecutionOffice },
      )
    })

  beforeEach(async () => {
    const {
      sequelize,
      appealVerdictRepositoryService,
      appealVerdictController: controller,
    } = await createTestingAppealVerdictModule()

    mockAppealVerdictRepositoryService = appealVerdictRepositoryService
    appealVerdictController = controller
    mockSequelize = sequelize

    const mockTransaction = sequelize.transaction as jest.Mock
    transaction = {} as Transaction
    mockTransaction.mockResolvedValue(transaction)
  })

  it('rejects when the case has no verdict appeal case', async () => {
    await expect(
      updateAcquittal(
        { ...theCase, verdictAppealCase: undefined } as Case,
        defendantId,
        true,
      ),
    ).rejects.toThrow(BadRequestException)
    expect(mockAppealVerdictRepositoryService.create).not.toHaveBeenCalled()
    expect(mockAppealVerdictRepositoryService.update).not.toHaveBeenCalled()
  })

  it('rejects when the verdict appeal is not completed', async () => {
    const caseWithOpenAppeal = {
      ...theCase,
      verdictAppealCase: {
        ...theCase.verdictAppealCase,
        appealState: AppealCaseState.RECEIVED,
      },
    } as Case

    await expect(
      updateAcquittal(caseWithOpenAppeal, defendantId, true),
    ).rejects.toThrow(BadRequestException)
    expect(mockAppealVerdictRepositoryService.create).not.toHaveBeenCalled()
    expect(mockAppealVerdictRepositoryService.update).not.toHaveBeenCalled()
  })

  it('rejects when the defendant is not a standing appellant', async () => {
    await expect(
      updateAcquittal(theCase, otherDefendantId, true),
    ).rejects.toThrow(BadRequestException)
    expect(mockAppealVerdictRepositoryService.create).not.toHaveBeenCalled()
    expect(mockAppealVerdictRepositoryService.update).not.toHaveBeenCalled()
  })

  it('rejects when the defendant withdrew the appeal', async () => {
    const caseWithWithdrawal = {
      ...theCase,
      verdictAppealCase: {
        ...theCase.verdictAppealCase,
        appealEventLogs: [
          ...(theCase.verdictAppealCase?.appealEventLogs ?? []),
          {
            defendantId,
            eventType: AppealEventType.APPEAL_WITHDRAWN,
            created: new Date('2026-01-02'),
            userRole: UserRole.DEFENDER,
          },
        ],
      },
    } as Case

    await expect(
      updateAcquittal(caseWithWithdrawal, defendantId, true),
    ).rejects.toThrow(BadRequestException)
  })

  it('creates the appeal verdict row when none exists', async () => {
    const created = {
      id: appealVerdictId,
      caseId,
      appealCaseId,
      defendantId,
      isAcquittedByPublicProsecutionOffice: true,
    } as AppealVerdict

    ;(
      mockAppealVerdictRepositoryService.findByDefendantIdForUpdate as jest.Mock
    ).mockResolvedValue(null)
    ;(mockAppealVerdictRepositoryService.create as jest.Mock).mockResolvedValue(
      created,
    )

    const result = await updateAcquittal(theCase, defendantId, true)

    expect(
      mockAppealVerdictRepositoryService.findByDefendantIdForUpdate,
    ).toHaveBeenCalledWith(defendantId, { transaction })
    expect(mockAppealVerdictRepositoryService.create).toHaveBeenCalledWith(
      {
        caseId,
        appealCaseId,
        defendantId,
        isAcquittedByPublicProsecutionOffice: true,
      },
      { transaction },
    )
    expect(mockAppealVerdictRepositoryService.update).not.toHaveBeenCalled()
    expect(result).toBe(created)
  })

  it('creates no row when there is no acquittal to remove', async () => {
    ;(
      mockAppealVerdictRepositoryService.findByDefendantIdForUpdate as jest.Mock
    ).mockResolvedValue(null)

    const result = await updateAcquittal(theCase, defendantId, false)

    expect(
      mockAppealVerdictRepositoryService.findByDefendantIdForUpdate,
    ).toHaveBeenCalledWith(defendantId, { transaction })
    expect(mockAppealVerdictRepositoryService.create).not.toHaveBeenCalled()
    expect(mockAppealVerdictRepositoryService.update).not.toHaveBeenCalled()
    expect(result).toBeNull()
  })

  it('updates the existing appeal verdict row', async () => {
    const existing = {
      id: appealVerdictId,
      caseId,
      appealCaseId,
      defendantId,
      isAcquittedByPublicProsecutionOffice: true,
    } as AppealVerdict
    const updated = {
      ...existing,
      isAcquittedByPublicProsecutionOffice: false,
    } as AppealVerdict

    ;(
      mockAppealVerdictRepositoryService.findByDefendantIdForUpdate as jest.Mock
    ).mockResolvedValue(existing)
    ;(mockAppealVerdictRepositoryService.update as jest.Mock).mockResolvedValue(
      updated,
    )

    const result = await updateAcquittal(theCase, defendantId, false)

    expect(mockAppealVerdictRepositoryService.update).toHaveBeenCalledWith(
      appealVerdictId,
      { isAcquittedByPublicProsecutionOffice: false },
      { transaction },
    )
    expect(mockAppealVerdictRepositoryService.create).not.toHaveBeenCalled()
    expect(result).toBe(updated)
  })

  it('updates a row that has already been delivered to the police', async () => {
    const existing = {
      id: appealVerdictId,
      caseId,
      appealCaseId,
      defendantId,
      externalPoliceDocumentId: 'police-document-1',
    } as AppealVerdict
    const updated = {
      ...existing,
      isAcquittedByPublicProsecutionOffice: true,
    } as AppealVerdict

    ;(
      mockAppealVerdictRepositoryService.findByDefendantIdForUpdate as jest.Mock
    ).mockResolvedValue(existing)
    ;(mockAppealVerdictRepositoryService.update as jest.Mock).mockResolvedValue(
      updated,
    )

    const result = await updateAcquittal(theCase, defendantId, true)

    expect(mockAppealVerdictRepositoryService.update).toHaveBeenCalledWith(
      appealVerdictId,
      { isAcquittedByPublicProsecutionOffice: true },
      { transaction },
    )
    expect(result).toBe(updated)
  })

  it('accepts a defendant appealed only by the prosecution', async () => {
    const caseWithProsecutionAppeal = {
      ...theCase,
      verdictAppealCase: {
        ...theCase.verdictAppealCase,
        appealEventLogs: [
          {
            defendantId: otherDefendantId,
            eventType: AppealEventType.APPEALED,
            created: new Date('2026-01-01'),
            userRole: UserRole.PROSECUTOR,
          },
        ],
      },
    } as Case

    ;(
      mockAppealVerdictRepositoryService.findByDefendantIdForUpdate as jest.Mock
    ).mockResolvedValue(null)
    ;(mockAppealVerdictRepositoryService.create as jest.Mock).mockResolvedValue(
      { id: appealVerdictId } as AppealVerdict,
    )

    await updateAcquittal(caseWithProsecutionAppeal, otherDefendantId, true)

    expect(mockAppealVerdictRepositoryService.create).toHaveBeenCalledWith(
      expect.objectContaining({
        defendantId: otherDefendantId,
        isAcquittedByPublicProsecutionOffice: true,
      }),
      { transaction },
    )
  })
})
