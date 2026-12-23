import { ApplicationTemplateHelper } from '@island.is/application/core'
import {
  Application,
  ApplicationContext,
  ApplicationStatus,
  ApplicationTypes,
  DefaultEvents,
  StateLifeCycle,
} from '@island.is/application/types'

import FinancialAidTemplate from '../src/lib/FinancialAidTemplate'
import {
  ApiActions,
  ApplicationStates,
  FinancialAidEvents,
  Roles,
  VEITA_NATIONAL_ID,
} from '../src/lib/constants'
import { dataSchema } from '../src/lib/dataSchema'
import {
  getAdditionalDocumentsMessage,
  isNotVeitaRoute,
  startAdditionalDocumentsRound,
  startOfMonthAfterCreation,
} from '../src/lib/utils'

const APPLICANT = '0101302399'

const veitaExternalData = {
  municipality: {
    data: { backend: 'veita', veitaTenant: 'tenant' },
    status: 'success',
    date: new Date(),
  },
}

const createApplication = (
  state: string,
  overrides: Partial<Application> = {},
): Application =>
  ({
    id: 'application-id',
    applicant: APPLICANT,
    assignees: [],
    applicantActors: [],
    state,
    typeId: ApplicationTypes.FINANCIAL_AID,
    created: new Date('2026-12-07T12:00:00Z'),
    modified: new Date(),
    answers: {},
    externalData: veitaExternalData,
    status: ApplicationStatus.IN_PROGRESS,
    ...overrides,
  } as unknown as Application)

const veitaRequest = {
  message: { is: 'Vinsamlegast sendu leigusamning', en: '' },
}

describe('additional documents (Veita)', () => {
  describe('mapUserToRole', () => {
    it('maps Veita to the organization reviewer role', () => {
      expect(
        FinancialAidTemplate.mapUserToRole(
          VEITA_NATIONAL_ID,
          createApplication(ApplicationStates.SUBMITTED),
        ),
      ).toBe(Roles.ORGANIZATION_REVIEWER)
    })

    it('still maps the applicant first', () => {
      expect(
        FinancialAidTemplate.mapUserToRole(
          APPLICANT,
          createApplication(ApplicationStates.SUBMITTED),
        ),
      ).toBe(Roles.APPLICANT)
    })
  })

  describe('SUBMITTED', () => {
    it('moves a Veita application to the additional documents state and starts a round', () => {
      const helper = new ApplicationTemplateHelper(
        createApplication(ApplicationStates.SUBMITTED, {
          answers: {
            additionalDocumentsRequest: veitaRequest,
            additionalDocuments: {
              files: [{ key: 'old', name: 'old.pdf' }],
              comment: 'old comment',
            },
          },
        }),
        FinancialAidTemplate,
      )

      const [changed, state, application] = helper.changeState({
        type: FinancialAidEvents.ADDITIONALDOCUMENTSREQUIRED,
      })

      expect(changed).toBe(true)
      expect(state).toBe(ApplicationStates.ADDITIONALDOCUMENTS)
      expect(application.answers.additionalDocuments).toEqual({
        files: [],
        comment: '',
      })
      expect(application.answers.additionalDocumentsRequest).toEqual({
        ...veitaRequest,
        requestId: expect.any(String),
      })
    })

    it('refuses the request for the municipalities backend', () => {
      const helper = new ApplicationTemplateHelper(
        createApplication(ApplicationStates.SUBMITTED, {
          externalData: {
            municipality: {
              data: { backend: 'municipalities' },
              status: 'success',
              date: new Date(),
            },
          },
        }),
        FinancialAidTemplate,
      )

      const [changed, state] = helper.changeState({
        type: FinancialAidEvents.ADDITIONALDOCUMENTSREQUIRED,
      })

      expect(changed).toBe(false)
      expect(state).toBe(ApplicationStates.SUBMITTED)
    })

    // A self-transition without actions never reports `changed` in xstate, so
    // the guard is tested directly.
    it('closes the missing files EDIT for Veita but keeps it for municipalities', () => {
      const transitions = FinancialAidTemplate.stateMachineConfig.states[
        ApplicationStates.SUBMITTED
      ].on as Record<string, unknown>
      const edit = transitions[DefaultEvents.EDIT] as {
        target: string
        cond: typeof isNotVeitaRoute
      }

      expect(edit.target).toBe(ApplicationStates.SUBMITTED)
      expect(edit.cond).toBe(isNotVeitaRoute)
      expect(
        isNotVeitaRoute({
          application: createApplication(ApplicationStates.SUBMITTED),
        } as ApplicationContext),
      ).toBe(false)
      expect(
        isNotVeitaRoute({
          application: createApplication(ApplicationStates.SUBMITTED, {
            externalData: {},
          }),
        } as ApplicationContext),
      ).toBe(true)
    })

    it('lets Veita send only its own events and write only its own keys', () => {
      const role = FinancialAidTemplate.stateMachineConfig.states[
        ApplicationStates.SUBMITTED
      ].meta?.roles?.find((r) => r.id === Roles.ORGANIZATION_REVIEWER)

      expect(role?.actions?.map((a) => a.event)).toEqual([
        FinancialAidEvents.ADDITIONALDOCUMENTSREQUIRED,
        DefaultEvents.APPROVE,
        DefaultEvents.REJECT,
      ])
      expect(role?.write).toEqual({
        answers: ['additionalDocumentsRequest', 'rejection'],
      })
    })
  })

  describe('ADDITIONALDOCUMENTS', () => {
    const stateConfig =
      FinancialAidTemplate.stateMachineConfig.states[
        ApplicationStates.ADDITIONALDOCUMENTS
      ]

    it('returns to SUBMITTED on SUBMIT', () => {
      const helper = new ApplicationTemplateHelper(
        createApplication(ApplicationStates.ADDITIONALDOCUMENTS),
        FinancialAidTemplate,
      )
      const [changed, state] = helper.changeState(DefaultEvents.SUBMIT)

      expect(changed).toBe(true)
      expect(state).toBe(ApplicationStates.SUBMITTED)
    })

    it('sends the documents on exit and fails loudly', () => {
      expect(stateConfig.meta?.onExit).toMatchObject({
        action: ApiActions.SUBMITADDITIONALDOCUMENTS,
        throwOnError: true,
      })
    })

    it('lets the applicant write only their own answers', () => {
      const role = stateConfig.meta?.roles?.find(
        (r) => r.id === Roles.APPLICANT,
      )
      expect(role?.write).toEqual({ answers: ['additionalDocuments'] })
    })

    it('shows the spouse an info card and the applicant a warning', () => {
      const pendingAction = stateConfig.meta?.actionCard?.pendingAction
      expect(typeof pendingAction).toBe('function')
      const get = (role: Roles) =>
        (
          pendingAction as (
            a: Application,
            r: string,
          ) => { displayStatus: string }
        )(createApplication(ApplicationStates.ADDITIONALDOCUMENTS), role)

      expect(get(Roles.APPLICANT).displayStatus).toBe('warning')
      expect(get(Roles.SPOUSE).displayStatus).toBe('info')
    })

    it('keeps a read-only spouse role', () => {
      const role = stateConfig.meta?.roles?.find((r) => r.id === Roles.SPOUSE)
      expect(role?.formLoader).toBeDefined()
      expect(role?.actions).toBeUndefined()
      expect(role?.write).toBeUndefined()
    })

    it('starts a new round when Veita asks again', () => {
      const answers = startAdditionalDocumentsRound(
        {
          additionalDocumentsRequest: { ...veitaRequest, requestId: 'first' },
          additionalDocuments: { files: [{ key: 'a', name: 'a.pdf' }] },
        },
        'second',
      )

      expect(answers.additionalDocumentsRequest).toEqual({
        ...veitaRequest,
        requestId: 'second',
      })
      expect(answers.additionalDocuments).toEqual({ files: [], comment: '' })
    })
  })

  describe('schema', () => {
    const schema = dataSchema.partial()

    it('accepts a full request from Veita', () => {
      expect(
        schema.safeParse({ additionalDocumentsRequest: veitaRequest }).success,
      ).toBe(true)
    })

    it('requires an Icelandic message', () => {
      expect(
        schema.safeParse({
          additionalDocumentsRequest: { message: { is: '', en: '' } },
        }).success,
      ).toBe(false)
    })

    it('requires at least one file from the applicant', () => {
      expect(
        schema.safeParse({ additionalDocuments: { files: [] } }).success,
      ).toBe(false)
      expect(
        schema.safeParse({
          additionalDocuments: { files: [{ key: 'a', name: 'a.pdf' }] },
        }).success,
      ).toBe(true)
    })
  })
})

describe('pruning at the start of the next month', () => {
  it.each([
    ['2026-12-07T12:00:00Z', '2027-01-01T00:00:00.000Z'],
    ['2026-12-31T23:59:59Z', '2027-01-01T00:00:00.000Z'],
    ['2026-01-01T00:00:00Z', '2026-02-01T00:00:00.000Z'],
    ['2026-02-28T10:00:00Z', '2026-03-01T00:00:00.000Z'],
  ])('created %s is pruned at %s', (created, expected) => {
    expect(
      startOfMonthAfterCreation({ created: new Date(created) }).toISOString(),
    ).toBe(expected)
  })

  it.each([
    ApplicationStates.DRAFT,
    ApplicationStates.PREREQUISITESSPOUSE,
    ApplicationStates.SPOUSE,
  ])('%s prunes at the start of the next month', (state) => {
    const lifecycle = FinancialAidTemplate.stateMachineConfig.states[state].meta
      ?.lifecycle as Extract<StateLifeCycle, { shouldBePruned: true }>

    expect(lifecycle.whenToPrune).toBe(startOfMonthAfterCreation)
  })

  it('keeps the prune notification for the spouse state', () => {
    const lifecycle = FinancialAidTemplate.stateMachineConfig.states[
      ApplicationStates.SPOUSE
    ].meta?.lifecycle as Extract<StateLifeCycle, { shouldBePruned: true }>

    expect(lifecycle.pruneMessage).toBeDefined()
  })
})

describe('additional documents request texts', () => {
  const answers = {
    additionalDocumentsRequest: {
      message: { is: 'Sendu leigusamning.\nTakk', en: 'Send the lease.' },
    },
  }

  it('picks the message in the viewer language', () => {
    expect(getAdditionalDocumentsMessage(answers, 'en')).toBe('Send the lease.')
  })

  it('keeps line breaks as paragraphs', () => {
    expect(getAdditionalDocumentsMessage(answers, 'is')).toBe(
      'Sendu leigusamning.\n\nTakk',
    )
  })

  it('falls back to Icelandic when English is empty', () => {
    expect(
      getAdditionalDocumentsMessage(
        { additionalDocumentsRequest: { message: { is: 'Halló', en: ' ' } } },
        'en',
      ),
    ).toBe('Halló')
  })

  it('returns nothing when there is no request', () => {
    expect(getAdditionalDocumentsMessage({}, 'is')).toBe('')
  })
})
