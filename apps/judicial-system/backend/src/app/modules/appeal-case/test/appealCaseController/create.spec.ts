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
  CaseIndictmentRulingDecision,
  CaseState,
  CaseType,
  InstitutionType,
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

type GivenWhenThen = (
  theCase: Case,
  user: User,
  rulingFileId?: string,
) => Promise<Then>

describe('AppealCaseController - Create', () => {
  const caseId = uuid()
  const appealCaseId = uuid()

  const prosecutor = {
    id: uuid(),
    role: UserRole.PROSECUTOR,
    nationalId: '0000000000',
    institution: { type: InstitutionType.POLICE_PROSECUTORS_OFFICE },
  } as User

  const defender = {
    id: uuid(),
    role: UserRole.DEFENDER,
    nationalId: '1111111111',
  } as User

  const createdAppealCase = { id: appealCaseId, caseId } as AppealCase

  const caseLevelDecision = (
    partyRole: AppealDecisionPartyRole,
    decision: CaseAppealDecision,
  ) => ({ rulingFileId: null, partyRole, decision })

  // A request case whose ruling either side may still appeal: completed with
  // a ruling, not appealed, and both sides postponed their decision in court.
  const appealableRequestCase = (overrides: Record<string, unknown> = {}) =>
    ({
      id: caseId,
      type: CaseType.CUSTODY,
      state: CaseState.ACCEPTED,
      rulingDate: new Date(),
      caseFiles: [],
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
      appealCaseController,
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

    givenWhenThen = async (theCase, user, rulingFileId) => {
      const then = {} as Then

      const dto: CreateAppealCaseDto = { rulingFileId }

      // The route is guarded by CaseExistsForUpdateGuard, so the request
      // transaction is already open - and holding a lock on this case row -
      // by the time the handler runs. Guards do not execute in controller
      // unit tests, so the request context and that transaction are set up
      // here instead.
      try {
        await runInRequestContext(async () => {
          transactionContext = getTransactionContext()

          await getOrCreateTransaction(mockSequelize)

          then.result = await appealCaseController.create(
            caseId,
            user,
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

  describe('prosecution user appeals a restriction case', () => {
    const theCase = appealableRequestCase()
    let then: Then

    beforeEach(async () => {
      then = await givenWhenThen(theCase, prosecutor)
    })

    it('should create an appealed appeal case in the transaction the guard opened, without opening another', () => {
      // Once, by the stand-in for CaseExistsForUpdateGuard above. A second
      // call would be the handler opening a transaction of its own, which
      // would block on the guard's row lock and deadlock the request.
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

    it('should record an APPEALED event with the actor snapshot incl. user id', () => {
      expect(mockAppealEventLogRepositoryService.create).toHaveBeenCalledWith(
        {
          caseId,
          appealCaseId,
          eventType: AppealEventType.APPEALED,
          appealOrigin: AppealOrigin.OUT_OF_COURT,
          userRole: UserRole.PROSECUTOR,
          userId: prosecutor.id,
          nationalId: prosecutor.nationalId,
          userName: prosecutor.name,
          userTitle: prosecutor.title,
          institutionName: prosecutor.institution?.name,
        },
        { transaction },
      )
    })

    it('should queue the appeal to court of appeals notification', () => {
      expect(queueMessagesAfterCommit).toHaveBeenCalledWith(
        expect.objectContaining({
          type: MessageType.APPEAL_CASE_NOTIFICATION,
          caseId,
          body: {
            type: AppealCaseNotificationType.APPEAL_TO_COURT_OF_APPEALS,
          },
        }),
      )
    })
  })

  describe('prosecution user appeals a non-dismissed indictment case', () => {
    const theCase = {
      id: caseId,
      type: CaseType.INDICTMENT,
      indictmentRulingDecision: CaseIndictmentRulingDecision.RULING,
      caseFiles: [],
    } as unknown as Case
    let then: Then

    beforeEach(async () => {
      then = await givenWhenThen(theCase, prosecutor)
    })

    it('should throw ForbiddenException', () => {
      expect(then.error).toBeInstanceOf(ForbiddenException)
      expect(then.error.message).toBe(
        'Only dismissed indictment cases can be appealed',
      )
      expect(mockAppealCaseRepositoryService.create).not.toHaveBeenCalled()
    })

    // Nothing was appealed, so nothing is announced - not even after a
    // commit that will not happen.
    it('should not register an event', () => {
      expect(mockEventService.postEvent).not.toHaveBeenCalled()
      expect(transactionContext?.afterCommit).toHaveLength(0)
    })
  })

  describe('defence user appeals a ruling order', () => {
    const rulingFileId = uuid()
    const defendantId = uuid()

    const caseWithDecision = (decision: CaseAppealDecision) =>
      ({
        id: caseId,
        type: CaseType.INDICTMENT,
        caseFiles: [
          {
            id: rulingFileId,
            category: CaseFileCategory.COURT_INDICTMENT_RULING_ORDER,
          },
        ],
        defendants: [
          {
            id: defendantId,
            isDefenderChoiceConfirmed: true,
            defenderNationalId: defender.nationalId,
          },
        ],
        appealDecisions: [
          {
            rulingFileId,
            partyRole: AppealDecisionPartyRole.DEFENDANT,
            defendantId,
            decision,
          },
        ],
      } as unknown as Case)

    describe('that the defendant accepted in court', () => {
      let then: Then

      beforeEach(async () => {
        then = await givenWhenThen(
          caseWithDecision(CaseAppealDecision.ACCEPT),
          defender,
          rulingFileId,
        )
      })

      it('should reject the appeal and create nothing', () => {
        expect(then.error).toBeInstanceOf(ForbiddenException)
        expect(mockAppealCaseRepositoryService.create).not.toHaveBeenCalled()
      })
    })

    describe('that the defendant took the deadline on in court (POSTPONE)', () => {
      let then: Then

      beforeEach(async () => {
        then = await givenWhenThen(
          caseWithDecision(CaseAppealDecision.POSTPONE),
          defender,
          rulingFileId,
        )
      })

      it('should create the ruling order appeal case', () => {
        expect(then.error).toBeUndefined()
        expect(mockAppealCaseRepositoryService.create).toHaveBeenCalledWith(
          caseId,
          expect.objectContaining({
            appealState: AppealCaseState.APPEALED,
            rulingFileId,
          }),
          { transaction },
        )
      })
    })
  })

  describe('defence user representing multiple defendants appeals a dismissal', () => {
    const defendantId1 = uuid()
    const defendantId2 = uuid()
    let then: Then

    beforeEach(async () => {
      then = await givenWhenThen(
        {
          id: caseId,
          type: CaseType.INDICTMENT,
          indictmentRulingDecision: CaseIndictmentRulingDecision.DISMISSAL,
          defendants: [
            {
              id: defendantId1,
              isDefenderChoiceConfirmed: true,
              defenderNationalId: defender.nationalId,
            },
            {
              id: defendantId2,
              isDefenderChoiceConfirmed: true,
              defenderNationalId: defender.nationalId,
            },
          ],
        } as unknown as Case,
        defender,
        undefined,
      )
    })

    it('records an APPEALED event for each represented defendant', () => {
      expect(then.error).toBeUndefined()
      expect(mockAppealEventLogRepositoryService.create).toHaveBeenCalledTimes(
        2,
      )
      expect(mockAppealEventLogRepositoryService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          eventType: AppealEventType.APPEALED,
          userRole: UserRole.DEFENDER,
          defendantId: defendantId1,
        }),
        { transaction },
      )
      expect(mockAppealEventLogRepositoryService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          eventType: AppealEventType.APPEALED,
          userRole: UserRole.DEFENDER,
          defendantId: defendantId2,
        }),
        { transaction },
      )
    })
  })

  describe('prosecution user appeals a request case that cannot be appealed', () => {
    describe.each([
      ['is not completed', { state: CaseState.RECEIVED, rulingDate: null }],
      ['has no ruling date', { rulingDate: null }],
      ['was completed without a ruling', { isCompletedWithoutRuling: true }],
      [
        'the prosecution accepted the ruling of in court',
        {
          appealDecisions: [
            caseLevelDecision(
              AppealDecisionPartyRole.PROSECUTOR,
              CaseAppealDecision.ACCEPT,
            ),
            caseLevelDecision(
              AppealDecisionPartyRole.DEFENDANT,
              CaseAppealDecision.POSTPONE,
            ),
          ],
        },
      ],
      [
        'the prosecution has no decision on in court',
        {
          appealDecisions: [
            caseLevelDecision(
              AppealDecisionPartyRole.DEFENDANT,
              CaseAppealDecision.POSTPONE,
            ),
          ],
        },
      ],
    ])('because the case %s', (_, overrides) => {
      let then: Then

      beforeEach(async () => {
        then = await givenWhenThen(appealableRequestCase(overrides), prosecutor)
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
            prosecutor,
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

  describe('prosecution user appeals a request case after the appeal deadline', () => {
    let then: Then

    beforeEach(async () => {
      then = await givenWhenThen(
        appealableRequestCase({ rulingDate: new Date('2020-01-01T12:00:00Z') }),
        prosecutor,
      )
    })

    it('should create the appeal case', () => {
      expect(then.error).toBeUndefined()
      expect(mockAppealCaseRepositoryService.create).toHaveBeenCalled()
    })
  })

  describe('prosecution user appeals a request case the prosecution had no decision to make on in court', () => {
    let then: Then

    beforeEach(async () => {
      then = await givenWhenThen(
        appealableRequestCase({
          appealDecisions: [
            caseLevelDecision(
              AppealDecisionPartyRole.PROSECUTOR,
              CaseAppealDecision.NOT_APPLICABLE,
            ),
            caseLevelDecision(
              AppealDecisionPartyRole.DEFENDANT,
              CaseAppealDecision.ACCEPT,
            ),
          ],
        }),
        prosecutor,
      )
    })

    it('should create the appeal case', () => {
      expect(then.error).toBeUndefined()
      expect(mockAppealCaseRepositoryService.create).toHaveBeenCalled()
    })
  })

  describe('appeal brief case files are delivered to court', () => {
    const rvgFileId = uuid()
    const theCase = appealableRequestCase({
      caseFiles: [
        {
          id: rvgFileId,
          state: CaseFileState.STORED_IN_RVG,
          isKeyAccessible: true,
          category: CaseFileCategory.PROSECUTOR_APPEAL_BRIEF,
        },
      ],
    })

    beforeEach(async () => {
      await givenWhenThen(theCase, prosecutor)
    })

    it('should queue delivery of the appeal brief file', () => {
      expect(queueMessagesAfterCommit).toHaveBeenCalledWith(
        expect.objectContaining({
          type: MessageType.DELIVERY_TO_COURT_CASE_FILE,
          caseId,
          elementId: rvgFileId,
        }),
      )
    })
  })
})
