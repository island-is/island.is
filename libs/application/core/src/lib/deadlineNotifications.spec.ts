import {
  Application,
  ApplicationStatus,
  ApplicationTypes,
} from '@island.is/application/types'
import { resolveDeadlineNotifications } from './scheduledNotificationUtils'

describe('deadline notification configuration', () => {
  const deadline = new Date('2026-06-08T20:30:00.000Z')
  const application: Application = {
    id: 'app-id',
    applicant: 'applicant-id',
    assignees: [],
    applicantActors: [],
    state: 'draft',
    typeId: ApplicationTypes.SECONDARY_SCHOOL,
    status: ApplicationStatus.DRAFT,
    created: new Date(),
    modified: new Date(),
    answers: {},
    externalData: {},
  }

  beforeEach(() => {
    jest.useFakeTimers()
    jest.setSystemTime(new Date('2026-06-01T12:00:00.000Z'))
  })
  afterEach(() => jest.useRealTimers())

  it('preserves the absolute deadline time and deduplicates offsets', () => {
    const schedules = resolveDeadlineNotifications(application, {
      resolveDeadline: () => deadline,
      daysBefore: [1, 1, 2],
    })
    expect(schedules).toMatchObject([
      {
        template: 'HNIPP.AS.PERIOD.ENDING.REMINDER',
        date: new Date('2026-06-07T20:30:00.000Z'),
        deadlineKey: '2026-06-08T20:30:00.000Z:1',
      },
      {
        template: 'HNIPP.AS.PERIOD.ENDING.REMINDER',
        date: new Date('2026-06-06T20:30:00.000Z'),
        deadlineKey: '2026-06-08T20:30:00.000Z:2',
      },
    ])
  })

  it('supports a deadline that becomes known from answers', () => {
    const config = {
      resolveDeadline: () =>
        application.answers.deadline ? deadline : undefined,
      daysBefore: [1],
    }
    expect(resolveDeadlineNotifications(application, config)).toEqual([])
    application.answers.deadline = deadline.toISOString()
    expect(resolveDeadlineNotifications(application, config)).toHaveLength(1)
    delete application.answers.deadline
  })

  it.each([-1, 0.5, NaN, Infinity])('rejects invalid offset %s', (offset) => {
    expect(() =>
      resolveDeadlineNotifications(application, {
        resolveDeadline: () => deadline,
        daysBefore: [offset],
      }),
    ).toThrow('non-negative whole days')
  })

  it('rejects an invalid deadline', () => {
    expect(() =>
      resolveDeadlineNotifications(application, {
        resolveDeadline: () => new Date('invalid'),
        daysBefore: [1],
      }),
    ).toThrow('invalid date')
  })

  it('retains due schedules for reconciliation until the deadline', () => {
    jest.setSystemTime(new Date('2026-06-08T12:00:00.000Z'))
    const config = { resolveDeadline: () => deadline, daysBefore: [1] }
    expect(resolveDeadlineNotifications(application, config)).toEqual([])
    expect(
      resolveDeadlineNotifications(application, config, true),
    ).toHaveLength(1)
    jest.setSystemTime(deadline)
    expect(resolveDeadlineNotifications(application, config, true)).toEqual([])
  })
})
