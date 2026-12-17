import { ApplicationTemplateHelper } from '@island.is/application/core'
import {
  Application,
  ApplicationStatus,
  ApplicationTypes,
  DefaultEvents,
  ExternalData,
} from '@island.is/application/types'
import { States } from '../shared/constants'
import UnemploymentBenefitsTemplate from './UnemploymentBenefitsTemplate'

const buildApplication = (
  state: string,
  externalData: ExternalData = {},
): Application => ({
  id: '12345',
  assignees: [],
  applicant: '0000000000',
  typeId: ApplicationTypes.UNEMPLOYMENT_BENEFITS,
  created: new Date(),
  modified: new Date(),
  status: ApplicationStatus.IN_PROGRESS,
  applicantActors: [],
  answers: {},
  state,
  externalData,
})

const withFlag = (
  hasApplicationInLast4Weeks: boolean,
  sameMonthApplicantId: string | null = 'abc',
): ExternalData => ({
  unemploymentApplication: {
    data: { hasApplicationInLast4Weeks, sameMonthApplicantId },
    date: new Date(),
    status: 'success',
  },
})

const send = (
  application: Application,
  type: DefaultEvents.SUBMIT | DefaultEvents.ABORT,
) =>
  new ApplicationTemplateHelper(
    application,
    UnemploymentBenefitsTemplate,
  ).changeState({ type })

describe('UnemploymentBenefitsTemplate', () => {
  it('sends flagged applicants to the same-month message', () => {
    const [hasChanged, newState] = send(
      buildApplication(States.PREREQUISITES, withFlag(true)),
      DefaultEvents.SUBMIT,
    )

    expect(hasChanged).toBe(true)
    expect(newState).toBe(States.SAME_MONTH_CHECK)
  })

  it('sends everyone else to the draft as before', () => {
    expect(
      send(
        buildApplication(States.PREREQUISITES, withFlag(false)),
        DefaultEvents.SUBMIT,
      )[1],
    ).toBe(States.DRAFT)
    expect(
      send(buildApplication(States.PREREQUISITES), DefaultEvents.SUBMIT)[1],
    ).toBe(States.DRAFT)
  })

  it('sends flagged applicants without an applicant id to the draft', () => {
    expect(
      send(
        buildApplication(States.PREREQUISITES, withFlag(true, null)),
        DefaultEvents.SUBMIT,
      )[1],
    ).toBe(States.DRAFT)
    expect(
      send(
        buildApplication(States.PREREQUISITES, withFlag(true, '')),
        DefaultEvents.SUBMIT,
      )[1],
    ).toBe(States.DRAFT)
  })

  it('confirming ends in the same-month confirmed state', () => {
    expect(
      send(
        buildApplication(States.SAME_MONTH_CHECK, withFlag(true)),
        DefaultEvents.SUBMIT,
      )[1],
    ).toBe(States.SAME_MONTH_CONFIRMED)
  })

  it('cancelling closes the application', () => {
    expect(
      send(
        buildApplication(States.SAME_MONTH_CHECK, withFlag(true)),
        DefaultEvents.ABORT,
      )[1],
    ).toBe(States.SAME_MONTH_CANCELLED)
  })

  it('a cancelled application cannot continue to the draft', () => {
    const application = buildApplication(
      States.SAME_MONTH_CANCELLED,
      withFlag(true),
    )

    expect(() => send(application, DefaultEvents.SUBMIT)).toThrow(
      'SUBMIT is invalid for state sameMonthCancelled',
    )
    expect(() => send(application, DefaultEvents.ABORT)).toThrow(
      'ABORT is invalid for state sameMonthCancelled',
    )
  })

  it('runs the notification on entering the confirmed state', () => {
    const helper = new ApplicationTemplateHelper(
      buildApplication(States.SAME_MONTH_CONFIRMED, withFlag(true)),
      UnemploymentBenefitsTemplate,
    )

    expect(
      helper.getOnEntryStateAPIAction(States.SAME_MONTH_CONFIRMED),
    ).toMatchObject({ action: 'sendSameMonthNotification' })
  })
})
