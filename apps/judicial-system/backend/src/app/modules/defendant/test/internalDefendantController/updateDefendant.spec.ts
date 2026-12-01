import { Transaction } from 'sequelize'
import { v4 as uuid } from 'uuid'

import { ForbiddenException } from '@nestjs/common'

import { DefenderChoice } from '@island.is/judicial-system/types'

import { createTestingDefendantModule } from '../createTestingDefendantModule'

import { runInRequestContext } from '../../../../test'
import {
  Case,
  Defendant,
  DefendantRepositoryService,
} from '../../../repository'
import { InternalUpdateDefendantDto } from '../../dto/internalUpdateDefendant.dto'

interface Then {
  result?: Defendant
  error?: Error
}

type GivenWhenThen = (
  defendant: Defendant,
  update: InternalUpdateDefendantDto,
) => Promise<Then>

describe('InternalDefendantController - Update defendant', () => {
  const caseId = uuid()
  const defendantId = uuid()
  const defendantNationalId = uuid()
  let mockDefendantRepositoryService: DefendantRepositoryService
  let transaction: Transaction
  let givenWhenThen: GivenWhenThen

  beforeEach(async () => {
    const {
      sequelize,
      defendantRepositoryService,
      internalDefendantController,
    } = await createTestingDefendantModule()

    const mockTransaction = sequelize.transaction as jest.Mock
    transaction = {} as Transaction
    mockTransaction.mockResolvedValue(transaction)

    mockDefendantRepositoryService = defendantRepositoryService
    const mockUpdate = mockDefendantRepositoryService.update as jest.Mock
    mockUpdate.mockRejectedValue(new Error('Some error'))

    givenWhenThen = async (defendant, update) => {
      const then: Then = {}

      // Guards do not execute in controller unit tests, so the request
      // context the handler takes its transaction from is set up here.
      try {
        await runInRequestContext(async () => {
          then.result = await internalDefendantController.updateDefendant(
            caseId,
            defendantNationalId,
            { id: caseId, defendants: [defendant] } as Case,
            defendant,
            update,
          )
        })
      } catch (error) {
        then.error = error as Error
      }

      return then
    }
  })

  describe('update defendant', () => {
    const update = { defenderName: 'somevalue' } as InternalUpdateDefendantDto
    const defendant = {
      id: defendantId,
      nationalId: defendantNationalId,
    } as Defendant
    const updatedDefendant = {
      id: defendantId,
      nationalId: defendantNationalId,
      ...update,
    }
    let then: Then

    beforeEach(async () => {
      const mockUpdate = mockDefendantRepositoryService.update as jest.Mock
      mockUpdate.mockResolvedValue(updatedDefendant)

      then = await givenWhenThen(defendant, update)
    })

    it('should update the defendant', async () => {
      expect(mockDefendantRepositoryService.update).toHaveBeenCalledWith(
        caseId,
        defendantId,
        { ...update },
        { transaction },
      )
      expect(then.result).toEqual(updatedDefendant)
    })
  })

  describe('requested appeal defender wish', () => {
    const defendant = {
      id: defendantId,
      nationalId: defendantNationalId,
    } as Defendant

    it('writes a first WAIVE wish', async () => {
      const update: InternalUpdateDefendantDto = {
        requestedAppealDefenderChoice: DefenderChoice.WAIVE,
      }
      const mockUpdate = mockDefendantRepositoryService.update as jest.Mock
      mockUpdate.mockResolvedValue({ ...defendant, ...update })

      const then = await givenWhenThen(defendant, update)

      expect(then.error).toBeUndefined()
      expect(mockDefendantRepositoryService.update).toHaveBeenCalledWith(
        caseId,
        defendantId,
        update,
        { transaction },
      )
    })

    it('writes a first CHOOSE wish', async () => {
      const update: InternalUpdateDefendantDto = {
        requestedAppealDefenderChoice: DefenderChoice.CHOOSE,
        requestedAppealDefenderNationalId: '0000000000',
        requestedAppealDefenderName: 'Lára Lögmann',
      }
      const mockUpdate = mockDefendantRepositoryService.update as jest.Mock
      mockUpdate.mockResolvedValue({ ...defendant, ...update })

      const then = await givenWhenThen(defendant, update)

      expect(then.error).toBeUndefined()
      expect(mockDefendantRepositoryService.update).toHaveBeenCalledWith(
        caseId,
        defendantId,
        update,
        { transaction },
      )
    })

    it('refuses a second wish', async () => {
      const then = await givenWhenThen(
        {
          ...defendant,
          requestedAppealDefenderChoice: DefenderChoice.WAIVE,
        } as Defendant,
        { requestedAppealDefenderChoice: DefenderChoice.CHOOSE },
      )

      expect(then.error).toBeInstanceOf(ForbiddenException)
      expect(then.error?.message).toBe(
        'Appeal defender choice can no longer be changed',
      )
      expect(mockDefendantRepositoryService.update).not.toHaveBeenCalled()
    })

    it('refuses a wish after the court has confirmed appeal counsel', async () => {
      const then = await givenWhenThen(
        {
          ...defendant,
          isAppealDefenderConfirmed: true,
          appealDefenderName: 'Court Defender',
        } as Defendant,
        { requestedAppealDefenderChoice: DefenderChoice.WAIVE },
      )

      expect(then.error).toBeInstanceOf(ForbiddenException)
      expect(mockDefendantRepositoryService.update).not.toHaveBeenCalled()
    })

    it('does not block an update that touches no wish field', async () => {
      const update: InternalUpdateDefendantDto = {
        defenderName: 'District Defender',
      }
      const lockedDefendant = {
        ...defendant,
        requestedAppealDefenderChoice: DefenderChoice.WAIVE,
        isAppealDefenderConfirmed: true,
      } as Defendant
      const mockUpdate = mockDefendantRepositoryService.update as jest.Mock
      mockUpdate.mockResolvedValue({ ...lockedDefendant, ...update })

      const then = await givenWhenThen(lockedDefendant, update)

      expect(then.error).toBeUndefined()
      expect(mockDefendantRepositoryService.update).toHaveBeenCalledWith(
        caseId,
        defendantId,
        update,
        { transaction },
      )
    })
  })
})
