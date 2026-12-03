import { Transaction } from 'sequelize'
import { Sequelize } from 'sequelize-typescript'
import { v4 as uuid } from 'uuid'

import { BadRequestException, ForbiddenException } from '@nestjs/common'

import { MessageType } from '@island.is/judicial-system/message'
import {
  AppealCaseNotificationType,
  AppealCaseRulingDecision,
  AppealCaseState,
  AppealCaseTransition,
  AppealCaseType,
  AppealDecisionPartyRole,
  AppealEventType,
  AppealRulingType,
  CaseAppealDecision,
  CaseFileCategory,
  CaseFileState,
  CaseOrigin,
  CaseType,
  InstitutionType,
  User,
  UserRole,
  VerdictAppealStatus,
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
  AppealDecision,
  AppealDecisionRepositoryService,
  AppealEventLog,
  AppealEventLogRepositoryService,
  Case,
  DefendantRepositoryService,
} from '../../../repository'
import { TransitionAppealCaseDto } from '../../dto/transitionAppealCase.dto'

jest.mock('../../../../middleware/queueMessagesAfterCommit')
jest.mock('../../../../factories')

interface Then {
  result: AppealCase
  error: Error
}

type GivenWhenThen = (
  theCase: Case,
  appealCase: AppealCase,
  transition: AppealCaseTransition,
  actingUser?: User,
) => Promise<Then>

describe('AppealCaseController - Transition', () => {
  const caseId = uuid()
  const appealCaseId = uuid()

  const user = {
    id: uuid(),
    role: UserRole.COURT_OF_APPEALS_JUDGE,
    institution: { type: InstitutionType.COURT_OF_APPEALS },
  } as User

  const now = new Date('2024-01-15T10:00:00Z')

  let mockAppealCaseRepositoryService: AppealCaseRepositoryService
  let mockAppealDecisionRepositoryService: AppealDecisionRepositoryService
  let mockAppealEventLogRepositoryService: AppealEventLogRepositoryService
  let mockDefendantRepositoryService: DefendantRepositoryService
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
      defendantRepositoryService,
      eventService,
      sequelize,
    } = await createTestingAppealCaseModule()

    mockAppealCaseRepositoryService = appealCaseRepositoryService
    mockAppealDecisionRepositoryService = appealDecisionRepositoryService
    mockAppealEventLogRepositoryService = appealEventLogRepositoryService
    mockDefendantRepositoryService = defendantRepositoryService
    mockEventService = eventService

    const mockNowFactory = nowFactory as jest.Mock
    mockNowFactory.mockReturnValue(now)

    mockSequelize = sequelize
    transactionContext = undefined

    const mockTransaction = sequelize.transaction as jest.Mock
    transaction = {} as Transaction
    mockTransaction.mockResolvedValue(transaction)

    givenWhenThen = async (
      theCase,
      appealCase,
      transition,
      actingUser = user,
    ) => {
      const then = {} as Then

      const dto: TransitionAppealCaseDto = { transition }

      const updatedAppealCase = { ...appealCase } as AppealCase
      const mockUpdate = mockAppealCaseRepositoryService.update as jest.Mock
      mockUpdate.mockResolvedValueOnce(updatedAppealCase)

      // The route is guarded by CaseExistsForUpdateGuard, so the request
      // transaction is already open - and holding a lock on this case row -
      // by the time the handler runs. Guards do not execute in controller
      // unit tests, so the request context and that transaction are set up
      // here instead.
      try {
        await runInRequestContext(async () => {
          transactionContext = getTransactionContext()

          await getOrCreateTransaction(mockSequelize)

          then.result = await appealCaseController.transition(
            caseId,
            appealCaseId,
            actingUser,
            theCase,
            appealCase,
            dto,
          )
        })
      } catch (error) {
        then.error = error as Error
      }

      return then
    }
  })

  // A verdict appeal is withdrawn, confirmed or completed; the transitions that
  // carry a ruling appeal through the court of appeals are refused on one.
  describe('a verdict appeal', () => {
    const theCase = { id: caseId, type: CaseType.INDICTMENT } as Case
    const verdictAppealCase = {
      id: appealCaseId,
      appealType: AppealCaseType.VERDICT,
      appealState: AppealCaseState.APPEALED,
    } as AppealCase

    it.each([
      AppealCaseTransition.RECEIVE_APPEAL,
      AppealCaseTransition.REOPEN_APPEAL,
    ])('should refuse %s', async (transition) => {
      const then = await givenWhenThen(theCase, verdictAppealCase, transition)

      expect(then.error).toBeInstanceOf(ForbiddenException)
      expect(mockAppealCaseRepositoryService.update).not.toHaveBeenCalled()
      expect(queueMessagesAfterCommit).not.toHaveBeenCalled()
      expect(mockEventService.postEvent).not.toHaveBeenCalled()
      expect(transactionContext?.afterCommit).toHaveLength(0)
    })
  })

  // The backend takes a confirmation back itself when the court changes what
  // it confirmed; no user can ask for it.
  describe('take back the confirmation of a verdict appeal', () => {
    it.each([
      [AppealCaseType.VERDICT, AppealCaseState.READY_TO_COMPLETE],
      [AppealCaseType.VERDICT, AppealCaseState.APPEALED],
      [AppealCaseType.RULING, AppealCaseState.RECEIVED],
    ])(
      'should refuse it on a %s appeal in state %s',
      async (appealType, appealState) => {
        const then = await givenWhenThen(
          { id: caseId, type: CaseType.INDICTMENT } as Case,
          { id: appealCaseId, appealType, appealState } as AppealCase,
          AppealCaseTransition.UNMARK_APPEAL_READY_TO_COMPLETE,
        )

        expect(then.error).toBeInstanceOf(ForbiddenException)
        expect(mockAppealCaseRepositoryService.update).not.toHaveBeenCalled()
        expect(queueMessagesAfterCommit).not.toHaveBeenCalled()
        expect(mockEventService.postEvent).not.toHaveBeenCalled()
        expect(transactionContext?.afterCommit).toHaveLength(0)
      },
    )
  })

  describe('confirm a verdict appeal', () => {
    const concludedDate = new Date('2024-01-10T00:00:00Z')
    const rulingFile = {
      id: uuid(),
      key: `${caseId}/${uuid()}/domur.pdf`,
      type: 'application/pdf',
      category: CaseFileCategory.VERDICT_APPEAL_RULING,
      state: CaseFileState.STORED_IN_RVG,
      isKeyAccessible: true,
    }
    // A police case with a court case number: a ruling appeal on it would be
    // delivered to the police and both courts on completion.
    const theCase = {
      id: caseId,
      type: CaseType.INDICTMENT,
      origin: CaseOrigin.LOKE,
      courtCaseNumber: 'S-1/2024',
      caseFiles: [rulingFile],
    } as unknown as Case
    const recorded = {
      id: appealCaseId,
      appealType: AppealCaseType.VERDICT,
      appealState: AppealCaseState.APPEALED,
      appealCaseNumber: '1/2024',
      sentAppealSummonses: [{ id: uuid() }],
      verdictAppealStatus: VerdictAppealStatus.COMPLETED,
      appealRulingDecision: AppealCaseRulingDecision.ACCEPTING,
      appealRulingType: AppealRulingType.VERDICT,
      appealConclusion: 'Hinn áfrýjaði dómur skal vera óraskaður.',
      appealRulingDate: concludedDate,
    } as AppealCase

    describe('with everything on record', () => {
      let then: Then

      beforeEach(async () => {
        then = await givenWhenThen(
          theCase,
          recorded,
          AppealCaseTransition.MARK_APPEAL_READY_TO_COMPLETE,
        )
      })

      // The date is the one the court entered, not the day it confirmed.
      it('should mark the appeal ready to complete, keeping its date, in the transaction the guard opened', () => {
        expect(then.error).toBeUndefined()
        expect(mockSequelize.transaction).toHaveBeenCalledTimes(1)
        expect(mockAppealCaseRepositoryService.update).toHaveBeenCalledTimes(1)
        expect(mockAppealCaseRepositoryService.update).toHaveBeenCalledWith(
          appealCaseId,
          { appealState: AppealCaseState.READY_TO_COMPLETE },
          { transaction },
        )
      })

      // The outcome is the court's own until it is released.
      it('should notify nobody and deliver nothing', () => {
        expect(queueMessagesAfterCommit).not.toHaveBeenCalled()
      })

      it('should not announce the confirmation', () => {
        expect(mockEventService.postEvent).not.toHaveBeenCalled()
        expect(transactionContext?.afterCommit).toHaveLength(0)
      })
    })

    it.each([
      ['an outcome', { appealRulingDecision: undefined }, theCase],
      ['a ruling type', { appealRulingType: undefined }, theCase],
      ['a conclusion', { appealConclusion: '  ' }, theCase],
      ['a date of conclusion', { appealRulingDate: undefined }, theCase],
      ['a ruling document', {}, { ...theCase, caseFiles: [] } as Case],
      [
        'a ruling document that is a PDF',
        {},
        {
          ...theCase,
          caseFiles: [
            {
              ...rulingFile,
              type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            },
          ],
        } as Case,
      ],
      [
        'a status of completed',
        { verdictAppealStatus: VerdictAppealStatus.UNDER_ADVISEMENT },
        theCase,
      ],
      ['a status', { verdictAppealStatus: undefined }, theCase],
    ])('should refuse without %s', async (_, missing, c) => {
      const then = await givenWhenThen(
        c as Case,
        { ...recorded, ...missing } as AppealCase,
        AppealCaseTransition.MARK_APPEAL_READY_TO_COMPLETE,
      )

      expect(then.error).toBeInstanceOf(BadRequestException)
      expect(mockAppealCaseRepositoryService.update).not.toHaveBeenCalled()
      expect(queueMessagesAfterCommit).not.toHaveBeenCalled()
      expect(transactionContext?.afterCommit).toHaveLength(0)
    })

    // The court can reach the case through a ruling appeal of it while the
    // public prosecution is still preparing the verdict appeal.
    it.each([
      ['no summons', undefined],
      ['an empty list of summonses', []],
    ])(
      'should refuse an appeal that has not been sent to the court, with %s',
      async (_, sentAppealSummonses) => {
        const then = await givenWhenThen(
          theCase,
          { ...recorded, sentAppealSummonses } as AppealCase,
          AppealCaseTransition.MARK_APPEAL_READY_TO_COMPLETE,
        )

        expect(then.error).toBeInstanceOf(ForbiddenException)
        expect(mockAppealCaseRepositoryService.update).not.toHaveBeenCalled()
        expect(queueMessagesAfterCommit).not.toHaveBeenCalled()
      },
    )

    it.each([
      AppealCaseState.READY_TO_COMPLETE,
      AppealCaseState.COMPLETED,
      AppealCaseState.WITHDRAWN,
    ])('should refuse an appeal that is %s', async (appealState) => {
      const then = await givenWhenThen(
        theCase,
        { ...recorded, appealState } as AppealCase,
        AppealCaseTransition.MARK_APPEAL_READY_TO_COMPLETE,
      )

      expect(then.error).toBeInstanceOf(ForbiddenException)
      expect(mockAppealCaseRepositoryService.update).not.toHaveBeenCalled()
    })

    it('should be refused on a ruling appeal', async () => {
      const then = await givenWhenThen(
        { id: caseId, type: CaseType.CUSTODY } as Case,
        {
          id: appealCaseId,
          appealType: AppealCaseType.RULING,
          appealState: AppealCaseState.RECEIVED,
        } as AppealCase,
        AppealCaseTransition.MARK_APPEAL_READY_TO_COMPLETE,
      )

      expect(then.error).toBeInstanceOf(ForbiddenException)
      expect(mockAppealCaseRepositoryService.update).not.toHaveBeenCalled()
      expect(queueMessagesAfterCommit).not.toHaveBeenCalled()
      expect(transactionContext?.afterCommit).toHaveLength(0)
    })
  })

  describe('complete a verdict appeal', () => {
    const concludedDate = new Date('2024-01-10T00:00:00Z')
    const theCase = {
      id: caseId,
      type: CaseType.INDICTMENT,
      origin: CaseOrigin.LOKE,
      courtCaseNumber: 'S-1/2024',
      caseFiles: [
        {
          id: uuid(),
          key: `${caseId}/${uuid()}/domur.pdf`,
          type: 'application/pdf',
          category: CaseFileCategory.VERDICT_APPEAL_RULING,
          state: CaseFileState.STORED_IN_RVG,
          isKeyAccessible: true,
        },
      ],
    } as unknown as Case
    const confirmed = {
      id: appealCaseId,
      appealType: AppealCaseType.VERDICT,
      appealState: AppealCaseState.READY_TO_COMPLETE,
      appealCaseNumber: '1/2024',
      sentAppealSummonses: [{ id: uuid() }],
      verdictAppealStatus: VerdictAppealStatus.COMPLETED,
      appealRulingDecision: AppealCaseRulingDecision.ACCEPTING,
      appealRulingType: AppealRulingType.VERDICT,
      appealConclusion: 'Hinn áfrýjaði dómur skal vera óraskaður.',
      appealRulingDate: concludedDate,
    } as AppealCase

    describe('once confirmed', () => {
      let then: Then

      beforeEach(async () => {
        then = await givenWhenThen(
          theCase,
          confirmed,
          AppealCaseTransition.COMPLETE_APPEAL,
        )
      })

      it('should complete the appeal, keeping its date and dating the release', () => {
        expect(then.error).toBeUndefined()
        expect(mockSequelize.transaction).toHaveBeenCalledTimes(1)
        expect(mockAppealCaseRepositoryService.update).toHaveBeenCalledTimes(1)
        expect(mockAppealCaseRepositoryService.update).toHaveBeenCalledWith(
          appealCaseId,
          { appealState: AppealCaseState.COMPLETED, appealCompletedDate: now },
          { transaction },
        )
      })

      // The release is an act of the court, naming no party.
      it('should record the release, with the court user as its actor', () => {
        expect(
          mockAppealEventLogRepositoryService.create,
        ).toHaveBeenCalledTimes(1)
        expect(mockAppealEventLogRepositoryService.create).toHaveBeenCalledWith(
          {
            caseId,
            appealCaseId,
            eventType: AppealEventType.APPEAL_COMPLETED,
            appealOrigin: undefined,
            userRole: user.role,
            userId: user.id,
            nationalId: user.nationalId,
            userName: user.name,
            userTitle: user.title,
            institutionName: user.institution?.name,
          },
          { transaction },
        )
      })

      // The court's ruling document stays with the court, so nothing goes
      // out with the release.
      it('should queue nothing and deliver nothing', () => {
        expect(queueMessagesAfterCommit).not.toHaveBeenCalled()
      })

      it('should leave the police system registration alone when no one appealed', () => {
        expect(mockDefendantRepositoryService.update).not.toHaveBeenCalled()
      })

      // A verdict appeal is an áfrýjun, so its completion is not announced
      // as a completed kæra.
      it('should announce the completion of the verdict appeal once the transaction has committed', async () => {
        expect(transactionContext?.afterCommit).toHaveLength(1)

        await Promise.all(
          (transactionContext?.afterCommit ?? []).map((callback) => callback()),
        )

        expect(mockEventService.postEvent).toHaveBeenCalledTimes(1)
        expect(mockEventService.postEvent).toHaveBeenCalledWith(
          'COMPLETE_VERDICT_APPEAL',
          theCase,
        )
      })
    })

    // The public prosecutor's office registers the court of appeals' verdict
    // in LÖKE anew for each defendant whose appeal stood.
    describe('with appellants on record', () => {
      const bothSidesDefendantId = uuid()
      const defenceDefendantId = uuid()
      const withdrawnDefendantId = uuid()
      const appealEvent = (
        defendantId: string,
        userRole: UserRole,
        eventType: AppealEventType,
        created: string,
      ) =>
        ({
          id: uuid(),
          defendantId,
          userRole,
          eventType,
          created: new Date(created),
        } as AppealEventLog)
      const withAppellants = {
        ...confirmed,
        appealEventLogs: [
          appealEvent(
            bothSidesDefendantId,
            UserRole.PROSECUTOR,
            AppealEventType.APPEALED,
            '2024-01-01T10:00:00Z',
          ),
          appealEvent(
            bothSidesDefendantId,
            UserRole.DEFENDER,
            AppealEventType.APPEALED,
            '2024-01-02T10:00:00Z',
          ),
          appealEvent(
            defenceDefendantId,
            UserRole.DEFENDER,
            AppealEventType.APPEALED,
            '2024-01-02T11:00:00Z',
          ),
          appealEvent(
            withdrawnDefendantId,
            UserRole.DEFENDER,
            AppealEventType.APPEALED,
            '2024-01-02T12:00:00Z',
          ),
          appealEvent(
            withdrawnDefendantId,
            UserRole.DEFENDER,
            AppealEventType.APPEAL_WITHDRAWN,
            '2024-01-03T12:00:00Z',
          ),
        ],
      } as AppealCase

      it('should clear the registration of each standing appellant once, in the transaction', async () => {
        const then = await givenWhenThen(
          theCase,
          withAppellants,
          AppealCaseTransition.COMPLETE_APPEAL,
        )

        expect(then.error).toBeUndefined()
        expect(mockDefendantRepositoryService.update).toHaveBeenCalledTimes(2)
        expect(mockDefendantRepositoryService.update).toHaveBeenCalledWith(
          caseId,
          bothSidesDefendantId,
          { publicProsecutorIsRegisteredInPoliceSystem: null },
          { transaction },
        )
        expect(mockDefendantRepositoryService.update).toHaveBeenCalledWith(
          caseId,
          defenceDefendantId,
          { publicProsecutorIsRegisteredInPoliceSystem: null },
          { transaction },
        )
      })

      it('should keep the registration of a defendant whose appeal was withdrawn', async () => {
        await givenWhenThen(
          theCase,
          withAppellants,
          AppealCaseTransition.COMPLETE_APPEAL,
        )

        expect(mockDefendantRepositoryService.update).not.toHaveBeenCalledWith(
          caseId,
          withdrawnDefendantId,
          expect.anything(),
          expect.anything(),
        )
      })

      it('should fail the release when the registration cannot be cleared', async () => {
        const mockUpdate = mockDefendantRepositoryService.update as jest.Mock
        mockUpdate.mockRejectedValueOnce(new Error('Some error'))

        const then = await givenWhenThen(
          theCase,
          withAppellants,
          AppealCaseTransition.COMPLETE_APPEAL,
        )

        expect(then.error).toBeInstanceOf(Error)
        expect(then.error.message).toBe('Some error')
        expect(transactionContext?.afterCommit).toHaveLength(0)
      })
    })

    // The court can still edit the record after confirming, so the release
    // checks it again rather than publish an incomplete outcome.
    it.each([
      ['an outcome', { appealRulingDecision: undefined }, theCase],
      ['a ruling type', { appealRulingType: undefined }, theCase],
      ['a conclusion', { appealConclusion: '  ' }, theCase],
      ['a date of conclusion', { appealRulingDate: undefined }, theCase],
      ['a ruling document', {}, { ...theCase, caseFiles: [] } as Case],
      [
        'a ruling document that is a PDF',
        {},
        {
          ...theCase,
          caseFiles: (theCase.caseFiles ?? []).map((file) => ({
            ...file,
            type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          })),
        } as unknown as Case,
      ],
      [
        'a status of completed',
        { verdictAppealStatus: VerdictAppealStatus.POSTPONED },
        theCase,
      ],
      ['a status', { verdictAppealStatus: undefined }, theCase],
    ])('should refuse without %s', async (_, missing, c) => {
      const then = await givenWhenThen(
        c as Case,
        { ...confirmed, ...missing } as AppealCase,
        AppealCaseTransition.COMPLETE_APPEAL,
      )

      expect(then.error).toBeInstanceOf(BadRequestException)
      expect(mockAppealCaseRepositoryService.update).not.toHaveBeenCalled()
      expect(mockAppealEventLogRepositoryService.create).not.toHaveBeenCalled()
      expect(queueMessagesAfterCommit).not.toHaveBeenCalled()
      expect(transactionContext?.afterCommit).toHaveLength(0)
    })

    it.each([
      ['no summons', undefined],
      ['an empty list of summonses', []],
    ])(
      'should refuse an appeal that has not been sent to the court, with %s',
      async (_, sentAppealSummonses) => {
        const then = await givenWhenThen(
          theCase,
          { ...confirmed, sentAppealSummonses } as AppealCase,
          AppealCaseTransition.COMPLETE_APPEAL,
        )

        expect(then.error).toBeInstanceOf(ForbiddenException)
        expect(mockAppealCaseRepositoryService.update).not.toHaveBeenCalled()
        expect(queueMessagesAfterCommit).not.toHaveBeenCalled()
        expect(transactionContext?.afterCommit).toHaveLength(0)
      },
    )

    it.each([
      AppealCaseState.APPEALED,
      AppealCaseState.RECEIVED,
      AppealCaseState.COMPLETED,
      AppealCaseState.WITHDRAWN,
    ])('should refuse an appeal that is %s', async (appealState) => {
      const then = await givenWhenThen(
        theCase,
        { ...confirmed, appealState } as AppealCase,
        AppealCaseTransition.COMPLETE_APPEAL,
      )

      expect(then.error).toBeInstanceOf(ForbiddenException)
      expect(mockAppealCaseRepositoryService.update).not.toHaveBeenCalled()
      expect(mockAppealEventLogRepositoryService.create).not.toHaveBeenCalled()
      expect(queueMessagesAfterCommit).not.toHaveBeenCalled()
      expect(transactionContext?.afterCommit).toHaveLength(0)
    })
  })

  describe('receive appeal', () => {
    const theCase = { id: caseId, type: CaseType.CUSTODY } as Case
    const appealCase = {
      id: appealCaseId,
      appealState: AppealCaseState.APPEALED,
    } as AppealCase

    beforeEach(async () => {
      await givenWhenThen(
        theCase,
        appealCase,
        AppealCaseTransition.RECEIVE_APPEAL,
      )
    })

    it('should move the appeal case to received in the transaction the guard opened, without opening another', () => {
      // Once, by the stand-in for CaseExistsForUpdateGuard above. A second
      // call would be the handler opening a transaction of its own, which
      // would block on the guard's row lock and deadlock the request.
      expect(mockSequelize.transaction).toHaveBeenCalledTimes(1)
      expect(mockAppealCaseRepositoryService.update).toHaveBeenCalledWith(
        appealCaseId,
        expect.objectContaining({ appealState: AppealCaseState.RECEIVED }),
        { transaction },
      )
    })

    it('should queue the appeal received notification', () => {
      expect(queueMessagesAfterCommit).toHaveBeenCalledWith(
        expect.objectContaining({
          type: MessageType.APPEAL_CASE_NOTIFICATION,
          caseId,
          body: { type: AppealCaseNotificationType.APPEAL_RECEIVED_BY_COURT },
        }),
      )
    })

    it('should register the transition event rather than posting it inline', () => {
      expect(mockEventService.postEvent).not.toHaveBeenCalled()
      expect(transactionContext?.afterCommit).toHaveLength(1)
    })

    it('should post the transition event once the transaction has committed', async () => {
      await Promise.all(
        (transactionContext?.afterCommit ?? []).map((callback) => callback()),
      )

      expect(mockEventService.postEvent).toHaveBeenCalledWith(
        AppealCaseTransition.RECEIVE_APPEAL,
        theCase,
      )
    })
  })

  describe('complete appeal', () => {
    const appealRulingFileId = uuid()
    const theCase = {
      id: caseId,
      type: CaseType.CUSTODY,
      origin: CaseOrigin.LOKE,
      caseFiles: [
        {
          id: appealRulingFileId,
          state: CaseFileState.STORED_IN_RVG,
          isKeyAccessible: true,
          category: CaseFileCategory.APPEAL_RULING,
        },
        {
          id: uuid(),
          state: CaseFileState.STORED_IN_RVG,
          isKeyAccessible: true,
          category: CaseFileCategory.PROSECUTOR_APPEAL_BRIEF,
        },
      ],
    } as unknown as Case
    const appealCase = {
      id: appealCaseId,
      appealType: AppealCaseType.RULING,
      appealState: AppealCaseState.RECEIVED,
    } as AppealCase

    beforeEach(async () => {
      await givenWhenThen(
        theCase,
        appealCase,
        AppealCaseTransition.COMPLETE_APPEAL,
      )
    })

    it('should announce the completed appeal once the transaction has committed', async () => {
      expect(mockEventService.postEvent).not.toHaveBeenCalled()
      expect(transactionContext?.afterCommit).toHaveLength(1)

      await Promise.all(
        (transactionContext?.afterCommit ?? []).map((callback) => callback()),
      )

      expect(mockEventService.postEvent).toHaveBeenCalledTimes(1)
      expect(mockEventService.postEvent).toHaveBeenCalledWith(
        AppealCaseTransition.COMPLETE_APPEAL,
        theCase,
      )
    })

    it('should move the appeal case to completed, dated now', () => {
      expect(mockAppealCaseRepositoryService.update).toHaveBeenCalledWith(
        appealCaseId,
        { appealState: AppealCaseState.COMPLETED, appealRulingDate: now },
        { transaction },
      )
    })

    it('should record no appeal event', () => {
      expect(mockAppealEventLogRepositoryService.create).not.toHaveBeenCalled()
    })

    it('should queue delivery of the appeal ruling file', () => {
      expect(queueMessagesAfterCommit).toHaveBeenCalledWith(
        expect.objectContaining({
          type: MessageType.DELIVERY_TO_COURT_CASE_FILE,
          caseId,
          elementId: appealRulingFileId,
        }),
      )
    })

    it('should queue the appeal completed notification and conclusion delivery', () => {
      expect(queueMessagesAfterCommit).toHaveBeenCalledWith(
        expect.objectContaining({
          type: MessageType.APPEAL_CASE_NOTIFICATION,
          caseId,
          body: { type: AppealCaseNotificationType.APPEAL_COMPLETED },
        }),
        expect.objectContaining({
          type: MessageType.DELIVERY_TO_COURT_OF_APPEALS_CONCLUSION,
          caseId,
        }),
      )
    })

    it('should queue delivery of the appeal to the police for a police case', () => {
      expect(queueMessagesAfterCommit).toHaveBeenCalledWith(
        expect.objectContaining({
          type: MessageType.DELIVERY_TO_POLICE_APPEAL,
          caseId,
          elementId: appealCaseId,
        }),
      )
    })

    it('should queue nothing else', () => {
      expect(queueMessagesAfterCommit).toHaveBeenCalledTimes(3)
    })
  })

  describe('withdraw appeal', () => {
    const theCase = { id: caseId, type: CaseType.CUSTODY } as Case
    const appealCase = {
      id: appealCaseId,
      appealState: AppealCaseState.APPEALED,
    } as AppealCase

    beforeEach(async () => {
      await givenWhenThen(
        theCase,
        appealCase,
        AppealCaseTransition.WITHDRAW_APPEAL,
      )
    })

    it('should move the appeal case to withdrawn', () => {
      expect(mockAppealCaseRepositoryService.update).toHaveBeenCalledWith(
        appealCaseId,
        expect.objectContaining({ appealState: AppealCaseState.WITHDRAWN }),
        { transaction },
      )
    })

    it('should queue the appeal withdrawn notification', () => {
      expect(queueMessagesAfterCommit).toHaveBeenCalledWith(
        expect.objectContaining({
          type: MessageType.APPEAL_CASE_NOTIFICATION,
          caseId,
          body: { type: AppealCaseNotificationType.APPEAL_WITHDRAWN },
        }),
      )
    })
  })

  describe('ruling-order appeals queue case notifications', () => {
    const theCase = { id: caseId, type: CaseType.INDICTMENT } as Case
    const appealCase = {
      id: appealCaseId,
      appealState: AppealCaseState.APPEALED,
      rulingFileId: uuid(),
    } as AppealCase

    beforeEach(async () => {
      await givenWhenThen(
        theCase,
        appealCase,
        AppealCaseTransition.RECEIVE_APPEAL,
      )
    })

    it('should still transition the appeal case', () => {
      expect(mockAppealCaseRepositoryService.update).toHaveBeenCalledWith(
        appealCaseId,
        expect.objectContaining({ appealState: AppealCaseState.RECEIVED }),
        { transaction },
      )
    })

    it('should queue the received notification for the ruling-order appeal', () => {
      expect(queueMessagesAfterCommit).toHaveBeenCalledWith(
        expect.objectContaining({
          type: MessageType.APPEAL_CASE_NOTIFICATION,
          caseId,
          elementId: appealCaseId,
          body: { type: AppealCaseNotificationType.APPEAL_RECEIVED_BY_COURT },
        }),
      )
    })
  })

  describe('withdraw an in-court ruling-order appeal', () => {
    const rulingFileId = uuid()
    const defendantId = uuid()
    const prosecutorDecisionId = uuid()
    const defendantDecisionId = uuid()

    const prosecutor = {
      id: uuid(),
      role: UserRole.PROSECUTOR,
      nationalId: '0000000000',
      institution: { type: InstitutionType.POLICE_PROSECUTORS_OFFICE },
    } as User

    const appealCase = {
      id: appealCaseId,
      rulingFileId,
      appealState: AppealCaseState.APPEALED,
    } as AppealCase

    // Both the prosecution and a defendant appealed this ruling in court.
    const caseWithDecisions = (decisions: Partial<AppealDecision>[]): Case =>
      ({
        id: caseId,
        type: CaseType.INDICTMENT,
        defendants: [{ id: defendantId }],
        appealDecisions: decisions,
      } as unknown as Case)

    const bothAppealed: Partial<AppealDecision>[] = [
      {
        id: prosecutorDecisionId,
        rulingFileId,
        partyRole: AppealDecisionPartyRole.PROSECUTOR,
        decision: CaseAppealDecision.APPEAL,
      },
      {
        id: defendantDecisionId,
        rulingFileId,
        partyRole: AppealDecisionPartyRole.DEFENDANT,
        defendantId,
        decision: CaseAppealDecision.APPEAL,
      },
    ]

    describe('one of two appealing parties withdraws', () => {
      let then: Then

      beforeEach(async () => {
        // After the prosecution withdraws, the defendant's appeal still stands.
        ;(
          mockAppealDecisionRepositoryService.findAllForRuling as jest.Mock
        ).mockResolvedValue([
          { ...bothAppealed[0], withdrawnDate: now },
          bothAppealed[1],
        ])

        then = await givenWhenThen(
          caseWithDecisions(bothAppealed),
          appealCase,
          AppealCaseTransition.WITHDRAW_APPEAL,
          prosecutor,
        )
      })

      it('should stamp the withdrawing party with the server time', () => {
        expect(mockAppealDecisionRepositoryService.update).toHaveBeenCalledWith(
          prosecutorDecisionId,
          { withdrawnDate: now },
          { transaction },
        )
      })

      it('should lock every party of the ruling before stamping its own', () => {
        const lock =
          mockAppealDecisionRepositoryService.lockAllForRuling as jest.Mock
        const update = mockAppealDecisionRepositoryService.update as jest.Mock

        expect(lock).toHaveBeenCalledWith(caseId, rulingFileId, { transaction })
        expect(lock.mock.invocationCallOrder[0]).toBeLessThan(
          update.mock.invocationCallOrder[0],
        )
      })

      it('should record an APPEAL_WITHDRAWN event', () => {
        expect(mockAppealEventLogRepositoryService.create).toHaveBeenCalledWith(
          expect.objectContaining({
            appealCaseId,
            eventType: AppealEventType.APPEAL_WITHDRAWN,
            userRole: UserRole.PROSECUTOR,
          }),
          { transaction },
        )
      })

      it('should leave the appeal standing - no transition, no notification', () => {
        expect(then.error).toBeUndefined()
        expect(mockAppealCaseRepositoryService.update).not.toHaveBeenCalled()
        expect(queueMessagesAfterCommit).not.toHaveBeenCalledWith(
          expect.objectContaining({
            body: { type: AppealCaseNotificationType.APPEAL_WITHDRAWN },
          }),
        )
      })
    })

    describe('the last appealing party withdraws', () => {
      beforeEach(async () => {
        ;(
          mockAppealDecisionRepositoryService.findAllForRuling as jest.Mock
        ).mockResolvedValue([{ ...bothAppealed[0], withdrawnDate: now }])

        await givenWhenThen(
          caseWithDecisions([bothAppealed[0]]),
          appealCase,
          AppealCaseTransition.WITHDRAW_APPEAL,
          prosecutor,
        )
      })

      it('should withdraw the appeal case and queue the withdrawn notification', () => {
        expect(mockAppealCaseRepositoryService.update).toHaveBeenCalledWith(
          appealCaseId,
          expect.objectContaining({
            appealState: AppealCaseState.WITHDRAWN,
          }),
          { transaction },
        )
        expect(queueMessagesAfterCommit).toHaveBeenCalledWith(
          expect.objectContaining({
            body: { type: AppealCaseNotificationType.APPEAL_WITHDRAWN },
          }),
        )
      })
    })

    describe('a party that did not appeal in court tries to withdraw', () => {
      let then: Then

      beforeEach(async () => {
        then = await givenWhenThen(
          caseWithDecisions([
            {
              id: prosecutorDecisionId,
              rulingFileId,
              partyRole: AppealDecisionPartyRole.PROSECUTOR,
              decision: CaseAppealDecision.ACCEPT,
            },
            bothAppealed[1],
          ]),
          appealCase,
          AppealCaseTransition.WITHDRAW_APPEAL,
          prosecutor,
        )
      })

      it('should reject and stamp nothing', () => {
        expect(then.error).toBeInstanceOf(ForbiddenException)
        expect(
          mockAppealDecisionRepositoryService.update,
        ).not.toHaveBeenCalled()
      })
    })

    describe('a defender representing several clients withdraws', () => {
      const defendantId2 = uuid()
      const defendantDecisionId2 = uuid()

      const defender = {
        id: uuid(),
        role: UserRole.DEFENDER,
        nationalId: '1111111111',
      } as User

      // The defender is the confirmed representative of two defendants that both
      // appealed this ruling in court.
      const caseWithTwoDefendants = {
        id: caseId,
        type: CaseType.INDICTMENT,
        defendants: [
          {
            id: defendantId,
            isDefenderChoiceConfirmed: true,
            defenderNationalId: defender.nationalId,
          },
          {
            id: defendantId2,
            isDefenderChoiceConfirmed: true,
            defenderNationalId: defender.nationalId,
          },
        ],
        appealDecisions: [
          {
            id: defendantDecisionId,
            rulingFileId,
            partyRole: AppealDecisionPartyRole.DEFENDANT,
            defendantId,
            decision: CaseAppealDecision.APPEAL,
          },
          {
            id: defendantDecisionId2,
            rulingFileId,
            partyRole: AppealDecisionPartyRole.DEFENDANT,
            defendantId: defendantId2,
            decision: CaseAppealDecision.APPEAL,
          },
        ],
      } as unknown as Case

      beforeEach(async () => {
        // No party is left appealing once the defender withdraws for both.
        ;(
          mockAppealDecisionRepositoryService.findAllForRuling as jest.Mock
        ).mockResolvedValue([
          { id: defendantDecisionId, withdrawnDate: now },
          { id: defendantDecisionId2, withdrawnDate: now },
        ])

        await givenWhenThen(
          caseWithTwoDefendants,
          appealCase,
          AppealCaseTransition.WITHDRAW_APPEAL,
          defender,
        )
      })

      it('should withdraw the appeal for every represented client', () => {
        expect(mockAppealDecisionRepositoryService.update).toHaveBeenCalledWith(
          defendantDecisionId,
          { withdrawnDate: now },
          { transaction },
        )
        expect(mockAppealDecisionRepositoryService.update).toHaveBeenCalledWith(
          defendantDecisionId2,
          { withdrawnDate: now },
          { transaction },
        )
      })

      it('should record an APPEAL_WITHDRAWN event per withdrawn client', () => {
        expect(mockAppealEventLogRepositoryService.create).toHaveBeenCalledWith(
          expect.objectContaining({
            eventType: AppealEventType.APPEAL_WITHDRAWN,
            userRole: UserRole.DEFENDER,
            defendantId,
          }),
          { transaction },
        )
        expect(mockAppealEventLogRepositoryService.create).toHaveBeenCalledWith(
          expect.objectContaining({
            eventType: AppealEventType.APPEAL_WITHDRAWN,
            userRole: UserRole.DEFENDER,
            defendantId: defendantId2,
          }),
          { transaction },
        )
      })

      it('should withdraw the appeal case once no party is left appealing', () => {
        expect(mockAppealCaseRepositoryService.update).toHaveBeenCalledWith(
          appealCaseId,
          expect.objectContaining({
            appealState: AppealCaseState.WITHDRAWN,
          }),
          { transaction },
        )
      })
    })
  })
})
