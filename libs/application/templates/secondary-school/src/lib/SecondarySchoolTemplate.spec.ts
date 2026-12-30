import {
  ApplicationTemplateHelper,
  resolveDeadlineNotifications,
} from '@island.is/application/core'
import { createApplication } from '@island.is/application/testing'
import { Application, ApplicationTypes } from '@island.is/application/types'
import { Features } from '@island.is/feature-flags'
import template from './SecondarySchoolTemplate'
import { States } from '../utils'
import { ApplicationType } from '../shared'

const createDraft = (overrides: Partial<Application> = {}): Application =>
  createApplication({
    typeId: ApplicationTypes.SECONDARY_SCHOOL,
    state: States.DRAFT,
    externalData: {
      applicationPeriodInfo: {
        status: 'success',
        date: new Date(),
        data: {
          allowFreshmanApplication: true,
          registrationEndDateFreshman: '2026-06-08T00:00:00.000Z',
          registrationEndDateGeneral: '2026-08-20T00:00:00.000Z',
        },
      },
    },
    ...overrides,
  })

const getNotifications = (application: Application, state = States.DRAFT) => {
  const meta = new ApplicationTemplateHelper(
    application,
    template,
  ).getApplicationStateInformation(state)
  if (meta?.deadlineNotifications) {
    return resolveDeadlineNotifications(application, meta.deadlineNotifications)
  }
  const config = meta?.scheduledNotifications

  return typeof config === 'function' ? config(application) : config
}

describe('secondary school draft reminders', () => {
  beforeEach(() => {
    jest.useFakeTimers()
    jest.setSystemTime(new Date('2026-06-01T12:00:00.000Z'))
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  it.each([
    undefined,
    ApplicationType.FRESHMAN,
    ApplicationType.GENERAL_APPLICATION,
  ])('uses the freshman window for application type %s', (applicationType) => {
    const application = createDraft({
      answers: applicationType
        ? { applicationType: { value: applicationType } }
        : {},
    })

    expect(getNotifications(application)).toEqual([
      {
        template: 'HNIPP.AS.PERIOD.ENDING.REMINDER',
        date: new Date('2026-06-07T23:59:59.999Z'),
        includeApplicationLink: true,
        includeApplicationName: true,
        featureFlag: Features.secondarySchoolScheduledNotifications,
        deadlineKey: '2026-06-08T23:59:59.999Z:1',
        args: [
          { key: 'periodEndDateIs', value: '08.06.2026' },
          { key: 'periodEndDateEn', value: '08/06/2026' },
        ],
      },
    ])
  })

  it('does not use selected program deadlines', () => {
    const application = createDraft({
      answers: {
        selection: [
          {
            firstProgram: {
              registrationEndDate: '2026-08-20T00:00:00.000Z',
            },
          },
        ],
      },
    })

    expect(getNotifications(application)).toMatchObject([
      { date: new Date('2026-06-07T23:59:59.999Z') },
    ])
  })

  it.each<Application['externalData']>([
    {},
    {
      applicationPeriodInfo: {
        status: 'success',
        date: new Date(),
        data: { allowFreshmanApplication: true },
      },
    },
    {
      applicationPeriodInfo: {
        status: 'success',
        date: new Date(),
        data: {
          allowFreshmanApplication: false,
          registrationEndDateFreshman: '2026-06-08',
        },
      },
    },
  ])(
    'does not schedule without an available freshman window: %j',
    (externalData) => {
      expect(getNotifications(createDraft({ externalData }))).toEqual([])
    },
  )

  it('reports an invalid deadline', () => {
    const application = createDraft()
    application.externalData.applicationPeriodInfo.data = {
      allowFreshmanApplication: true,
      registrationEndDateFreshman: 'invalid',
    }

    expect(() => getNotifications(application)).toThrow(
      'Invalid freshman registration end date',
    )
  })

  it.each([
    '2026-06-07T23:59:59.999Z',
    '2026-06-08T00:00:00.000Z',
    '2026-06-09T00:00:00.000Z',
  ])('does not schedule a reminder at or after its send time: %s', (now) => {
    jest.setSystemTime(new Date(now))
    expect(getNotifications(createDraft())).toEqual([])
  })

  it('keeps the seven-day draft lifecycle', () => {
    const meta = new ApplicationTemplateHelper(
      createDraft(),
      template,
    ).getApplicationStateInformation(States.DRAFT)

    expect(meta?.lifecycle).toMatchObject({
      shouldBePruned: true,
      whenToPrune: 7 * 24 * 3600 * 1000,
    })
  })

  it('does not schedule reminders in submitted state', () => {
    expect(getNotifications(createDraft(), States.SUBMITTED)).toBeUndefined()
  })

  it('keeps the existing edit reminders based on selected programs', () => {
    const application = createDraft({
      answers: {
        selection: [
          {
            firstProgram: {
              registrationEndDate: '2026-06-20T00:00:00.000Z',
            },
          },
        ],
      },
    })

    expect(getNotifications(application, States.EDIT)).toMatchObject([
      {
        template: 'HNIPP.AS.PERIOD.ENDING.REMINDER',
        date: new Date('2026-06-13T23:59:59.999Z'),
      },
      {
        template: 'HNIPP.AS.PERIOD.ENDING.REMINDER',
        date: new Date('2026-06-18T23:59:59.999Z'),
      },
    ])
  })
})
