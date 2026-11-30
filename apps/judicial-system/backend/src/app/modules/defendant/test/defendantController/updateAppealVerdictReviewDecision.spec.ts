import { Transaction } from 'sequelize'
import { v4 as uuid } from 'uuid'

import { BadRequestException, ForbiddenException } from '@nestjs/common'

import {
  AppealCaseState,
  AppealVerdictReviewDecision,
  CaseType,
  DefendantEventType,
  User,
  UserRole,
} from '@island.is/judicial-system/types'

import { createTestingDefendantModule } from '../createTestingDefendantModule'

import { runInRequestContext } from '../../../../test'
import {
  AppealCase,
  Case,
  Defendant,
  DefendantEventLogRepositoryService,
  DefendantRepositoryService,
} from '../../../repository'

/**
 * The public prosecution's decision on a court of appeals verdict. It is the
 * appeal prosecutor's to take, and only once the court has released its
 * outcome, which is what completes the verdict appeal.
 */
describe('DefendantController - Update reviews the court of appeals verdict', () => {
  const caseId = uuid()
  const defendantId = uuid()
  const appealProsecutorId = uuid()

  const appealProsecutor = {
    id: appealProsecutorId,
    nationalId: '0000000000',
    name: 'Some Prosecutor',
    title: 'saksóknari',
    role: UserRole.PROSECUTOR,
    institution: { name: 'Ríkissaksóknari' },
  } as User

  const defendant = { id: defendantId, caseId } as Defendant

  let mockDefendantRepositoryService: DefendantRepositoryService
  let mockDefendantEventLogRepositoryService: DefendantEventLogRepositoryService
  let transaction: Transaction
  let controller: Awaited<
    ReturnType<typeof createTestingDefendantModule>
  >['defendantController']
  let update: (
    defendantUpdate: Partial<Defendant>,
    options?: {
      existing?: Partial<Defendant>
      caseOverrides?: Partial<Case>
      user?: User
    },
  ) => Promise<unknown>

  beforeEach(async () => {
    const {
      sequelize,
      defendantRepositoryService,
      defendantEventLogRepositoryService,
      defendantController,
    } = await createTestingDefendantModule()

    controller = defendantController
    mockDefendantRepositoryService = defendantRepositoryService
    mockDefendantEventLogRepositoryService = defendantEventLogRepositoryService

    const mockTransaction = sequelize.transaction as jest.Mock
    transaction = {} as Transaction
    mockTransaction.mockResolvedValue(transaction)

    update = (
      defendantUpdate,
      { existing = {}, caseOverrides = {}, user = appealProsecutor } = {},
    ) => {
      const mockUpdate = mockDefendantRepositoryService.update as jest.Mock
      mockUpdate.mockResolvedValueOnce({
        ...defendant,
        ...existing,
        ...defendantUpdate,
      })

      // Guards do not execute in controller unit tests, so the request
      // context the handler takes its transaction from is set up here.
      return runInRequestContext(() =>
        defendantController.update(
          caseId,
          defendantId,
          user,
          {
            id: caseId,
            type: CaseType.INDICTMENT,
            appealProsecutorId,
            verdictAppealCase: {
              id: uuid(),
              appealState: AppealCaseState.COMPLETED,
            } as AppealCase,
            ...caseOverrides,
          } as Case,
          { ...defendant, ...existing } as Defendant,
          defendantUpdate,
        ),
      )
    }
  })

  it.each(Object.values(AppealVerdictReviewDecision))(
    'saves the decision %s and records who took it',
    async (decision) => {
      await update({ appealVerdictReviewDecision: decision })

      expect(mockDefendantRepositoryService.update).toHaveBeenCalledWith(
        caseId,
        defendantId,
        { appealVerdictReviewDecision: decision },
        { transaction },
      )
      expect(
        mockDefendantEventLogRepositoryService.createWithUser,
      ).toHaveBeenCalledWith(
        DefendantEventType.APPEAL_VERDICT_REVIEWED,
        caseId,
        defendantId,
        appealProsecutor,
        transaction,
      )
    },
  )

  it('records a changed decision again', async () => {
    await update(
      { appealVerdictReviewDecision: AppealVerdictReviewDecision.ACCEPT },
      {
        existing: {
          appealVerdictReviewDecision:
            AppealVerdictReviewDecision.REQUEST_LEAVE_TO_APPEAL,
        },
      },
    )

    expect(
      mockDefendantEventLogRepositoryService.createWithUser,
    ).toHaveBeenCalledWith(
      DefendantEventType.APPEAL_VERDICT_REVIEWED,
      caseId,
      defendantId,
      appealProsecutor,
      transaction,
    )
  })

  it.each([
    AppealCaseState.APPEALED,
    AppealCaseState.RECEIVED,
    AppealCaseState.READY_TO_COMPLETE,
    AppealCaseState.WITHDRAWN,
  ])(
    'refuses the decision while the verdict appeal is %s',
    async (appealState) => {
      await expect(
        update(
          { appealVerdictReviewDecision: AppealVerdictReviewDecision.ACCEPT },
          {
            caseOverrides: {
              verdictAppealCase: { id: uuid(), appealState } as AppealCase,
            },
          },
        ),
      ).rejects.toThrow(BadRequestException)

      expect(mockDefendantRepositoryService.update).not.toHaveBeenCalled()
    },
  )

  it('refuses the decision on a case with no verdict appeal', async () => {
    await expect(
      update(
        { appealVerdictReviewDecision: AppealVerdictReviewDecision.ACCEPT },
        { caseOverrides: { verdictAppealCase: undefined } },
      ),
    ).rejects.toThrow(BadRequestException)

    expect(mockDefendantRepositoryService.update).not.toHaveBeenCalled()
  })

  // The role rules let any prosecutor and the office's staff update a
  // defendant, so this is the only thing keeping the decision with the
  // prosecutor who argued the appeal.
  it.each([
    ['another prosecutor', UserRole.PROSECUTOR],
    ['public prosecution office staff', UserRole.PUBLIC_PROSECUTOR_STAFF],
  ])('refuses the decision from %s', async (_, role) => {
    await expect(
      update(
        { appealVerdictReviewDecision: AppealVerdictReviewDecision.ACCEPT },
        { user: { ...appealProsecutor, id: uuid(), role } as User },
      ),
    ).rejects.toThrow(ForbiddenException)

    expect(mockDefendantRepositoryService.update).not.toHaveBeenCalled()
  })

  it('refuses the decision when the case has no appeal prosecutor', async () => {
    await expect(
      update(
        { appealVerdictReviewDecision: AppealVerdictReviewDecision.ACCEPT },
        { caseOverrides: { appealProsecutorId: undefined } },
      ),
    ).rejects.toThrow(ForbiddenException)
  })

  // Taking a decision back is a change like any other, so it is the appeal
  // prosecutor's alone. It is not a review, and is not recorded as one.
  it('lets the appeal prosecutor clear the decision without recording a review', async () => {
    await update(
      { appealVerdictReviewDecision: null } as unknown as Partial<Defendant>,
      {
        existing: {
          appealVerdictReviewDecision: AppealVerdictReviewDecision.ACCEPT,
        },
      },
    )

    expect(mockDefendantRepositoryService.update).toHaveBeenCalledWith(
      caseId,
      defendantId,
      { appealVerdictReviewDecision: null },
      { transaction },
    )
    expect(
      mockDefendantEventLogRepositoryService.createWithUser,
    ).not.toHaveBeenCalled()
  })

  it('refuses another prosecutor clearing the decision', async () => {
    await expect(
      update(
        { appealVerdictReviewDecision: null } as unknown as Partial<Defendant>,
        {
          existing: {
            appealVerdictReviewDecision: AppealVerdictReviewDecision.ACCEPT,
          },
          user: { ...appealProsecutor, id: uuid() } as User,
        },
      ),
    ).rejects.toThrow(ForbiddenException)

    expect(mockDefendantRepositoryService.update).not.toHaveBeenCalled()
  })

  // No decision reads back as undefined, and a client clears with null. The
  // two are the same absence, so sending null over nothing changes nothing.
  it('lets anyone send null when there is no decision', async () => {
    await update(
      { appealVerdictReviewDecision: null } as unknown as Partial<Defendant>,
      {
        user: {
          ...appealProsecutor,
          id: uuid(),
          role: UserRole.PUBLIC_PROSECUTOR_STAFF,
        } as User,
      },
    )

    expect(mockDefendantRepositoryService.update).toHaveBeenCalled()
    expect(
      mockDefendantEventLogRepositoryService.createWithUser,
    ).not.toHaveBeenCalled()
  })

  // The bulk route admits every prosecutor of the public prosecution and
  // reaches the same check by updating one defendant at a time.
  it('refuses the decision from another prosecutor on the bulk route', async () => {
    await expect(
      runInRequestContext(() =>
        controller.updateMany(
          caseId,
          { ...appealProsecutor, id: uuid() } as User,
          {
            id: caseId,
            type: CaseType.INDICTMENT,
            appealProsecutorId,
            verdictAppealCase: {
              id: uuid(),
              appealState: AppealCaseState.COMPLETED,
            } as AppealCase,
            defendants: [defendant],
          } as Case,
          {
            defendants: [
              {
                defendantId,
                appealVerdictReviewDecision: AppealVerdictReviewDecision.ACCEPT,
              },
            ],
          },
        ),
      ),
    ).rejects.toThrow(ForbiddenException)

    expect(mockDefendantRepositoryService.update).not.toHaveBeenCalled()
  })

  // A client that sends the defendant back as it read it has decided nothing:
  // it is neither refused nor recorded as a review.
  it('lets an unchanged decision through for anyone, without recording it', async () => {
    await update(
      {
        appealVerdictReviewDecision: AppealVerdictReviewDecision.ACCEPT,
        isDrivingLicenseSuspended: true,
      },
      {
        existing: {
          appealVerdictReviewDecision: AppealVerdictReviewDecision.ACCEPT,
        },
        user: {
          ...appealProsecutor,
          id: uuid(),
          role: UserRole.PUBLIC_PROSECUTOR_STAFF,
        } as User,
      },
    )

    expect(mockDefendantRepositoryService.update).toHaveBeenCalled()
    expect(
      mockDefendantEventLogRepositoryService.createWithUser,
    ).not.toHaveBeenCalled()
  })

  it('does not record a review when another field is updated', async () => {
    await update({ isDrivingLicenseSuspended: true })

    expect(
      mockDefendantEventLogRepositoryService.createWithUser,
    ).not.toHaveBeenCalled()
  })
})
