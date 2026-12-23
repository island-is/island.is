import { createApplication } from '@island.is/application/testing'
import { buildSubmissionPayload, getSubmissionIssue } from './submission'
import { getDateRangeKey } from './visits'

describe('submission', () => {
  it('submits the active advertisement choice explicitly', () => {
    const activeAdvertisement = createApplication({
      answers: {
        noActiveAdvertisement: [],
        advertisements: [],
      },
    })
    const noActiveAdvertisement = createApplication({
      answers: {
        noActiveAdvertisement: ['true'],
        advertisements: [],
      },
    })

    expect(
      buildSubmissionPayload(activeAdvertisement).hasActiveAdvertisement,
    ).toBe(true)
    expect(
      buildSubmissionPayload(noActiveAdvertisement).hasActiveAdvertisement,
    ).toBe(false)
  })

  it('sends visits on consecutive days as separate date ranges', () => {
    const firstVisit = { from: '2026-07-01', to: '2026-07-03' }
    const secondVisit = { from: '2026-07-04', to: '2026-07-06' }
    const application = createApplication({
      answers: {
        year: '2026',
        homeLodgingId: 'HG-00004822',
        visits: [firstVisit, secondVisit],
        pricing: {
          method: 'perVisit',
          monthlyAmounts: {},
          perVisitAmounts: {
            [getDateRangeKey(firstVisit)]: '20000',
            [getDateRangeKey(secondVisit)]: '0',
          },
        },
      },
    })

    expect(buildSubmissionPayload(application).nights).toEqual([
      {
        month: 7,
        dateRanges: [
          { ...firstVisit, amount: 20000 },
          { ...secondVisit, amount: 0 },
        ],
        numberOfNights: 4,
        rentalIncome: 20000,
      },
    ])
  })

  it('maps per-visit amounts to separate ranges in the same month', () => {
    const firstVisit = { from: '2026-08-01', to: '2026-08-02' }
    const secondVisit = { from: '2026-08-10', to: '2026-08-11' }
    const application = createApplication({
      answers: {
        year: '2026',
        homeLodgingId: 'HG-00004822',
        visits: [firstVisit, secondVisit],
        pricing: {
          method: 'perVisit',
          monthlyAmounts: {},
          perVisitAmounts: {
            [getDateRangeKey(firstVisit)]: '100.000 kr.',
            [getDateRangeKey(secondVisit)]: '150.000 kr.',
          },
        },
      },
    })

    expect(buildSubmissionPayload(application).nights).toEqual([
      {
        month: 8,
        dateRanges: [
          { ...firstVisit, amount: 100000 },
          { ...secondVisit, amount: 150000 },
        ],
        numberOfNights: 2,
        rentalIncome: 250000,
      },
    ])
  })

  it('reports no nights when the applicant declared no overnight stays', () => {
    // The calendar and pricing screens are only hidden by `condition`, so an
    // earlier edit can leave dates and amounts behind in the answers.
    const application = createApplication({
      answers: {
        year: '2026',
        homeLodgingId: 'HG-00004822',
        noOvernightStays: ['true'],
        visits: [{ from: '2026-08-01', to: '2026-08-02' }],
        pricing: {
          method: 'monthly',
          monthlyAmounts: { month7: '175000' },
          perVisitAmounts: {},
        },
      },
    })

    expect(buildSubmissionPayload(application).nights).toEqual([])
  })

  it('reports the night of 31 December in December', () => {
    const application = createApplication({
      answers: {
        homeLodgingId: 'HG00016707',
        year: '2026',
        visits: [{ from: '2026-12-30', to: '2027-01-01' }],
        pricing: { method: 'monthly', monthlyAmounts: { month11: '40000' } },
        noActiveAdvertisement: ['true'],
      },
    })

    expect(buildSubmissionPayload(application).nights).toEqual([
      {
        month: 12,
        // Sent ending on 31 December; the night of 31 December still counts.
        dateRanges: [{ from: '2026-12-30', to: '2026-12-31' }],
        numberOfNights: 2,
        rentalIncome: 40000,
      },
    ])
  })

  it('sends a one-night stay on 31 December as 31.12 to 31.12', () => {
    const application = createApplication({
      answers: {
        homeLodgingId: 'HG00016707',
        year: '2026',
        visits: [{ from: '2026-12-31', to: '2027-01-01' }],
        pricing: {
          method: 'perVisit',
          perVisitAmounts: { '2026-12-31_2027-01-01': '15000' },
        },
        noActiveAdvertisement: ['true'],
      },
    })

    expect(buildSubmissionPayload(application).nights).toEqual([
      {
        month: 12,
        dateRanges: [{ from: '2026-12-31', to: '2026-12-31', amount: 15000 }],
        numberOfNights: 1,
        rentalIncome: 15000,
      },
    ])
  })

  describe('getSubmissionIssue', () => {
    const answers = (values: Record<string, unknown>) => ({
      year: '2026',
      pricing: {
        method: 'monthly',
        monthlyAmounts: { month6: '1000', month7: '1000', month11: '1000' },
        perVisitAmounts: {},
      },
      ...values,
    })

    it('accepts visits that lie within the reporting year', () => {
      expect(
        getSubmissionIssue(
          answers({ visits: [{ from: '2026-07-30', to: '2026-08-02' }] }),
        ),
      ).toBeUndefined()
    })

    it('allows 1 January of the next year as the last checkout day', () => {
      expect(
        getSubmissionIssue(
          answers({ visits: [{ from: '2026-12-30', to: '2027-01-01' }] }),
        ),
      ).toBeUndefined()
      expect(
        getSubmissionIssue(
          answers({ visits: [{ from: '2026-12-30', to: '2027-01-02' }] }),
        ),
      ).toBe('visitsOutsideYear')
    })

    it('rejects a visit from another year', () => {
      expect(
        getSubmissionIssue(
          answers({
            visits: [
              { from: '2026-07-01', to: '2026-07-02' },
              { from: '2025-06-01', to: '2025-06-02' },
            ],
          }),
        ),
      ).toBe('visitsOutsideYear')
    })

    it('requires an amount for every month or visit with nights', () => {
      const visits = [{ from: '2026-07-30', to: '2026-08-02' }]

      expect(
        getSubmissionIssue(
          answers({
            visits,
            pricing: { method: 'monthly', monthlyAmounts: { month6: '1000' } },
          }),
        ),
      ).toBe('missingAmounts')
      expect(
        getSubmissionIssue(
          answers({
            visits,
            pricing: {
              method: 'monthly',
              monthlyAmounts: { month6: '1000', month7: null },
            },
          }),
        ),
      ).toBe('missingAmounts')
      expect(
        getSubmissionIssue(
          answers({ visits, pricing: { method: 'perVisit' } }),
        ),
      ).toBe('missingAmounts')
      expect(
        getSubmissionIssue(
          answers({
            visits,
            pricing: {
              method: 'perVisit',
              perVisitAmounts: { [getDateRangeKey(visits[0])]: '0' },
            },
          }),
        ),
      ).toBeUndefined()
    })

    it('requires visits unless no overnight stays were declared', () => {
      expect(getSubmissionIssue(answers({ visits: [] }))).toBe('noVisits')
      expect(getSubmissionIssue(answers({}))).toBe('noVisits')
      expect(
        getSubmissionIssue(answers({ visits: [], noOvernightStays: ['true'] })),
      ).toBeUndefined()
    })
  })
})
