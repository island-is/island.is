import { Transaction } from 'sequelize'
import { Sequelize } from 'sequelize-typescript'
import { v4 as uuid } from 'uuid'

import { ConflictException, ForbiddenException } from '@nestjs/common'

import { MessageType } from '@island.is/judicial-system/message'
import {
  AppealCaseNotificationType,
  AppealCaseState,
  AppealCaseType,
  AppealDecisionPartyRole,
  AppealEventType,
  AppealOrigin,
  CaseAppealDecision,
  CaseFileCategory,
  CaseFileState,
  CaseState,
  CaseType,
  RequestSharedWhen,
  User,
  UserRole,
} from '@island.is/judicial-system/types'

import { createTestingAppealCaseModule } from '../createTestingAppealCaseModule'

import { nowFactory } from '../../../../factories'
import {
  getOrCreateTransaction,
  getTransactionContext,
  queueMessagesAfterCommit,
  TransactionContext,
} from '../../../../middleware'
import { runInRequestContext } from '../../../../test'
import { EventService } from '../../../event'
import {
  AppealCase,
  AppealCaseRepositoryService,
  AppealDecisionRepositoryService,
  AppealEventLogRepositoryService,
  Case,
} from '../../../repository'
import { CreateAppealCaseDto } from '../../dto/createAppealCase.dto'

jest.mock('../../../../middleware/queueMessagesAfterCommit')
jest.mock('../../../../factories')

interface Then {
  result: AppealCase
  error: Error
}

type GivenWhenThen = (theCase: Case, dto?: CreateAppealCaseDto) => Promise<Then>

describe('LimitedAccessAppealCaseController - Create', () => {
  const caseId = uuid()
  const appealCaseId = uuid()
  const defenderNationalId = '1111111111'

  const defender = {
    id: uuid(),
    role: UserRole.DEFENDER,
    nationalId: defenderNationalId,
  } as User

  const createdAppealCase = { id: appealCaseId, caseId } as AppealCase

  const caseLevelDecision = (
    partyRole: AppealDecisionPartyRole,
    decision: CaseAppealDecision,
  ) => ({ rulingFileId: null, partyRole, decision })

  // A request case whose ruling either side may still appeal: completed with
  // a ruling, not appealed, and both sides postponed their decision in court.
  // The user defends one of its two defendants.
  const appealableRequestCase = (overrides: Record<string, unknown> = {}) =>
    ({
      id: caseId,
      type: CaseType.CUSTODY,
      state: CaseState.ACCEPTED,
      rulingDate: new Date(),
      caseFiles: [],
      defendants: [
        { id: uuid(), defenderNationalId: '2222222222' },
        { id: uuid(), defenderNationalId },
      ],
      appealDecisions: [
        caseLevelDecision(
          AppealDecisionPartyRole.PROSECUTOR,
          CaseAppealDecision.POSTPONE,
        ),
        caseLevelDecision(
          AppealDecisionPartyRole.DEFENDANT,
          CaseAppealDecision.POSTPONE,
        ),
      ],
      ...overrides,
    } as unknown as Case)

  const now = new Date('2024-01-15T10:00:00Z')

  let mockAppealCaseRepositoryService: AppealCaseRepositoryService
  let mockAppealDecisionRepositoryService: AppealDecisionRepositoryService
  let mockAppealEventLogRepositoryService: AppealEventLogRepositoryService
  let mockEventService: EventService
  let mockSequelize: Sequelize
  let transaction: Transaction
  let transactionContext: TransactionContext | undefined
  let givenWhenThen: GivenWhenThen

  beforeEach(async () => {
    jest.clearAllMocks()

    const {
      limitedAccessAppealCaseController,
      appealCaseRepositoryService,
      appealDecisionRepositoryService,
      appealEventLogRepositoryService,
      eventService,
      sequelize,
    } = await createTestingAppealCaseModule()

    mockAppealCaseRepositoryService = appealCaseRepositoryService
    mockAppealDecisionRepositoryService = appealDecisionRepositoryService
    mockAppealEventLogRepositoryService = appealEventLogRepositoryService
    mockEventService = eventService

    const mockNowFactory = nowFactory as jest.Mock
    mockNowFactory.mockReturnValue(now)

    mockSequelize = sequelize
    transactionContext = undefined

    const mockTransaction = sequelize.transaction as jest.Mock
    transaction = {} as Transaction
    mockTransaction.mockResolvedValue(transaction)

    const mockCreate = mockAppealCaseRepositoryService.create as jest.Mock
    mockCreate.mockResolvedValue(createdAppealCase)

    givenWhenThen = async (theCase, dto = {}) => {
      const then = {} as Then

      // The route is guarded by LimitedAccessCaseExistsForUpdateGuard, so the
      // request transaction is already open - and holding a lock on this case
      // row - by the time the handler runs. Guards do not execute in
      // controller unit tests, so the request context and that transaction
      // are set up here instead.
      try {
        await runInRequestContext(async () => {
          transactionContext = getTransactionContext()

          await getOrCreateTransaction(mockSequelize)

          then.result = await limitedAccessAppealCaseController.create(
            caseId,
            defender,
            theCase,
            dto,
          )
        })
      } catch (error) {
        then.error = error as Error
      }

      return then
    }
  })

  describe('defence user appeals a restriction case', () => {
    const theCase = appealableRequestCase()
    let then: Then

    beforeEach(async () => {
      then = await givenWhenThen(theCase)
    })

    it('should create an appealed appeal case in the transaction the guard opened, without opening another', () => {
      // Once, by the stand-in for LimitedAccessCaseExistsForUpdateGuard above.
      // A second call would be the handler opening a transaction of its own,
      // which would block on the guard's row lock and deadlock the request.
      expect(mockSequelize.transaction).toHaveBeenCalledTimes(1)
      expect(mockAppealCaseRepositoryService.create).toHaveBeenCalledWith(
        caseId,
        {
          appealType: AppealCaseType.RULING,
          appealState: AppealCaseState.APPEALED,
          appealDate: now,
        },
        { transaction },
      )
      expect(then.result).toBe(createdAppealCase)
    })

    it('should register the create appeal event rather than posting it inline', () => {
      expect(mockEventService.postEvent).not.toHaveBeenCalled()
      expect(transactionContext?.afterCommit).toHaveLength(1)
    })

    it('should post the create appeal event once the transaction has committed', async () => {
      await Promise.all(
        (transactionContext?.afterCommit ?? []).map((callback) => callback()),
      )

      expect(mockEventService.postEvent).toHaveBeenCalledWith(
        'CREATE_APPEAL',
        theCase,
      )
    })

    it('should not touch appeal_decision rows for an out-of-court appeal', () => {
      expect(mockAppealDecisionRepositoryService.upsert).not.toHaveBeenCalled()
    })

    it('should record an APPEALED event for the defence side (no user id)', () => {
      expect(mockAppealEventLogRepositoryService.create).toHaveBeenCalledWith(
        {
          caseId,
          appealCaseId,
          eventType: AppealEventType.APPEALED,
          appealOrigin: AppealOrigin.OUT_OF_COURT,
          userRole: UserRole.DEFENDER,
          userId: undefined,
          nationalId: defender.nationalId,
          userName: defender.name,
          userTitle: defender.title,
          institutionName: defender.institution?.name,
        },
        { transaction },
      )
    })

    it('should queue the appeal to court of appeals notification', () => {
      expect(queueMessagesAfterCommit).toHaveBeenCalledWith(
        expect.objectContaining({
          type: MessageType.APPEAL_CASE_NOTIFICATION,
          caseId,
          body: { type: AppealCaseNotificationType.APPEAL_TO_COURT_OF_APPEALS },
        }),
      )
    })
  })

  describe('defence user appeals a request case that cannot be appealed', () => {
    describe.each([
      ['is not completed', { state: CaseState.RECEIVED, rulingDate: null }],
      ['has no ruling date', { rulingDate: null }],
      ['was completed without a ruling', { isCompletedWithoutRuling: true }],
      [
        'the defence accepted the ruling of in court',
        {
          appealDecisions: [
            caseLevelDecision(
              AppealDecisionPartyRole.PROSECUTOR,
              CaseAppealDecision.POSTPONE,
            ),
            caseLevelDecision(
              AppealDecisionPartyRole.DEFENDANT,
              CaseAppealDecision.ACCEPT,
            ),
          ],
        },
      ],
      [
        'has no defendant the user defends',
        { defendants: [{ id: uuid(), defenderNationalId: '2222222222' }] },
      ],
      [
        'has the user as the lawyer of a victim, not as a defender',
        {
          defendants: [{ id: uuid(), defenderNationalId: '2222222222' }],
          victims: [
            {
              id: uuid(),
              lawyerNationalId: defenderNationalId,
              lawyerAccessToRequest: RequestSharedWhen.READY_FOR_COURT,
            },
          ],
        },
      ],
    ])('because the case %s', (_, overrides) => {
      let then: Then

      beforeEach(async () => {
        then = await givenWhenThen(appealableRequestCase(overrides))
      })

      it('should refuse the appeal and create nothing', () => {
        expect(then.error).toBeInstanceOf(ForbiddenException)
        expect(mockAppealCaseRepositoryService.create).not.toHaveBeenCalled()
        expect(
          mockAppealEventLogRepositoryService.create,
        ).not.toHaveBeenCalled()
        expect(queueMessagesAfterCommit).not.toHaveBeenCalled()
        expect(transactionContext?.afterCommit).toHaveLength(0)
      })
    })

    describe.each(Object.values(AppealCaseState))(
      'because it already has an appeal in state %s',
      (appealState) => {
        let then: Then

        beforeEach(async () => {
          then = await givenWhenThen(
            appealableRequestCase({ appealCase: { id: uuid(), appealState } }),
          )
        })

        it('should answer with a conflict and create nothing', () => {
          expect(then.error).toBeInstanceOf(ConflictException)
          expect(mockAppealCaseRepositoryService.create).not.toHaveBeenCalled()
          expect(queueMessagesAfterCommit).not.toHaveBeenCalled()
        })
      },
    )
  })

  describe('defence user appeals a request case after the appeal deadline', () => {
    let then: Then

    beforeEach(async () => {
      then = await givenWhenThen(
        appealableRequestCase({ rulingDate: new Date('2020-01-01T12:00:00Z') }),
      )
    })

    it('should create the appeal case', () => {
      expect(then.error).toBeUndefined()
      expect(mockAppealCaseRepositoryService.create).toHaveBeenCalled()
    })
  })

  describe('defence user appeals a request case the prosecution accepted the ruling of in court', () => {
    let then: Then

    beforeEach(async () => {
      then = await givenWhenThen(
        appealableRequestCase({
          appealDecisions: [
            caseLevelDecision(
              AppealDecisionPartyRole.PROSECUTOR,
              CaseAppealDecision.ACCEPT,
            ),
            caseLevelDecision(
              AppealDecisionPartyRole.DEFENDANT,
              CaseAppealDecision.NOT_APPLICABLE,
            ),
          ],
        }),
      )
    })

    it('should create the appeal case', () => {
      expect(then.error).toBeUndefined()
      expect(mockAppealCaseRepositoryService.create).toHaveBeenCalled()
    })
  })

  describe('defence user appeals a ruling order on an indictment case', () => {
    const rulingFileId = uuid()
    const briefFileId = uuid()
    const defendantId = uuid()
    const theCase = {
      id: caseId,
      type: CaseType.INDICTMENT,
      state: 'RECEIVED',
      caseFiles: [
        {
          id: rulingFileId,
          category: CaseFileCategory.COURT_INDICTMENT_RULING_ORDER,
        },
        {
          id: briefFileId,
          rulingFileId,
          state: CaseFileState.STORED_IN_RVG,
          isKeyAccessible: true,
          category: CaseFileCategory.DEFENDANT_APPEAL_BRIEF,
        },
        {
          id: uuid(),
          rulingFileId: uuid(),
          state: CaseFileState.STORED_IN_RVG,
          isKeyAccessible: true,
          category: CaseFileCategory.DEFENDANT_APPEAL_BRIEF,
        },
      ],
      defendants: [
        {
          id: defendantId,
          isDefenderChoiceConfirmed: true,
          defenderNationalId,
        },
      ],
    } as unknown as Case
    const createdRulingOrderAppeal = {
      ...createdAppealCase,
      rulingFileId,
    } as AppealCase
    let then: Then

    beforeEach(async () => {
      const mockCreate = mockAppealCaseRepositoryService.create as jest.Mock
      mockCreate.mockResolvedValue(createdRulingOrderAppeal)

      then = await givenWhenThen(theCase, { rulingFileId })
    })

    it('should create a ruling-order appeal', () => {
      expect(mockAppealCaseRepositoryService.create).toHaveBeenCalledWith(
        caseId,
        {
          appealType: AppealCaseType.RULING,
          appealState: AppealCaseState.APPEALED,
          rulingFileId,
          appealDate: now,
        },
        { transaction },
      )
      expect(then.result).toBe(createdRulingOrderAppeal)
    })

    it('should not touch appeal_decision rows for an out-of-court appeal', () => {
      expect(mockAppealDecisionRepositoryService.upsert).not.toHaveBeenCalled()
    })

    it('should queue delivery of the appeal brief filed against this ruling order', () => {
      expect(queueMessagesAfterCommit).toHaveBeenCalledWith(
        expect.objectContaining({
          type: MessageType.DELIVERY_TO_COURT_CASE_FILE,
          caseId,
          elementId: briefFileId,
        }),
      )
    })

    it('should queue the appeal notification for the ruling-order appeal', () => {
      expect(queueMessagesAfterCommit).toHaveBeenCalledWith(
        expect.objectContaining({
          type: MessageType.APPEAL_CASE_NOTIFICATION,
          caseId,
          elementId: appealCaseId,
          body: { type: AppealCaseNotificationType.APPEAL_TO_COURT_OF_APPEALS },
        }),
      )
    })

    it('should queue nothing else', () => {
      expect(queueMessagesAfterCommit).toHaveBeenCalledTimes(2)
    })

    it('should record an APPEALED event tied to the represented defendant', () => {
      expect(mockAppealEventLogRepositoryService.create).toHaveBeenCalledWith(
        {
          caseId,
          appealCaseId,
          eventType: AppealEventType.APPEALED,
          appealOrigin: AppealOrigin.OUT_OF_COURT,
          userRole: UserRole.DEFENDER,
          userId: undefined,
          defendantId,
          nationalId: defender.nationalId,
          userName: defender.name,
          userTitle: defender.title,
          institutionName: defender.institution?.name,
        },
        { transaction },
      )
    })
  })

  describe('defence user appeals a ruling order on a non-indictment case', () => {
    const rulingFileId = uuid()
    const theCase = {
      id: caseId,
      type: CaseType.CUSTODY,
      state: 'RECEIVED',
      caseFiles: [],
    } as unknown as Case
    let then: Then

    beforeEach(async () => {
      then = await givenWhenThen(theCase, { rulingFileId })
    })

    it('should throw ForbiddenException', () => {
      expect(then.error).toBeInstanceOf(ForbiddenException)
      expect(then.error.message).toBe(
        'Only indictment cases support ruling-order appeals',
      )
      expect(mockAppealCaseRepositoryService.create).not.toHaveBeenCalled()
    })

    it('should announce nothing', () => {
      expect(mockEventService.postEvent).not.toHaveBeenCalled()
      expect(transactionContext?.afterCommit).toHaveLength(0)
    })
  })
})
