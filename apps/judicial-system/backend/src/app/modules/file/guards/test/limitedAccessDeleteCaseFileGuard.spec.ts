import { v4 as uuid } from 'uuid'

import { ExecutionContext, InternalServerErrorException } from '@nestjs/common'

import {
  AppealEventType,
  CaseFileCategory,
  CaseState,
  indictmentCases,
  investigationCases,
  restrictionCases,
  UserRole,
} from '@island.is/judicial-system/types'

import { LimitedAccessDeleteCaseFileGuard } from '../limitedAccessDeleteCaseFile.guard'

interface Then {
  result: boolean
  error: Error
}

type GivenWhenThen = () => Then

describe('LimitedAccess Delete Case File Guard', () => {
  const mockRequest = jest.fn()
  let givenWhenThen: GivenWhenThen

  beforeEach(() => {
    givenWhenThen = (): Then => {
      const guard = new LimitedAccessDeleteCaseFileGuard()
      const then = {} as Then

      try {
        then.result = guard.canActivate({
          switchToHttp: () => ({ getRequest: mockRequest }),
        } as unknown as ExecutionContext)
      } catch (error) {
        then.error = error as Error
      }

      return then
    }
  })

  describe.each([...restrictionCases, ...investigationCases])(
    'for request case type %s',
    (type) => {
      const allowedCaseFileCategories = [
        CaseFileCategory.DEFENDANT_APPEAL_BRIEF,
        CaseFileCategory.DEFENDANT_APPEAL_BRIEF_CASE_FILE,
        CaseFileCategory.DEFENDANT_APPEAL_STATEMENT,
        CaseFileCategory.DEFENDANT_APPEAL_STATEMENT_CASE_FILE,
        CaseFileCategory.DEFENDANT_APPEAL_CASE_FILE,
      ]
      const defender = { role: UserRole.DEFENDER, nationalId: '1111111111' }
      // The defender is one of two on the case: the defence appeal files of
      // a request case are shared among its defenders.
      const defendants = [
        { id: 'a', defenderNationalId: '2222222222' },
        { id: 'b', defenderNationalId: defender.nationalId },
      ]
      const completedCase = { type, state: CaseState.ACCEPTED, defendants }

      describe.each(allowedCaseFileCategories)(
        'a defender can delete %s',
        (category) => {
          let then: Then

          beforeEach(() => {
            mockRequest.mockImplementationOnce(() => ({
              user: { currentUser: defender },
              case: completedCase,
              caseFile: { category },
            }))

            then = givenWhenThen()
          })

          it('should activate', () => {
            expect(then.result).toBe(true)
          })
        },
      )

      describe.each(
        Object.keys(CaseFileCategory).filter(
          (category) =>
            !allowedCaseFileCategories.includes(category as CaseFileCategory),
        ),
      )('a defender can not delete %s', (category) => {
        let then: Then

        beforeEach(() => {
          mockRequest.mockImplementationOnce(() => ({
            user: { currentUser: defender },
            case: completedCase,
            caseFile: { category },
          }))

          then = givenWhenThen()
        })

        it('should not activate', () => {
          expect(then.result).toBe(false)
        })
      })

      describe.each(allowedCaseFileCategories)(
        'a defender can not delete %s before the case is completed',
        (category) => {
          it.each([CaseState.SUBMITTED, CaseState.RECEIVED])(
            'should not activate in state %s',
            (state) => {
              mockRequest.mockImplementationOnce(() => ({
                user: { currentUser: defender },
                case: { ...completedCase, state },
                caseFile: { category },
              }))

              expect(givenWhenThen().result).toBe(false)
            },
          )
        },
      )

      describe.each(allowedCaseFileCategories)(
        'a defence user who defends no defendant can not delete %s',
        (category) => {
          it('should not activate for the lawyer of a victim', () => {
            mockRequest.mockImplementationOnce(() => ({
              user: { currentUser: defender },
              case: {
                ...completedCase,
                defendants: [{ id: 'a', defenderNationalId: '2222222222' }],
                victims: [{ id: 'v', lawyerNationalId: defender.nationalId }],
              },
              caseFile: { category },
            }))

            expect(givenWhenThen().result).toBe(false)
          })

          it('should not activate on a case without defendants', () => {
            mockRequest.mockImplementationOnce(() => ({
              user: { currentUser: defender },
              case: { ...completedCase, defendants: undefined },
              caseFile: { category },
            }))

            expect(givenWhenThen().result).toBe(false)
          })
        },
      )
    },
  )

  describe.each(indictmentCases)('for indictment case type %s', (type) => {
    const allowedCaseFileCategories = [
      CaseFileCategory.DEFENDANT_APPEAL_BRIEF,
      CaseFileCategory.DEFENDANT_APPEAL_BRIEF_CASE_FILE,
      CaseFileCategory.DEFENDANT_APPEAL_STATEMENT,
      CaseFileCategory.DEFENDANT_APPEAL_STATEMENT_CASE_FILE,
      CaseFileCategory.DEFENDANT_APPEAL_CASE_FILE,
    ]

    describe.each(allowedCaseFileCategories)(
      'a confirmed defender can delete their defendant %s',
      (category) => {
        let then: Then

        beforeEach(() => {
          const nationalId = uuid()
          const defendantId = uuid()
          mockRequest.mockImplementationOnce(() => ({
            user: {
              currentUser: { role: UserRole.DEFENDER, nationalId },
            },
            case: {
              type,
              defendants: [
                {
                  id: defendantId,
                  isDefenderChoiceConfirmed: true,
                  defenderNationalId: nationalId,
                },
              ],
            },
            caseFile: { category, defendantId },
          }))

          then = givenWhenThen()
        })

        it('should activate', () => {
          expect(then.result).toBe(true)
        })
      },
    )

    describe.each(allowedCaseFileCategories)(
      'a confirmed spokesperson can delete their civil claimant %s',
      (category) => {
        let then: Then

        beforeEach(() => {
          const nationalId = uuid()
          const civilClaimantId = uuid()
          mockRequest.mockImplementationOnce(() => ({
            user: {
              currentUser: { role: UserRole.DEFENDER, nationalId },
            },
            case: {
              type,
              civilClaimants: [
                {
                  id: civilClaimantId,
                  hasSpokesperson: true,
                  isSpokespersonConfirmed: true,
                  spokespersonNationalId: nationalId,
                },
              ],
            },
            caseFile: { category, civilClaimantId },
          }))

          then = givenWhenThen()
        })

        it('should activate', () => {
          expect(then.result).toBe(true)
        })
      },
    )

    describe.each([
      CaseFileCategory.DEFENDANT_VERDICT_APPEAL_STATEMENT,
      CaseFileCategory.DEFENDANT_VERDICT_APPEAL_STATEMENT_CASE_FILE,
    ])(
      'a confirmed appeal defender can delete their defendant %s',
      (category) => {
        let then: Then

        beforeEach(() => {
          const nationalId = uuid()
          const defendantId = uuid()
          mockRequest.mockImplementationOnce(() => ({
            user: {
              currentUser: { role: UserRole.DEFENDER, nationalId },
            },
            case: {
              type,
              defendants: [
                {
                  id: defendantId,
                  isAppealDefenderConfirmed: true,
                  appealDefenderNationalId: nationalId,
                },
              ],
            },
            caseFile: { category, defendantId },
          }))

          then = givenWhenThen()
        })

        it('should activate', () => {
          expect(then.result).toBe(true)
        })
      },
    )

    // After filing, this guard still activates so DeleteAppealCaseFileGuard can
    // reject with the specific "already filed" message instead of a generic 403.
    it('activates for a verdict appeal statement after the party has filed', () => {
      const nationalId = uuid()
      const defendantId = uuid()
      mockRequest.mockImplementationOnce(() => ({
        user: {
          currentUser: { role: UserRole.DEFENDER, nationalId },
        },
        case: {
          type,
          defendants: [
            {
              id: defendantId,
              isAppealDefenderConfirmed: true,
              appealDefenderNationalId: nationalId,
            },
          ],
          verdictAppealCase: {
            appealEventLogs: [
              {
                eventType: AppealEventType.APPEAL_STATEMENT_SENT,
                defendantId,
              },
            ],
          },
        },
        caseFile: {
          category: CaseFileCategory.DEFENDANT_VERDICT_APPEAL_STATEMENT,
          defendantId,
        },
      }))

      const then = givenWhenThen()

      expect(then.result).toBe(true)
    })

    describe.each([
      CaseFileCategory.DEFENDANT_VERDICT_APPEAL_STATEMENT,
      CaseFileCategory.DEFENDANT_VERDICT_APPEAL_STATEMENT_CASE_FILE,
    ])(
      'a confirmed appeal spokesperson can delete their civil claimant %s',
      (category) => {
        let then: Then

        beforeEach(() => {
          const nationalId = uuid()
          const civilClaimantId = uuid()
          mockRequest.mockImplementationOnce(() => ({
            user: {
              currentUser: { role: UserRole.DEFENDER, nationalId },
            },
            case: {
              type,
              civilClaimants: [
                {
                  id: civilClaimantId,
                  hasAppealSpokesperson: true,
                  isAppealSpokespersonConfirmed: true,
                  appealSpokespersonNationalId: nationalId,
                },
              ],
            },
            caseFile: { category, civilClaimantId },
          }))

          then = givenWhenThen()
        })

        it('should activate', () => {
          expect(then.result).toBe(true)
        })
      },
    )

    describe.each(allowedCaseFileCategories)(
      'a defender that does not control the case file can not delete %s',
      (category) => {
        let then: Then

        beforeEach(() => {
          const nationalId = uuid()
          const defendantId = uuid()
          mockRequest.mockImplementationOnce(() => ({
            user: {
              currentUser: { role: UserRole.DEFENDER, nationalId },
            },
            case: {
              type,
              defendants: [
                {
                  id: defendantId,
                  isDefenderChoiceConfirmed: true,
                  defenderNationalId: uuid(),
                },
              ],
            },
            caseFile: { category, defendantId },
          }))

          then = givenWhenThen()
        })

        it('should not activate', () => {
          expect(then.result).toBe(false)
        })
      },
    )

    describe.each(
      Object.keys(CaseFileCategory).filter(
        (category) =>
          !allowedCaseFileCategories.includes(category as CaseFileCategory),
      ),
    )(
      'a confirmed defender can not delete disallowed category %s',
      (category) => {
        let then: Then

        beforeEach(() => {
          const nationalId = uuid()
          const defendantId = uuid()
          mockRequest.mockImplementationOnce(() => ({
            user: {
              currentUser: { role: UserRole.DEFENDER, nationalId },
            },
            case: {
              type,
              defendants: [
                {
                  id: defendantId,
                  isDefenderChoiceConfirmed: true,
                  defenderNationalId: nationalId,
                },
              ],
            },
            caseFile: { category, defendantId },
          }))

          then = givenWhenThen()
        })

        it('should not activate', () => {
          expect(then.result).toBe(false)
        })
      },
    )
  })

  describe.each(
    Object.keys(UserRole).filter((role) => role !== UserRole.DEFENDER),
  )('role %s', (role) => {
    describe.each(Object.keys(CaseFileCategory))(
      'can not delete %s',
      (category) => {
        let then: Then

        beforeEach(() => {
          mockRequest.mockImplementationOnce(() => ({
            user: { currentUser: { role } },
            case: {},
            caseFile: { category },
          }))

          then = givenWhenThen()
        })

        it('should not activate', () => {
          expect(then.result).toBe(false)
        })
      },
    )
  })

  describe('missing user', () => {
    let then: Then

    beforeEach(() => {
      mockRequest.mockImplementationOnce(() => ({ case: {} }))

      then = givenWhenThen()
    })

    it('should throw InternalServerErrorException', () => {
      expect(then.error).toBeInstanceOf(InternalServerErrorException)
      expect(then.error.message).toBe('Missing user')
    })
  })

  describe('missing case', () => {
    let then: Then

    beforeEach(() => {
      mockRequest.mockImplementationOnce(() => ({ user: { currentUser: {} } }))

      then = givenWhenThen()
    })

    it('should throw InternalServerErrorException', () => {
      expect(then.error).toBeInstanceOf(InternalServerErrorException)
      expect(then.error.message).toBe('Missing case')
    })
  })

  describe('missing case file', () => {
    let then: Then

    beforeEach(() => {
      mockRequest.mockImplementationOnce(() => ({
        user: { currentUser: {} },
        case: {},
      }))

      then = givenWhenThen()
    })

    it('should throw InternalServerErrorException', () => {
      expect(then.error).toBeInstanceOf(InternalServerErrorException)
      expect(then.error.message).toBe('Missing case file')
    })
  })

  describe('missing case file category', () => {
    let then: Then

    beforeEach(() => {
      mockRequest.mockImplementationOnce(() => ({
        user: { currentUser: { role: UserRole.DEFENDER } },
        case: {},
        caseFile: {},
      }))

      then = givenWhenThen()
    })

    it('should not activate', () => {
      expect(then.result).toBe(false)
    })
  })
})
