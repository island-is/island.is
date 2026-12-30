import { z } from 'zod'
import set from 'lodash/set'
import { ApplicationTemplateHelper } from './ApplicationTemplateHelper'
import {
  Application,
  ApplicationStateMeta,
  ApplicationStatus,
  ApplicationTemplate,
  ApplicationTypes,
  ExternalData,
  FormValue,
  ApplicationContext,
  ApplicationRole,
  ApplicationStateSchema,
  TemplateApi,
  defineTemplateApi,
  PendingAction,
  FormatMessage,
} from '@island.is/application/types'
import { corePendingActionMessages } from './messages'
import { buildForm } from './formBuilders'
import { DefaultStateLifeCycle } from './constants'
import { CodeOwners } from '@island.is/shared/constants'

const createMockApplication = (
  data: {
    answers?: FormValue
    externalData?: ExternalData
    state?: string
    typeId?: ApplicationTypes
  } = {},
): Application => ({
  id: '123',
  assignees: [],
  applicantActors: [],
  state: data.state || 'draft',
  applicant: '111111-3000',
  typeId: data.typeId || ApplicationTypes.EXAMPLE_COMMON_ACTIONS,
  modified: new Date(),
  created: new Date(),
  answers: data.answers || {},
  externalData: data.externalData || {},
  status: ApplicationStatus.IN_PROGRESS,
})

type TestEvents = { type: 'APPROVE' } | { type: 'REJECT' } | { type: 'SUBMIT' }

const createTestApplicationTemplate = (): ApplicationTemplate<
  ApplicationContext,
  ApplicationStateSchema<TestEvents>,
  TestEvents
> => ({
  mapUserToRole(): ApplicationRole {
    return 'applicant'
  },
  type: ApplicationTypes.EXAMPLE_COMMON_ACTIONS,
  name: 'Test application',
  codeOwner: CodeOwners.Origo,
  dataSchema: z.object({
    person: z.object({
      age: z.number().min(18),
      pets: z.array(
        z.object({ name: z.string().min(1), kind: z.enum(['dog', 'cat']) }),
      ),
    }),
    externalReviewAccepted: z.boolean(),
    wantsInsurance: z.boolean(),
    wantsCake: z.boolean(),
  }),
  stateMachineConfig: {
    initial: 'draft',
    states: {
      draft: {
        meta: {
          name: 'draft',
          progress: 0.33,
          status: 'draft',
          lifecycle: DefaultStateLifeCycle,
          roles: [
            {
              actions: [{ event: 'SUBMIT', name: 'Submit', type: 'primary' }],
              id: 'applicant',
              formLoader: () =>
                Promise.resolve(
                  buildForm({
                    id: 'ParentalLeave',
                    title: 'parentalLeave',
                    children: [],
                  }),
                ),
              write: {
                answers: ['person', 'wantsInsurance'],
                externalData: ['salary'],
              },
            },
          ],
        },
        on: {
          SUBMIT: { target: 'inReview' },
        },
      },
      inReview: {
        meta: {
          name: 'In Review',
          progress: 0.66,
          status: 'inprogress',
          lifecycle: DefaultStateLifeCycle,
          roles: [
            {
              id: 'applicant',
            },
            {
              id: 'reviewer',
              read: 'all' as const,
              write: {
                answers: [],
                externalData: [],
              },
            },
          ],
        },
        on: {
          APPROVE: { target: 'approved' },
          REJECT: { target: 'draft' },
        },
      },
      approved: {
        meta: {
          name: 'Approved',
          status: 'approved',
          progress: 1,
          lifecycle: DefaultStateLifeCycle,
        },
      },
      rejected: {
        meta: {
          name: 'Rejected',
          status: 'rejected',
          lifecycle: DefaultStateLifeCycle,
          roles: [
            {
              id: 'applicant',
              write: 'all',
            },
          ],
        },
      },
      closed: {
        meta: {
          name: 'Closed',
          status: 'completed',
          lifecycle: DefaultStateLifeCycle,
          roles: [
            {
              id: 'applicant',
              write: {
                answers: ['person'],
                externalData: ['salary'],
              },
            },
            {
              id: 'reviewer',
              write: {
                answers: ['wantsCake'],
              },
            },
          ],
        },
      },
    },
  },
})

const testApplicationTemplate = createTestApplicationTemplate()

describe('ApplicationTemplate', () => {
  const application = createMockApplication()
  const templateHelper = new ApplicationTemplateHelper(
    application,
    testApplicationTemplate,
  )
  describe(' getApplicationStateInformation', () => {
    it('should return correct meta data depending on application state', () => {
      expect(templateHelper.getApplicationStateInformation('draft')).toEqual(
        testApplicationTemplate.stateMachineConfig.states.draft.meta,
      )
      expect(templateHelper.getApplicationStateInformation('inReview')).toEqual(
        testApplicationTemplate.stateMachineConfig.states.inReview.meta,
      )
      expect(templateHelper.getApplicationStateInformation('approved')).toEqual(
        testApplicationTemplate.stateMachineConfig.states.approved.meta,
      )
      expect(templateHelper.getApplicationStateInformation('rejected')).toEqual(
        testApplicationTemplate.stateMachineConfig.states.rejected.meta,
      )
    })

    it('should return undefined if there is no state with this key in the application', () => {
      expect(
        templateHelper.getApplicationStateInformation('someRandomState'),
      ).toBeUndefined()
    })
  })

  describe('changeState', () => {
    it('should be able to change from draft to inReview on SUBMIT', () => {
      const [hasChanged, newState, , hasMatchedTransition] =
        templateHelper.changeState('SUBMIT')
      expect(newState).toBe('inReview')
      expect(hasChanged).toBe(true)
      expect(hasMatchedTransition).toBe(true)
    })

    const helperWithDraftTransitions = (
      on: Record<string, unknown>,
    ): ApplicationTemplateHelper<
      ApplicationContext,
      ApplicationStateSchema<TestEvents>,
      TestEvents
    > => {
      const base = createTestApplicationTemplate()
      return new ApplicationTemplateHelper(createMockApplication(), {
        ...base,
        stateMachineConfig: {
          ...base.stateMachineConfig,
          states: {
            ...base.stateMachineConfig.states,
            draft: { ...base.stateMachineConfig.states.draft, on },
          },
        },
      } as typeof base)
    }

    it('reports no matched transition when every guard on the event fails', () => {
      const helper = helperWithDraftTransitions({
        SUBMIT: [{ target: 'inReview', cond: () => false }],
      })
      const [hasChanged, newState, , hasMatchedTransition] =
        helper.changeState('SUBMIT')
      expect(newState).toBe('draft')
      expect(hasChanged).toBe(false)
      expect(hasMatchedTransition).toBe(false)
    })

    it('reports a matched transition for a no-op self-transition', () => {
      const helper = helperWithDraftTransitions({
        SUBMIT: { target: 'draft' },
      })
      const [hasChanged, newState, , hasMatchedTransition] =
        helper.changeState('SUBMIT')
      expect(newState).toBe('draft')
      expect(hasChanged).toBe(false)
      expect(hasMatchedTransition).toBe(true)
    })
    it('should throw an error if passing an invalid event that cannot progress the application to any other state', () => {
      // Arrange
      const invalidEvent = 'APPROVE'
      const currentState = 'draft'
      const sut = () => {
        templateHelper.changeState(invalidEvent)
      }

      // Act & Assert
      expect(sut).toThrow(
        new Error(
          `${invalidEvent} is invalid for state ${currentState} for application ${application.typeId} with id ${application.id}`,
        ),
      )
    })
  })

  describe('getPermittedEventsForRole', () => {
    it('should return the events in the actions of the role in the current state', () => {
      expect(templateHelper.getPermittedEventsForRole('applicant')).toEqual([
        'SUBMIT',
      ])
    })

    it('should return no events if the role has no actions in the current state', () => {
      const helper = new ApplicationTemplateHelper(
        createMockApplication({ state: 'inReview' }),
        testApplicationTemplate,
      )

      expect(helper.getPermittedEventsForRole('applicant')).toEqual([])
    })

    it('should return no events if the role is not in the current state', () => {
      expect(templateHelper.getPermittedEventsForRole('reviewer')).toEqual([])
    })

    it('should return the event type when an action event is an event object', () => {
      const template = createTestApplicationTemplate()
      const draftRole =
        template.stateMachineConfig.states.draft.meta?.roles?.[0]
      if (draftRole) {
        draftRole.actions = [
          { event: { type: 'SUBMIT' }, name: 'Submit', type: 'primary' },
        ]
      }
      const helper = new ApplicationTemplateHelper(application, template)

      expect(helper.getPermittedEventsForRole('applicant')).toEqual(['SUBMIT'])
    })
  })

  describe('getPermittedAnswersAndExternalData', () => {
    const answers: FormValue = {
      person: {
        age: 25,
        pets: [
          { name: 'John', kind: 'dog' },
          { name: 'Spot', kind: 'cat' },
        ],
      },
      externalReviewAccepted: false,
      wantsInsurance: true,
      wantsCake: false,
    }
    const externalData: ExternalData = {
      salary: { data: 1000000, date: new Date(), status: 'success' },
      someValidation: {
        date: new Date(),
        status: 'failure',
        reason: 'external validation error',
      },
    }

    it('should ONLY return the answers and externalData that the applicant can read/write in draft state', () => {
      const applicationWithAnswersAndExternalData = createMockApplication({
        state: 'draft',
        answers,
        externalData,
      })
      const helper = new ApplicationTemplateHelper(
        applicationWithAnswersAndExternalData,
        testApplicationTemplate,
      )
      const result = helper.getReadableAnswersAndExternalData('applicant')
      expect(result.answers).toEqual({
        person: {
          age: 25,
          pets: [
            { name: 'John', kind: 'dog' },
            { name: 'Spot', kind: 'cat' },
          ],
        },
        wantsInsurance: true,
      })
      expect(result.externalData).toEqual({
        salary: {
          data: 1000000,
          date: externalData.salary.date,
          status: 'success',
        },
      })
    })

    it('should return true', () => {
      const applicationWithAnswersAndExternalData = createMockApplication({
        state: 'closed',
        answers,
        externalData,
      })
      const helper = new ApplicationTemplateHelper(
        applicationWithAnswersAndExternalData,
        testApplicationTemplate,
      )
      expect(helper.getWritableAnswersAndExternalData('applicant')).toEqual({
        answers: ['person'],
        externalData: ['salary'],
      })
    })

    it('should return no data if the current user has no role in this state', () => {
      const applicationWithAnswersAndExternalData = createMockApplication({
        state: 'draft',
        answers,
        externalData,
      })
      const helper = new ApplicationTemplateHelper(
        applicationWithAnswersAndExternalData,
        testApplicationTemplate,
      )
      expect(
        helper.getReadableAnswersAndExternalData('noRoleInDraftState'),
      ).toEqual({ answers: {}, externalData: {} })
    })
    it('should return no data if the current user has a role in this state, but no read nor write access', () => {
      const applicationWithAnswersAndExternalData = createMockApplication({
        state: 'inReview',
        answers,
        externalData,
      })
      const helper = new ApplicationTemplateHelper(
        applicationWithAnswersAndExternalData,
        testApplicationTemplate,
      )
      expect(helper.getReadableAnswersAndExternalData('applicant')).toEqual({
        answers: {},
        externalData: {},
      })
    })
    it('should return every answer if the user has a role in this state with read: "all"', () => {
      const applicationWithAnswersAndExternalData = createMockApplication({
        state: 'inReview',
        answers,
        externalData,
      })
      const helper = new ApplicationTemplateHelper(
        applicationWithAnswersAndExternalData,
        testApplicationTemplate,
      )
      expect(helper.getReadableAnswersAndExternalData('reviewer')).toEqual({
        answers,
        externalData,
      })
    })
    it('should return every answer if the user has a role in this state with write: "all"', () => {
      const applicationWithAnswersAndExternalData = createMockApplication({
        state: 'rejected',
        answers,
        externalData,
      })
      const helper = new ApplicationTemplateHelper(
        applicationWithAnswersAndExternalData,
        testApplicationTemplate,
      )
      expect(helper.getReadableAnswersAndExternalData('applicant')).toEqual({
        answers,
        externalData,
      })
    })
  })

  describe('getApplicationProgress', () => {
    const application = createMockApplication()
    const templateHelper = new ApplicationTemplateHelper(
      application,
      testApplicationTemplate,
    )
    it('should return the correct progress for each state', () => {
      expect(templateHelper.getApplicationProgress('draft')).toBe(0.33)
      expect(templateHelper.getApplicationProgress('inReview')).toBe(0.66)
      expect(templateHelper.getApplicationProgress('approved')).toBe(1)
      expect(templateHelper.getApplicationProgress('rejected')).toBe(0)
    })
  })

  describe('applyAnswerValidators', () => {
    const formatMessage = ((message) =>
      typeof message === 'string' ? message : message.id) as FormatMessage

    it('runs validators for flat dotted SDF answer keys', async () => {
      const template = {
        ...createTestApplicationTemplate(),
        answerValidators: {
          'propertyInfo.categoryClass': (newAnswer: unknown) => {
            if (newAnswer !== 'special') return undefined
            return {
              path: 'propertyInfo.categoryClassGroup',
              message: 'Group required',
            }
          },
        },
      }
      const helper = new ApplicationTemplateHelper(
        createMockApplication(),
        template,
      )

      await expect(
        helper.applyAnswerValidators(
          { 'propertyInfo.categoryClass': 'special' },
          formatMessage,
        ),
      ).resolves.toEqual({
        'propertyInfo.categoryClassGroup': 'Group required',
      })
    })
  })

  describe('getting template api actions', () => {
    let template: ApplicationTemplate<
      ApplicationContext,
      ApplicationStateSchema<TestEvents>,
      TestEvents
    >
    beforeEach(() => {
      template = createTestApplicationTemplate()
    })

    it('should return onEntry action with expected default values', () => {
      const expectedAction: TemplateApi = defineTemplateApi({
        action: 'testAction',
        order: 0,
        shouldPersistToExternalData: true,
        throwOnError: true,
      })

      const testActionConfig: TemplateApi = defineTemplateApi({
        action: 'testAction',
      })

      set(
        template,
        'stateMachineConfig.states.draft.meta.onEntry',
        testActionConfig,
      )
      set(
        template,
        'stateMachineConfig.states.draft.meta.onExit',
        testActionConfig,
      )

      const helper = new ApplicationTemplateHelper(
        createMockApplication(),
        template,
      )

      expect(helper.getOnEntryStateAPIAction('draft')).toEqual(expectedAction)
      expect(helper.getOnExitStateAPIAction('draft')).toEqual(expectedAction)
    })

    it('should not overwrite custom values with default values', () => {
      const expectedAction: TemplateApi = defineTemplateApi({
        action: 'testAction',
        externalDataId: 'customExternalDataId',
        shouldPersistToExternalData: false,
        throwOnError: false,
      })

      const testActionConfig: TemplateApi = defineTemplateApi({
        action: 'testAction',
        externalDataId: 'customExternalDataId',
        shouldPersistToExternalData: false,
        throwOnError: false,
      })

      set(
        template,
        'stateMachineConfig.states.draft.meta.onEntry',
        testActionConfig,
      )
      set(
        template,
        'stateMachineConfig.states.draft.meta.onExit',
        testActionConfig,
      )

      const helper = new ApplicationTemplateHelper(
        createMockApplication(),
        template,
      )

      expect(helper.getOnEntryStateAPIAction('draft')).toEqual(expectedAction)
      expect(helper.getOnExitStateAPIAction('draft')).toEqual(expectedAction)
    })
  })

  describe('getCurrentStatePendingAction when pruned', () => {
    const formatMessage = ((descriptor: { id: string } | string) =>
      typeof descriptor === 'string'
        ? descriptor
        : descriptor.id) as unknown as FormatMessage
    const livePendingAction: PendingAction = {
      displayStatus: 'warning',
      title: 'Live title',
      content: 'Live content',
      button: 'Live button',
    }

    const getPendingAction = (
      pendingAction: NonNullable<
        ApplicationStateMeta['actionCard']
      >['pendingAction'],
      application: Application,
    ) => {
      const template = createTestApplicationTemplate()
      set(
        template,
        `stateMachineConfig.states.${application.state}.meta.actionCard.pendingAction`,
        pendingAction,
      )
      return new ApplicationTemplateHelper(
        application,
        template,
      ).getCurrentStatePendingAction(
        application,
        'applicant',
        formatMessage,
        '111111-3000',
        false,
      )
    }

    const prunedInReview = {
      ...createMockApplication({ state: 'inReview' }),
      pruned: true,
    }

    it('drops the state content and button when expired', () => {
      expect(getPendingAction(livePendingAction, prunedInReview)).toEqual({
        displayStatus: 'info',
        title: corePendingActionMessages.applicationExpiredTitle.id,
        content: undefined,
      })
    })

    it('shows the expired content of the pending action when expired', () => {
      expect(
        getPendingAction(
          () => ({ ...livePendingAction, expiredContent: 'Expired content' }),
          prunedInReview,
        ),
      ).toEqual({
        displayStatus: 'info',
        title: corePendingActionMessages.applicationExpiredTitle.id,
        content: 'Expired content',
      })
    })

    it('shows the expired title when the state has no pending action', () => {
      expect(getPendingAction(undefined, prunedInReview)).toEqual({
        displayStatus: 'info',
        title: corePendingActionMessages.applicationExpiredTitle.id,
        content: undefined,
      })
    })

    it('leaves a pruned completed application untouched', () => {
      const prunedCompleted = {
        ...createMockApplication({ state: 'closed' }),
        status: ApplicationStatus.COMPLETED,
        pruned: true,
      }
      expect(getPendingAction(livePendingAction, prunedCompleted)).toEqual(
        livePendingAction,
      )
    })

    it('leaves an application that is not pruned untouched', () => {
      expect(
        getPendingAction(
          livePendingAction,
          createMockApplication({ state: 'inReview' }),
        ),
      ).toEqual(livePendingAction)
    })
  })
})
