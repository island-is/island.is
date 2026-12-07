import { Transaction } from 'sequelize'
import { Sequelize } from 'sequelize-typescript'
import { v4 as uuid } from 'uuid'

import { BadRequestException } from '@nestjs/common'

import {
  ServiceRequirement,
  VerdictAppealDecision,
  VerdictServiceStatus,
} from '@island.is/judicial-system/types'

import { createTestingAppealVerdictModule } from './createTestingAppealVerdictModule'

import { getOrCreateTransaction } from '../../../middleware'
import { runInRequestContext } from '../../../test'
import {
  AppealVerdict,
  AppealVerdictRepositoryService,
  Case,
  Defendant,
} from '../../repository'
import { InternalUpdateAppealVerdictDto } from '../dto/internalUpdateAppealVerdict.dto'

interface Then {
  result: AppealVerdict
  error: Error
}

describe('InternalAppealVerdictController - Update appeal verdict appeal', () => {
  const caseId = uuid()
  const defendantId = uuid()
  const defendantNationalId = '0000000000'
  const appealVerdictId = uuid()

  const dto = {
    appealDecision: VerdictAppealDecision.ACCEPT,
  } as InternalUpdateAppealVerdictDto

  const now = new Date(2025, 2, 10)

  let mockAppealVerdictRepositoryService: AppealVerdictRepositoryService
  let mockSequelize: Sequelize
  let transaction: Transaction
  let dateNowSpy: jest.SpyInstance
  let givenWhenThen: (
    appealVerdict: AppealVerdict,
    theCase: Case,
  ) => Promise<Then>

  const createAppealVerdict = (update: Partial<AppealVerdict> = {}) =>
    ({
      id: appealVerdictId,
      caseId,
      defendantId,
      externalPoliceDocumentId: uuid(),
      serviceRequirement: ServiceRequirement.REQUIRED,
      serviceDate: new Date(2025, 2, 2),
      serviceStatus: VerdictServiceStatus.ELECTRONICALLY,
      ...update,
    } as AppealVerdict)

  const createCase = (appealRulingDate?: Date) =>
    ({
      id: caseId,
      defendants: [{ id: defendantId, nationalId: defendantNationalId }],
      verdictAppealCase: { id: uuid(), appealRulingDate },
    } as Case)

  beforeEach(async () => {
    const {
      sequelize,
      internalAppealVerdictController,
      appealVerdictRepositoryService,
    } = await createTestingAppealVerdictModule()

    mockAppealVerdictRepositoryService = appealVerdictRepositoryService
    mockSequelize = sequelize

    const mockTransaction = sequelize.transaction as jest.Mock
    transaction = {} as Transaction
    mockTransaction.mockResolvedValue(transaction)

    givenWhenThen = async (appealVerdict, theCase): Promise<Then> => {
      const then = {} as Then

      // The route is guarded by CaseExistsForUpdateGuard, so the request
      // transaction is already open - and holding a lock on this case row -
      // by the time the handler runs. Guards do not execute in controller
      // unit tests, so the request context and that transaction are set up
      // here instead.
      try {
        await runInRequestContext(async () => {
          await getOrCreateTransaction(mockSequelize)

          then.result =
            await internalAppealVerdictController.updateAppealVerdictAppeal(
              caseId,
              defendantNationalId,
              theCase,
              theCase.defendants?.[0] as Defendant,
              appealVerdict,
              dto,
            )
        })
      } catch (error) {
        then.error = error as Error
      }

      return then
    }

    dateNowSpy = jest.spyOn(Date, 'now').mockImplementation(() => now.getTime())
  })

  afterEach(() => {
    dateNowSpy.mockRestore()
  })

  describe('appeal verdict already handed to the police', () => {
    const appealVerdict = createAppealVerdict()
    const updatedAppealVerdict = { ...appealVerdict, ...dto }

    let then: Then

    beforeEach(async () => {
      const mockUpdate = mockAppealVerdictRepositoryService.update as jest.Mock
      mockUpdate.mockResolvedValueOnce(updatedAppealVerdict)

      then = await givenWhenThen(
        appealVerdict,
        createCase(new Date(2025, 1, 1)),
      )
    })

    it('should update only the appeal decision in the transaction the guard opened', () => {
      // Once, by the stand-in for CaseExistsForUpdateGuard above. A second
      // call would be the handler opening a transaction of its own, which
      // would block on the guard's row lock and deadlock the request.
      expect(mockSequelize.transaction).toHaveBeenCalledTimes(1)
      expect(mockAppealVerdictRepositoryService.update).toHaveBeenCalledWith(
        appealVerdictId,
        { appealDecision: VerdictAppealDecision.ACCEPT },
        { transaction },
      )
      expect(then.result).toBe(updatedAppealVerdict)
    })
  })

  describe('no service required', () => {
    const appealVerdict = createAppealVerdict({
      serviceRequirement: ServiceRequirement.NOT_REQUIRED,
      serviceDate: undefined,
    })

    it('should count the deadline from the appeal ruling date', async () => {
      const mockUpdate = mockAppealVerdictRepositoryService.update as jest.Mock
      mockUpdate.mockResolvedValueOnce({ ...appealVerdict, ...dto })

      const then = await givenWhenThen(
        appealVerdict,
        createCase(new Date(2025, 2, 1)),
      )

      expect(then.error).toBeUndefined()
      expect(mockAppealVerdictRepositoryService.update).toHaveBeenCalled()
    })
  })

  describe('appeal ruling date missing', () => {
    let then: Then

    beforeEach(async () => {
      then = await givenWhenThen(createAppealVerdict(), createCase())
    })

    it('should throw bad request without updating', () => {
      expect(then.error).toBeInstanceOf(BadRequestException)
      expect(then.error.message).toBe(
        `Cannot register appeal – No appeal ruling date has been set for case ${caseId}`,
      )
      expect(mockAppealVerdictRepositoryService.update).not.toHaveBeenCalled()
    })
  })

  describe('service date missing', () => {
    let then: Then

    beforeEach(async () => {
      then = await givenWhenThen(
        createAppealVerdict({ serviceDate: undefined }),
        createCase(new Date(2025, 1, 1)),
      )
    })

    it('should throw bad request without updating', () => {
      expect(then.error).toBeInstanceOf(BadRequestException)
      expect(then.error.message).toBe(
        `Cannot register appeal – Service date not set for case ${caseId}`,
      )
      expect(mockAppealVerdictRepositoryService.update).not.toHaveBeenCalled()
    })
  })

  describe('appeal deadline has passed', () => {
    let then: Then

    beforeEach(async () => {
      // Served 2025-01-01: the window ends long before 2025-03-10
      then = await givenWhenThen(
        createAppealVerdict({ serviceDate: new Date(2025, 0, 1) }),
        createCase(new Date(2024, 11, 1)),
      )
    })

    it('should throw bad request without updating', () => {
      expect(then.error).toBeInstanceOf(BadRequestException)
      expect(then.error.message).toContain(
        `Appeal deadline has passed for case ${caseId}`,
      )
      expect(mockAppealVerdictRepositoryService.update).not.toHaveBeenCalled()
    })
  })
})
