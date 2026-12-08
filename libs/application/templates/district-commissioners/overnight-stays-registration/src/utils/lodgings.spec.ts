import {
  getHomeLodgingsForYear,
  getReportingYears,
  getSelectedHomeLodging,
} from './lodgings'
import { HomeLodging } from '../lib/types'

const lodging = (id: string, years: HomeLodging['years']): HomeLodging => ({
  id,
  years,
  address: 'Example address',
  postalCode: '101 Reykjavík',
  apartmentNumber: '01',
  guests: 2,
  rooms: 1,
})

describe('lodgings', () => {
  it('only selects a lodging that must report for the selected year', () => {
    const registration = lodging('HG00004822', [
      { year: 2026, returned: false },
      { year: 2024, returned: true },
    ])
    const externalData = {
      homeLodgings: {
        data: [registration],
        date: new Date(),
        status: 'success' as const,
      },
    }

    expect(
      getSelectedHomeLodging(
        { homeLodgingId: registration.id, year: '2026' },
        externalData,
      ),
    ).toEqual(registration)
    expect(
      getSelectedHomeLodging(
        { homeLodgingId: registration.id, year: '2025' },
        externalData,
      ),
    ).toBeUndefined()
    expect(
      getSelectedHomeLodging(
        { homeLodgingId: 'HG00000000', year: '2026' },
        externalData,
      ),
    ).toBeUndefined()
  })

  it('derives the reporting years from every lodging, newest first', () => {
    const lodgings = [
      lodging('HG1', [
        { year: 2024, returned: false },
        { year: 2023, returned: true },
      ]),
      lodging('HG2', [
        { year: 2025, returned: false },
        { year: 2024, returned: true },
        { year: 2023, returned: true },
      ]),
    ]

    expect(getReportingYears(lodgings)).toEqual([
      { year: 2025, allReturned: false },
      { year: 2024, allReturned: false },
      { year: 2023, allReturned: true },
    ])
    expect(getReportingYears([])).toEqual([])
  })

  it('lists the lodgings that must report for a year with their status', () => {
    const first = lodging('HG1', [{ year: 2024, returned: false }])
    const second = lodging('HG2', [
      { year: 2025, returned: false },
      { year: 2024, returned: true },
    ])

    expect(getHomeLodgingsForYear([first, second], 2024)).toEqual([
      { lodging: first, returned: false },
      { lodging: second, returned: true },
    ])
    expect(getHomeLodgingsForYear([first, second], 2025)).toEqual([
      { lodging: second, returned: false },
    ])
    expect(getHomeLodgingsForYear([first, second], 2026)).toEqual([])
  })
})
