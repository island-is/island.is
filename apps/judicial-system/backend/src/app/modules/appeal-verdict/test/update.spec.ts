import { Transaction } from 'sequelize'
import { Sequelize } from 'sequelize-typescript'
import { v4 as uuid } from 'uuid'

import { BadRequestException } from '@nestjs/common'

import {
  AppealCaseState,
  AppealEventType,
  InformationForDefendant,
  ServiceRequirement,
  UserRole,
  VerdictAppealDecision,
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
import { UpdateAppealVerdictDto } from '../dto/updateAppealVerdict.dto'

jest.mock('../../../middleware/queueMessagesAfterCommit')

describe('AppealVerdictController - Update', () => {
  const caseId = uuid()
  const appealCaseId = uuid()
  const defendantId = uuid()
  const appealVerdictId = uuid()

  const theCase = {
    id: caseId,
    defendants: [{ id: defendantId, nationalId: '0000000000' }],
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

  const update = (
    dto: UpdateAppealVerdictDto,
    caseToUpdate: Case = theCase,
    targetDefendantId: string = defendantId,
  ) =>
    runInRequestContext(async () => {
      await getOrCreateTransaction(mockSequelize)

      return appealVerdictController.update(
        caseId,
        targetDefendantId,
        caseToUpdate,
        dto,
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
    ;(queueMessagesAfterCommit as jest.Mock).mockClear()
    ;(
      mockAppealVerdictRepositoryService.findByDefendantIdForUpdate as jest.Mock
    ).mockResolvedValue(null)
  })

  it('upserts NOT_REQUIRED without queuing delivery', async () => {
    const created = {
      id: appealVerdictId,
      serviceRequirement: ServiceRequirement.NOT_REQUIRED,
    } as AppealVerdict
    ;(mockAppealVerdictRepositoryService.create as jest.Mock).mockResolvedValue(
      created,
    )

    const result = await update({
      serviceRequirement: ServiceRequirement.NOT_REQUIRED,
    })

    expect(mockAppealVerdictRepositoryService.create).toHaveBeenCalledWith(
      {
        caseId,
        appealCaseId,
        defendantId,
        serviceRequirement: ServiceRequirement.NOT_REQUIRED,
        appealDecision: null,
        serviceInformationForDefendant: null,
      },
      { transaction },
    )
    expect(queueMessagesAfterCommit).not.toHaveBeenCalled()
    expect(result).toBe(created)
  })

  it('keeps appealDecision for NOT_APPLICABLE and clears service information', async () => {
    const existing = { id: appealVerdictId, defendantId } as AppealVerdict
    ;(
      mockAppealVerdictRepositoryService.findByDefendantIdForUpdate as jest.Mock
    ).mockResolvedValue(existing)
    ;(mockAppealVerdictRepositoryService.update as jest.Mock).mockResolvedValue(
      existing,
    )

    await update({
      serviceRequirement: ServiceRequirement.NOT_APPLICABLE,
      appealDecision: VerdictAppealDecision.ACCEPT,
      serviceInformationForDefendant: [
        InformationForDefendant.DRIVING_RIGHTS_REVOKED_TRANSLATION,
      ],
    })

    expect(mockAppealVerdictRepositoryService.update).toHaveBeenCalledWith(
      appealVerdictId,
      {
        serviceRequirement: ServiceRequirement.NOT_APPLICABLE,
        appealDecision: VerdictAppealDecision.ACCEPT,
        serviceInformationForDefendant: null,
      },
      { transaction },
    )
    expect(mockAppealVerdictRepositoryService.create).not.toHaveBeenCalled()
  })

  it('keeps service information and clears appealDecision for REQUIRED', async () => {
    const existing = { id: appealVerdictId, defendantId } as AppealVerdict
    ;(
      mockAppealVerdictRepositoryService.findByDefendantIdForUpdate as jest.Mock
    ).mockResolvedValue(existing)
    ;(mockAppealVerdictRepositoryService.update as jest.Mock).mockResolvedValue(
      existing,
    )

    await update({
      serviceRequirement: ServiceRequirement.REQUIRED,
      appealDecision: VerdictAppealDecision.ACCEPT,
      serviceInformationForDefendant: [
        InformationForDefendant.DRIVING_RIGHTS_REVOKED_TRANSLATION,
      ],
    })

    expect(mockAppealVerdictRepositoryService.update).toHaveBeenCalledWith(
      appealVerdictId,
      {
        serviceRequirement: ServiceRequirement.REQUIRED,
        appealDecision: null,
        serviceInformationForDefendant: [
          InformationForDefendant.DRIVING_RIGHTS_REVOKED_TRANSLATION,
        ],
      },
      { transaction },
    )
    expect(queueMessagesAfterCommit).not.toHaveBeenCalled()
  })

  it('leaves an existing acquittal flag alone when updating the service decision', async () => {
    const existing = {
      id: appealVerdictId,
      defendantId,
      isAcquittedByPublicProsecutionOffice: true,
    } as AppealVerdict
    ;(
      mockAppealVerdictRepositoryService.findByDefendantIdForUpdate as jest.Mock
    ).mockResolvedValue(existing)
    ;(mockAppealVerdictRepositoryService.update as jest.Mock).mockResolvedValue(
      existing,
    )

    await update({
      serviceRequirement: ServiceRequirement.REQUIRED,
    })

    expect(mockAppealVerdictRepositoryService.update).toHaveBeenCalledWith(
      appealVerdictId,
      {
        serviceRequirement: ServiceRequirement.REQUIRED,
        appealDecision: null,
      },
      { transaction },
    )
    expect(
      (mockAppealVerdictRepositoryService.update as jest.Mock).mock.calls[0][1],
    ).not.toHaveProperty('isAcquittedByPublicProsecutionOffice')
  })

  it('only writes the fields that were supplied when no service requirement is given', async () => {
    const existing = { id: appealVerdictId, defendantId } as AppealVerdict
    ;(
      mockAppealVerdictRepositoryService.findByDefendantIdForUpdate as jest.Mock
    ).mockResolvedValue(existing)
    ;(mockAppealVerdictRepositoryService.update as jest.Mock).mockResolvedValue(
      existing,
    )

    await update({ appealDecision: VerdictAppealDecision.POSTPONE })

    expect(mockAppealVerdictRepositoryService.update).toHaveBeenCalledWith(
      appealVerdictId,
      { appealDecision: VerdictAppealDecision.POSTPONE },
      { transaction },
    )
  })

  it('clears sentToServiceDate when correcting away from REQUIRED', async () => {
    const existing = {
      id: appealVerdictId,
      defendantId,
      serviceRequirement: ServiceRequirement.REQUIRED,
      sentToServiceDate: new Date('2026-06-10'),
    } as AppealVerdict
    ;(
      mockAppealVerdictRepositoryService.findByDefendantIdForUpdate as jest.Mock
    ).mockResolvedValue(existing)
    ;(mockAppealVerdictRepositoryService.update as jest.Mock).mockResolvedValue(
      existing,
    )

    await update({ serviceRequirement: ServiceRequirement.NOT_REQUIRED })

    expect(mockAppealVerdictRepositoryService.update).toHaveBeenCalledWith(
      appealVerdictId,
      {
        serviceRequirement: ServiceRequirement.NOT_REQUIRED,
        appealDecision: null,
        serviceInformationForDefendant: null,
        sentToServiceDate: null,
      },
      { transaction },
    )
  })

  it('keeps sentToServiceDate when a police delivery was already accepted', async () => {
    const existing = {
      id: appealVerdictId,
      defendantId,
      serviceRequirement: ServiceRequirement.REQUIRED,
      sentToServiceDate: new Date('2026-06-10'),
      policeDeliveryAttemptedDate: new Date('2026-06-10'),
    } as AppealVerdict
    ;(
      mockAppealVerdictRepositoryService.findByDefendantIdForUpdate as jest.Mock
    ).mockResolvedValue(existing)
    ;(mockAppealVerdictRepositoryService.update as jest.Mock).mockResolvedValue(
      existing,
    )

    await update({ serviceRequirement: ServiceRequirement.NOT_REQUIRED })

    expect(mockAppealVerdictRepositoryService.update).toHaveBeenCalledWith(
      appealVerdictId,
      {
        serviceRequirement: ServiceRequirement.NOT_REQUIRED,
        appealDecision: null,
        serviceInformationForDefendant: null,
      },
      { transaction },
    )
  })

  it('rejects update when externalPoliceDocumentId is set', async () => {
    ;(
      mockAppealVerdictRepositoryService.findByDefendantIdForUpdate as jest.Mock
    ).mockResolvedValue({
      id: appealVerdictId,
      defendantId,
      externalPoliceDocumentId: uuid(),
    } as AppealVerdict)

    await expect(
      update({ serviceRequirement: ServiceRequirement.NOT_REQUIRED }),
    ).rejects.toBeInstanceOf(BadRequestException)
    expect(mockAppealVerdictRepositoryService.update).not.toHaveBeenCalled()
    expect(mockAppealVerdictRepositoryService.create).not.toHaveBeenCalled()
  })

  it('rejects update when the service decision is confirmed', async () => {
    ;(
      mockAppealVerdictRepositoryService.findByDefendantIdForUpdate as jest.Mock
    ).mockResolvedValue({
      id: appealVerdictId,
      defendantId,
      serviceRequirement: ServiceRequirement.NOT_REQUIRED,
      serviceDecisionConfirmedDate: new Date('2026-12-02'),
    } as AppealVerdict)

    await expect(
      update({ serviceRequirement: ServiceRequirement.REQUIRED }),
    ).rejects.toBeInstanceOf(BadRequestException)
    expect(mockAppealVerdictRepositoryService.update).not.toHaveBeenCalled()
    expect(mockAppealVerdictRepositoryService.create).not.toHaveBeenCalled()
  })

  it('rejects when the defendant is not a standing appellant', async () => {
    const otherDefendantId = uuid()

    await expect(
      update(
        { serviceRequirement: ServiceRequirement.NOT_REQUIRED },
        theCase,
        otherDefendantId,
      ),
    ).rejects.toBeInstanceOf(BadRequestException)
    expect(mockAppealVerdictRepositoryService.create).not.toHaveBeenCalled()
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
      update(
        { serviceRequirement: ServiceRequirement.NOT_REQUIRED },
        caseWithOpenAppeal,
      ),
    ).rejects.toBeInstanceOf(BadRequestException)
    expect(mockAppealVerdictRepositoryService.create).not.toHaveBeenCalled()
  })

  it('rejects when the case has no verdict appeal case', async () => {
    const caseWithoutAppeal = {
      ...theCase,
      verdictAppealCase: undefined,
    } as Case

    await expect(
      update(
        { serviceRequirement: ServiceRequirement.NOT_REQUIRED },
        caseWithoutAppeal,
      ),
    ).rejects.toBeInstanceOf(BadRequestException)
  })
})
