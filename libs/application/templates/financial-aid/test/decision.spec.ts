import { ApplicationTemplateHelper } from '@island.is/application/core'
import {
  Application,
  ApplicationStatus,
  ApplicationTypes,
  DefaultEvents,
} from '@island.is/application/types'

import FinancialAidTemplate from '../src/lib/FinancialAidTemplate'
import { getAppealDescription } from '../src/forms/Decision'
import { dataSchema } from '../src/lib/dataSchema'
import { getAppliedMonthIndex, getRejectionMessage } from '../src/lib/utils'
import {
  ApplicationStates,
  FinancialAidEvents,
  Roles,
} from '../src/lib/constants'

const APPLICANT = '0101302399'
const SPOUSE = '0101307789'

const routing = (backend: 'veita' | 'municipalities') => ({
  municipality: {
    data: { backend, veitaTenant: 'tenant' },
    status: 'success',
    date: new Date(),
  },
})

const createApplication = (
  state: string,
  backend: 'veita' | 'municipalities' = 'veita',
): Application =>
  ({
    id: 'application-id',
    applicant: APPLICANT,
    assignees: [SPOUSE],
    applicantActors: [],
    state,
    typeId: ApplicationTypes.FINANCIAL_AID,
    created: new Date('2026-12-07T12:00:00Z'),
    modified: new Date(),
    answers: {},
    externalData: routing(backend),
    status: ApplicationStatus.COMPLETED,
  } as unknown as Application)

const decisions = [
  [DefaultEvents.APPROVE, ApplicationStates.APPROVED, 'approved'],
  [DefaultEvents.REJECT, ApplicationStates.REJECTED, 'rejected'],
] as const

const states = FinancialAidTemplate.stateMachineConfig.states

describe('decision states (Veita)', () => {
  it.each(decisions)('Veita may send %s from SUBMITTED', (event) => {
    const reviewer = states[ApplicationStates.SUBMITTED].meta?.roles?.find(
      (role) => role.id === Roles.ORGANIZATION_REVIEWER,
    )
    expect(reviewer?.actions?.map((action) => action.event)).toContain(event)
  })

  it.each(decisions)(
    '%s moves a Veita application from SUBMITTED to %s',
    (event, target) => {
      const helper = new ApplicationTemplateHelper(
        createApplication(ApplicationStates.SUBMITTED),
        FinancialAidTemplate,
      )

      const [changed, state] = helper.changeState({ type: event })

      expect(changed).toBe(true)
      expect(state).toBe(target)
    },
  )

  it.each(decisions)(
    '%s is refused for the municipalities backend',
    (event) => {
      const helper = new ApplicationTemplateHelper(
        createApplication(ApplicationStates.SUBMITTED, 'municipalities'),
        FinancialAidTemplate,
      )

      const [changed, state] = helper.changeState({ type: event })

      expect(changed).toBe(false)
      expect(state).toBe(ApplicationStates.SUBMITTED)
    },
  )

  it.each([
    ApplicationStates.ADDITIONALDOCUMENTS,
    ApplicationStates.DRAFT,
    ApplicationStates.SPOUSE,
  ])('a decision cannot be made from %s', (from) => {
    for (const [event] of decisions) {
      const helper = new ApplicationTemplateHelper(
        createApplication(from),
        FinancialAidTemplate,
      )
      expect(() => helper.changeState({ type: event })).toThrow(
        `${event} is invalid for state ${from}`,
      )
    }
  })

  it.each(decisions)('%s leads to a terminal state', (_, target) => {
    expect(states[target].on).toBeUndefined()

    for (const type of [
      DefaultEvents.SUBMIT,
      DefaultEvents.EDIT,
      DefaultEvents.APPROVE,
      DefaultEvents.REJECT,
      FinancialAidEvents.ADDITIONALDOCUMENTSREQUIRED,
    ]) {
      const helper = new ApplicationTemplateHelper(
        createApplication(target),
        FinancialAidTemplate,
      )
      expect(() => helper.changeState({ type } as never)).toThrow(
        `${type} is invalid for state ${target}`,
      )
    }
  })

  it.each(decisions)(
    '%s state is read-only for the applicant and the spouse, with status %s',
    (_, target, status) => {
      const meta = states[target].meta
      expect(meta?.status).toBe(status)
      expect(meta?.lifecycle).toMatchObject({
        shouldBeListed: true,
        shouldBePruned: true,
      })

      const roles = meta?.roles ?? []
      expect(roles.map((role) => role.id).sort()).toEqual(
        [Roles.APPLICANT, Roles.SPOUSE].sort(),
      )
      for (const role of roles) {
        expect(role.formLoader).toBeDefined()
        expect(role.actions).toBeUndefined()
        expect(role.write).toBeUndefined()
      }
    },
  )
})

describe('rejection reason (Veita)', () => {
  const schema = dataSchema.partial()

  it('accepts a reason with or without English', () => {
    expect(
      schema.safeParse({ rejection: { message: { is: 'Tekjur yfir mörkum' } } })
        .success,
    ).toBe(true)
    expect(
      schema.safeParse({
        rejection: {
          message: { is: 'Tekjur yfir mörkum', en: 'Income too high' },
        },
      }).success,
    ).toBe(true)
  })

  it('requires an Icelandic reason', () => {
    expect(
      schema.safeParse({ rejection: { message: { is: '', en: 'Reason' } } })
        .success,
    ).toBe(false)
    expect(
      schema.safeParse({ rejection: { message: { en: 'Reason' } } }).success,
    ).toBe(false)
  })

  it('shows the reason in the viewer language, falling back to Icelandic', () => {
    const answers = {
      rejection: { message: { is: 'Ástæða.\nTakk', en: 'Reason.' } },
    }
    expect(getRejectionMessage(answers, 'en')).toBe('Reason.')
    expect(getRejectionMessage(answers, 'is')).toBe('Ástæða.\n\nTakk')
    expect(
      getRejectionMessage({ rejection: { message: { is: 'Ástæða' } } }, 'en'),
    ).toBe('Ástæða')
    expect(getRejectionMessage({}, 'is')).toBe('')
  })

  it.each([
    ['2026-12-07T12:00:00Z', 11],
    ['2026-01-31T23:59:59Z', 0],
  ])('an application created %s is for month %i', (created, month) => {
    expect(getAppliedMonthIndex({ created: new Date(created) })).toBe(month)
  })
})

describe('rejected screen appeal text (Veita)', () => {
  const withEmail = {
    municipality: { data: { email: 'hafnarfjordur@hafnarfjordur.is' } },
  }

  it('points to the municipality email when there is one', () => {
    const text = getAppealDescription(withEmail as never)
    expect(text).toMatchObject({
      id: 'fa.application:section.rejectionMessage.appealDescription#markdown',
      values: { email: 'hafnarfjordur@hafnarfjordur.is' },
    })
  })

  it.each([
    ['empty', { municipality: { data: { email: '' } } }],
    ['missing', { municipality: { data: {} } }],
    ['no municipality data', {}],
  ])('drops the email sentence when the email is %s', (_, externalData) => {
    const text = getAppealDescription(externalData as never)
    expect(text.defaultMessage).not.toContain('{email}')
    expect(text.defaultMessage).not.toContain('tölvupósti')
    // The deadlines stay.
    expect(text.defaultMessage).toContain('fjögurra vikna')
    expect(text.defaultMessage).toContain('þriggja mánaða')
  })
})
