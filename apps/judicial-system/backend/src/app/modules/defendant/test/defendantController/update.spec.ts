import { Transaction } from 'sequelize'
import { v4 as uuid } from 'uuid'

import { BadRequestException } from '@nestjs/common'

import { Message, MessageType } from '@island.is/judicial-system/message'
import {
  AppealCaseState,
  AppealCaseTransition,
  AppealEventType,
  CaseIndictmentRulingDecision,
  CaseType,
  DefendantEventType,
  DefendantNotificationType,
  DefenderChoice,
  IndictmentCaseReviewDecision,
  RequestCaseNotificationType,
  User,
  UserRole,
} from '@island.is/judicial-system/types'

import { createTestingDefendantModule } from '../createTestingDefendantModule'

import { runInRequestContext } from '../../../../test'
import { AppealCaseService } from '../../../appeal-case/appealCase.service'
import {
  AppealCase,
  Case,
  Defendant,
  DefendantEventLogRepositoryService,
  DefendantRepositoryService,
} from '../../../repository'
import { UpdateDefendantDto } from '../../dto/updateDefendant.dto'

interface Then {
  result: Defendant
  error: Error
}

type GivenWhenThen = (
  defendantUpdate: UpdateDefendantDto,
  type: CaseType,
  courtCaseNumber?: string,
  existingDefendant?: Defendant,
  caseOverrides?: Partial<Case>,
) => Promise<Then>

describe('DefendantController - Update', () => {
  const user = { id: uuid() } as User
  const caseId = uuid()
  const defendantId = uuid()
  const defendant = {
    id: defendantId,
    caseId,
    nationalId: uuid(),
    defenderEmail: uuid(),
  } as Defendant

  let mockQueuedMessages: Message[]
  let mockDefendantRepositoryService: DefendantRepositoryService
  let mockDefendantEventLogRepositoryService: DefendantEventLogRepositoryService
  let mockAppealCaseService: AppealCaseService
  let transaction: Transaction
  let givenWhenThen: GivenWhenThen

  beforeEach(async () => {
    const {
      queuedMessagesAfterCommit,
      sequelize,
      defendantRepositoryService,
      defendantEventLogRepositoryService,
      appealCaseService,
      defendantController,
    } = await createTestingDefendantModule()

    mockQueuedMessages = queuedMessagesAfterCommit
    mockDefendantRepositoryService = defendantRepositoryService
    mockDefendantEventLogRepositoryService = defendantEventLogRepositoryService
    mockAppealCaseService = appealCaseService

    const mockTransaction = sequelize.transaction as jest.Mock
    transaction = {} as Transaction
    mockTransaction.mockResolvedValue(transaction)

    const mockUpdate = mockDefendantRepositoryService.update as jest.Mock
    mockUpdate.mockRejectedValue(new Error('Some error'))

    givenWhenThen = async (
      defendantUpdate: UpdateDefendantDto,
      type: CaseType,
      courtCaseNumber?: string,
      existingDefendant?: Defendant,
      caseOverrides: Partial<Case> = {},
    ) => {
      const then = {} as Then

      // Guards do not execute in controller unit tests, so the request
      // context the handler takes its transaction from is set up here.
      try {
        await runInRequestContext(async () => {
          then.result = await defendantController.update(
            caseId,
            defendantId,
            user,
            { id: caseId, courtCaseNumber, type, ...caseOverrides } as Case,
            existingDefendant ?? defendant,
            defendantUpdate,
          )
        })
      } catch (error) {
        then.error = error as Error
      }

      return then
    }
  })

  describe('defendant updated', () => {
    const defendantUpdate = { noNationalId: true }
    const updatedDefendant = { ...defendant, ...defendantUpdate }
    let then: Then

    beforeEach(async () => {
      const mockUpdate = mockDefendantRepositoryService.update as jest.Mock
      mockUpdate.mockResolvedValueOnce(updatedDefendant)

      then = await givenWhenThen(defendantUpdate, CaseType.CUSTODY)
    })

    it('should update the defendant without queuing', () => {
      expect(mockDefendantRepositoryService.update).toHaveBeenCalledWith(
        caseId,
        defendantId,
        defendantUpdate,
        { transaction },
      )
      expect(then.result).toBe(updatedDefendant)
      expect(mockQueuedMessages).toEqual([])
    })
  })

  describe('public prosecution office acquittal registered', () => {
    const defendantUpdate = { isAcquittedByPublicProsecutionOffice: true }
    const updatedDefendant = { ...defendant, ...defendantUpdate }
    let then: Then

    beforeEach(async () => {
      const mockUpdate = mockDefendantRepositoryService.update as jest.Mock
      mockUpdate.mockResolvedValueOnce(updatedDefendant)

      then = await givenWhenThen(defendantUpdate, CaseType.INDICTMENT, uuid())
    })

    it('should store the acquittal on the defendant', () => {
      expect(mockDefendantRepositoryService.update).toHaveBeenCalledWith(
        caseId,
        defendantId,
        defendantUpdate,
        { transaction },
      )
      expect(then.result).toBe(updatedDefendant)
    })
  })

  describe('defendant updated after case is delivered to court', () => {
    const defendantUpdate = { name: 'John Doe' }
    const updatedDefendant = { ...defendant, ...defendantUpdate }

    beforeEach(async () => {
      const mockUpdate = mockDefendantRepositoryService.update as jest.Mock
      mockUpdate.mockResolvedValueOnce(updatedDefendant)

      await givenWhenThen(defendantUpdate, CaseType.INDICTMENT, uuid())
    })

    it('should not queue', () => {
      expect(mockQueuedMessages).toEqual([])
    })
  })

  describe('defendant nationalId removed after case is delivered to court', () => {
    const defendantUpdate = { noNationalId: true }
    const updatedDefendant = { ...defendant, ...defendantUpdate }

    beforeEach(async () => {
      const mockUpdate = mockDefendantRepositoryService.update as jest.Mock
      mockUpdate.mockResolvedValueOnce(updatedDefendant)

      await givenWhenThen(defendantUpdate, CaseType.CUSTODY, uuid())
    })

    it('should queue messages', () => {
      expect(mockQueuedMessages).toEqual([
        {
          type: MessageType.DELIVERY_TO_COURT_REQUEST_DEFENDANT,
          user,
          caseId,
          elementId: defendantId,
        },
      ])
    })
  })

  describe('defendant nationalId changed after case is delivered to court', () => {
    const defendantUpdate = { nationalId: uuid() }
    const updatedDefendant = { ...defendant, ...defendantUpdate }

    beforeEach(async () => {
      const mockUpdate = mockDefendantRepositoryService.update as jest.Mock
      mockUpdate.mockResolvedValueOnce(updatedDefendant)

      await givenWhenThen(defendantUpdate, CaseType.TELECOMMUNICATIONS, uuid())
    })

    it('should queue messages', () => {
      expect(mockQueuedMessages).toEqual([
        {
          type: MessageType.NOTIFICATION,
          user,
          caseId,
          body: {
            type: RequestCaseNotificationType.DEFENDANTS_NOT_UPDATED_AT_COURT,
          },
        },
        {
          type: MessageType.DELIVERY_TO_COURT_REQUEST_DEFENDANT,
          user,
          caseId,
          elementId: defendantId,
        },
      ])
    })
  })

  describe('defendant defenderEmail changed after case is delivered to court', () => {
    const defendantUpdate = { defenderEmail: 'new-defender@example.is' }
    const updatedDefendant = { ...defendant, ...defendantUpdate }

    beforeEach(async () => {
      const mockUpdate = mockDefendantRepositoryService.update as jest.Mock
      mockUpdate.mockResolvedValueOnce(updatedDefendant)

      await givenWhenThen(defendantUpdate, CaseType.CUSTODY, uuid())
    })

    it('should queue court delivery messages for the defendant', () => {
      expect(mockQueuedMessages).toEqual([
        {
          type: MessageType.DELIVERY_TO_COURT_REQUEST_DEFENDANT,
          user,
          caseId,
          elementId: defendantId,
        },
      ])
    })
  })

  describe('defendant defenderName changed after case is delivered to court', () => {
    const defendantUpdate = { defenderName: 'New Defender Name' }
    const updatedDefendant = { ...defendant, ...defendantUpdate }

    beforeEach(async () => {
      const mockUpdate = mockDefendantRepositoryService.update as jest.Mock
      mockUpdate.mockResolvedValueOnce(updatedDefendant)

      await givenWhenThen(defendantUpdate, CaseType.CUSTODY, uuid())
    })

    it('should queue court delivery messages for the defendant', () => {
      expect(mockQueuedMessages).toEqual([
        {
          type: MessageType.DELIVERY_TO_COURT_REQUEST_DEFENDANT,
          user,
          caseId,
          elementId: defendantId,
        },
      ])
    })
  })

  describe.each([
    { isDefenderChoiceConfirmed: true, shouldSendEmail: true },
    { isDefenderChoiceConfirmed: false, shouldSendEmail: false },
  ])(
    "defendant's defender choice is changed",
    ({ isDefenderChoiceConfirmed, shouldSendEmail }) => {
      const defendantUpdate = { isDefenderChoiceConfirmed }
      const updatedDefendant = {
        defenderChoice: DefenderChoice.CHOOSE,
        ...defendant,
        ...defendantUpdate,
      }

      beforeEach(async () => {
        const mockUpdate = mockDefendantRepositoryService.update as jest.Mock
        mockUpdate.mockResolvedValueOnce(updatedDefendant)

        await givenWhenThen(defendantUpdate, CaseType.INDICTMENT, uuid())
      })

      if (shouldSendEmail) {
        it('should queue messages if defender has been confirmed', () => {
          expect(mockQueuedMessages).toEqual([
            {
              type: MessageType.DELIVERY_TO_COURT_INDICTMENT_DEFENDANT,
              user,
              caseId,
              elementId: defendantId,
            },
            {
              type: MessageType.DEFENDANT_NOTIFICATION,
              caseId,
              body: { type: DefendantNotificationType.DEFENDER_ASSIGNED },
              elementId: defendantId,
            },
            {
              type: MessageType.DEFENDANT_NOTIFICATION,
              caseId,
              user,
              body: {
                type: DefendantNotificationType.DEFENDER_COURT_DATE_FOLLOW_UP,
              },
              elementId: defendantId,
            },
          ])
        })
      } else {
        it('should not queue message if defender has not been confirmed', () => {
          expect(mockQueuedMessages).toEqual([])
        })
      }
    },
  )

  describe('defendant in indictment is sent to prison admin', () => {
    const defendantUpdate = { isSentToPrisonAdmin: true }
    const updatedDefendant = { ...defendant, ...defendantUpdate }

    beforeEach(async () => {
      const mockUpdate = mockDefendantRepositoryService.update as jest.Mock
      mockUpdate.mockResolvedValueOnce(updatedDefendant)

      await givenWhenThen(defendantUpdate, CaseType.INDICTMENT, caseId)
    })

    it('should queue messages', () => {
      expect(mockQueuedMessages).toEqual([
        {
          type: MessageType.DEFENDANT_NOTIFICATION,
          caseId,
          elementId: defendantId,
          body: {
            type: DefendantNotificationType.INDICTMENT_SENT_TO_PRISON_ADMIN,
          },
        },
      ])
    })
  })

  describe('defendant in indictment is withdrawn from prison admin', () => {
    const defendantUpdate = { isSentToPrisonAdmin: false }
    const updatedDefendant = { ...defendant, ...defendantUpdate }

    beforeEach(async () => {
      const mockUpdate = mockDefendantRepositoryService.update as jest.Mock
      mockUpdate.mockResolvedValueOnce(updatedDefendant)

      await givenWhenThen(defendantUpdate, CaseType.INDICTMENT, caseId)
    })

    it('should queue messages for indictment withdrawn from prison admin', () => {
      expect(mockQueuedMessages).toEqual([
        {
          type: MessageType.DEFENDANT_NOTIFICATION,
          caseId,
          elementId: defendantId,
          body: {
            type: DefendantNotificationType.INDICTMENT_WITHDRAWN_FROM_PRISON_ADMIN,
          },
        },
      ])
    })
  })

  describe('defendant in indictment is closed without enforcement', () => {
    const defendantUpdate = { isClosedWithoutEnforcement: true }
    const updatedDefendant = { ...defendant, ...defendantUpdate }

    beforeEach(async () => {
      const mockUpdate = mockDefendantRepositoryService.update as jest.Mock
      mockUpdate.mockResolvedValueOnce(updatedDefendant)

      await givenWhenThen(defendantUpdate, CaseType.INDICTMENT, caseId)
    })

    it('should create a defendant event with the user', () => {
      expect(
        mockDefendantEventLogRepositoryService.createWithUser,
      ).toHaveBeenCalledWith(
        DefendantEventType.CLOSED_WITHOUT_ENFORCEMENT,
        caseId,
        defendantId,
        user,
        transaction,
      )
    })

    it('should not queue messages', () => {
      expect(mockQueuedMessages).toEqual([])
    })
  })

  describe('defendant in indictment is already closed without enforcement', () => {
    const defendantUpdate = { isClosedWithoutEnforcement: true }
    const existingDefendant = {
      ...defendant,
      isClosedWithoutEnforcement: true,
    } as Defendant

    beforeEach(async () => {
      const mockUpdate = mockDefendantRepositoryService.update as jest.Mock
      mockUpdate.mockResolvedValueOnce(existingDefendant)

      await givenWhenThen(
        defendantUpdate,
        CaseType.INDICTMENT,
        caseId,
        existingDefendant,
      )
    })

    it('should not create a defendant event', () => {
      expect(
        mockDefendantEventLogRepositoryService.createWithUser,
      ).not.toHaveBeenCalled()
      expect(
        mockDefendantEventLogRepositoryService.create,
      ).not.toHaveBeenCalled()
    })
  })

  describe('defendant in request case is closed without enforcement', () => {
    const defendantUpdate = { isClosedWithoutEnforcement: true }
    let then: Then

    beforeEach(async () => {
      then = await givenWhenThen(defendantUpdate, CaseType.CUSTODY, caseId)
    })

    it('should reject the update', () => {
      expect(then.error).toBeInstanceOf(BadRequestException)
      expect(mockDefendantRepositoryService.update).not.toHaveBeenCalled()
    })
  })

  describe('defendant in indictment is reopened through a defendant update', () => {
    const defendantUpdate = { isClosedWithoutEnforcement: false }
    let then: Then

    beforeEach(async () => {
      then = await givenWhenThen(defendantUpdate, CaseType.INDICTMENT, caseId)
    })

    it('should reject the update', () => {
      expect(then.error).toBeInstanceOf(BadRequestException)
      expect(mockDefendantRepositoryService.update).not.toHaveBeenCalled()
    })
  })

  describe('defendant sent to prison admin is closed without enforcement', () => {
    const defendantUpdate = { isClosedWithoutEnforcement: true }
    const existingDefendant = {
      ...defendant,
      isSentToPrisonAdmin: true,
    } as Defendant
    let then: Then

    beforeEach(async () => {
      then = await givenWhenThen(
        defendantUpdate,
        CaseType.INDICTMENT,
        caseId,
        existingDefendant,
      )
    })

    it('should reject the update', () => {
      expect(then.error).toBeInstanceOf(BadRequestException)
      expect(mockDefendantRepositoryService.update).not.toHaveBeenCalled()
    })
  })

  describe('defendant is sent to prison admin and closed without enforcement in the same update', () => {
    const defendantUpdate = {
      isClosedWithoutEnforcement: true,
      isSentToPrisonAdmin: true,
    }
    let then: Then

    beforeEach(async () => {
      then = await givenWhenThen(defendantUpdate, CaseType.INDICTMENT, caseId)
    })

    it('should reject the update', () => {
      expect(then.error).toBeInstanceOf(BadRequestException)
      expect(mockDefendantRepositoryService.update).not.toHaveBeenCalled()
    })
  })

  // The reviewer's decision is the prosecution's verdict appeal or its absence;
  // once the court of appeals has received the appeal it is made.
  describe('review decision changed after the court of appeals received the verdict appeal', () => {
    let then: Then

    beforeEach(async () => {
      then = await givenWhenThen(
        { indictmentReviewDecision: IndictmentCaseReviewDecision.ACCEPT },
        CaseType.INDICTMENT,
        caseId,
        {
          ...defendant,
          indictmentReviewDecision: IndictmentCaseReviewDecision.APPEAL,
        } as Defendant,
        {
          verdictAppealCase: {
            appealState: AppealCaseState.RECEIVED,
          } as AppealCase,
        },
      )
    })

    it('should reject the update', () => {
      expect(then.error).toBeInstanceOf(BadRequestException)
      expect(mockDefendantRepositoryService.update).not.toHaveBeenCalled()
    })
  })

  describe('review decision changed while the verdict appeal is still with the district court', () => {
    const updatedDefendant = {
      ...defendant,
      indictmentReviewDecision: IndictmentCaseReviewDecision.ACCEPT,
    }
    let then: Then

    beforeEach(async () => {
      const mockUpdate = mockDefendantRepositoryService.update as jest.Mock
      mockUpdate.mockResolvedValueOnce(updatedDefendant)

      then = await givenWhenThen(
        { indictmentReviewDecision: IndictmentCaseReviewDecision.ACCEPT },
        CaseType.INDICTMENT,
        caseId,
        {
          ...defendant,
          indictmentReviewDecision: IndictmentCaseReviewDecision.APPEAL,
        } as Defendant,
        {
          verdictAppealCase: {
            appealState: AppealCaseState.APPEALED,
          } as AppealCase,
        },
      )
    })

    it('should update the defendant', () => {
      expect(then.error).toBeUndefined()
      expect(then.result).toBe(updatedDefendant)
    })
  })

  // For the public prosecution the reviewer's decision is the appeal, so the
  // appeal is filed and withdrawn here, in the same transaction as the
  // decision. The API asks for it by setting registerVerdictAppeal; the backend
  // never reads the INDICTMENT_APPEAL feature itself.
  describe('the verdict appeal a review decision comes to', () => {
    const rulingCase = (overrides: Partial<Case> = {}): Partial<Case> => ({
      indictmentRulingDecision: CaseIndictmentRulingDecision.RULING,
      ...overrides,
    })

    const appealedVerdictAppealCase = {
      id: uuid(),
      appealState: AppealCaseState.APPEALED,
      appealEventLogs: [
        {
          eventType: AppealEventType.APPEALED,
          defendantId,
          userRole: UserRole.PROSECUTOR,
          created: new Date(),
        },
      ],
    } as AppealCase

    beforeEach(() => {
      const mockUpdate = mockDefendantRepositoryService.update as jest.Mock
      mockUpdate.mockResolvedValue({ ...defendant } as Defendant)
    })

    it('should file an appeal when the decision becomes APPEAL', async () => {
      const then = await givenWhenThen(
        {
          indictmentReviewDecision: IndictmentCaseReviewDecision.APPEAL,
          registerVerdictAppeal: true,
        },
        CaseType.INDICTMENT,
        caseId,
        defendant,
        rulingCase(),
      )

      expect(then.error).toBeUndefined()
      expect(mockAppealCaseService.create).toHaveBeenCalledWith(
        expect.objectContaining({ id: caseId }),
        user,
        undefined,
        transaction,
        { defendantId },
      )
    })

    // The intent is not a defendant field and must never reach the database.
    it('should not write the intent to the defendant', async () => {
      await givenWhenThen(
        {
          indictmentReviewDecision: IndictmentCaseReviewDecision.APPEAL,
          registerVerdictAppeal: true,
        },
        CaseType.INDICTMENT,
        caseId,
        defendant,
        rulingCase(),
      )

      expect(mockDefendantRepositoryService.update).toHaveBeenCalledWith(
        caseId,
        defendantId,
        { indictmentReviewDecision: IndictmentCaseReviewDecision.APPEAL },
        { transaction },
      )
    })

    // Without the intent the decision is saved and nothing else happens -
    // exactly as before verdict appeals, which is what an environment with the
    // feature hidden gets.
    it('should file nothing when the intent is absent', async () => {
      await givenWhenThen(
        { indictmentReviewDecision: IndictmentCaseReviewDecision.APPEAL },
        CaseType.INDICTMENT,
        caseId,
        defendant,
        rulingCase(),
      )

      expect(mockAppealCaseService.create).not.toHaveBeenCalled()
    })

    // Reconfirming a decision is not an act of review and must not file a
    // second appeal.
    it('should file nothing when the decision did not change', async () => {
      await givenWhenThen(
        {
          indictmentReviewDecision: IndictmentCaseReviewDecision.APPEAL,
          registerVerdictAppeal: true,
        },
        CaseType.INDICTMENT,
        caseId,
        {
          ...defendant,
          indictmentReviewDecision: IndictmentCaseReviewDecision.APPEAL,
        } as Defendant,
        rulingCase(),
      )

      expect(mockAppealCaseService.create).not.toHaveBeenCalled()
    })

    // A fine is appealed as a ruling order, not as a verdict.
    it('should file nothing for a fine', async () => {
      await givenWhenThen(
        {
          indictmentReviewDecision: IndictmentCaseReviewDecision.APPEAL,
          registerVerdictAppeal: true,
        },
        CaseType.INDICTMENT,
        caseId,
        defendant,
        rulingCase({
          indictmentRulingDecision: CaseIndictmentRulingDecision.FINE,
        }),
      )

      expect(mockAppealCaseService.create).not.toHaveBeenCalled()
    })

    it('should withdraw the appeal when the decision is taken back', async () => {
      await givenWhenThen(
        {
          indictmentReviewDecision: IndictmentCaseReviewDecision.ACCEPT,
          registerVerdictAppeal: true,
        },
        CaseType.INDICTMENT,
        caseId,
        {
          ...defendant,
          indictmentReviewDecision: IndictmentCaseReviewDecision.APPEAL,
        } as Defendant,
        rulingCase({ verdictAppealCase: appealedVerdictAppealCase }),
      )

      expect(mockAppealCaseService.transition).toHaveBeenCalledWith(
        expect.objectContaining({ id: caseId }),
        appealedVerdictAppealCase,
        AppealCaseTransition.WITHDRAW_APPEAL,
        user,
        transaction,
        defendantId,
      )
    })

    // A decision recorded as APPEAL before verdict appeals were switched on has
    // no appeal case and no event behind it. Withdrawing one that was never
    // filed is refused, so it must not be attempted at all - otherwise every
    // already reviewed case would be stuck on its first change.
    it('should withdraw nothing when no appeal stands for the defendant', async () => {
      const then = await givenWhenThen(
        {
          indictmentReviewDecision: IndictmentCaseReviewDecision.ACCEPT,
          registerVerdictAppeal: true,
        },
        CaseType.INDICTMENT,
        caseId,
        {
          ...defendant,
          indictmentReviewDecision: IndictmentCaseReviewDecision.APPEAL,
        } as Defendant,
        rulingCase(),
      )

      expect(then.error).toBeUndefined()
      expect(mockAppealCaseService.transition).not.toHaveBeenCalled()
    })

    // An appeal case exists, but the standing appeal on it is the defendant's
    // own - the prosecution has none to withdraw. The defence side of the same
    // appeal case must never be withdrawn by the prosecution's decision.
    it('should withdraw nothing when only the defence side has appealed', async () => {
      const then = await givenWhenThen(
        {
          indictmentReviewDecision: IndictmentCaseReviewDecision.ACCEPT,
          registerVerdictAppeal: true,
        },
        CaseType.INDICTMENT,
        caseId,
        {
          ...defendant,
          indictmentReviewDecision: IndictmentCaseReviewDecision.APPEAL,
        } as Defendant,
        rulingCase({
          verdictAppealCase: {
            id: uuid(),
            appealState: AppealCaseState.APPEALED,
            appealEventLogs: [
              {
                eventType: AppealEventType.APPEALED,
                defendantId,
                userRole: UserRole.DEFENDER,
                created: new Date(),
              },
            ],
          } as AppealCase,
        }),
      )

      expect(then.error).toBeUndefined()
      expect(mockAppealCaseService.transition).not.toHaveBeenCalled()
    })

    // The appeal is the decision's, so a failure to file it must take the
    // decision down with it rather than leave the two disagreeing.
    it('should fail the whole update when filing the appeal fails', async () => {
      const mockCreate = mockAppealCaseService.create as jest.Mock
      mockCreate.mockRejectedValueOnce(new Error('Some error'))

      const then = await givenWhenThen(
        {
          indictmentReviewDecision: IndictmentCaseReviewDecision.APPEAL,
          registerVerdictAppeal: true,
        },
        CaseType.INDICTMENT,
        caseId,
        defendant,
        rulingCase(),
      )

      expect(then.error).toBeInstanceOf(Error)
    })
  })

  describe('defendant update fails', () => {
    let then: Then

    beforeEach(async () => {
      then = await givenWhenThen({}, CaseType.CUSTODY)
    })

    it('should throw Error', () => {
      expect(then.error).toBeInstanceOf(Error)
      expect(then.error.message).toBe('Some error')
    })
  })
})
