import { MockedProvider } from '@apollo/client/testing'
import { DirectorateOfEqualitySubmissionStatus as Status } from '@island.is/api/schema'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

import { messages } from '../../lib/messages'
import ReportDetail from './ReportDetail'
import { useDirectorateOfEqualityReportQuery } from './ReportDetail.generated'

jest.mock('@island.is/localization', () => ({
  ...jest.requireActual('@island.is/localization'),
  useNamespaces: jest.fn(),
  useLocale: () => ({
    lang: 'is',
    formatMessage: (message: string | { defaultMessage: string }) =>
      typeof message === 'string' ? message : message.defaultMessage,
  }),
}))
jest.mock('./ReportDetail.generated', () => ({
  useDirectorateOfEqualityReportQuery: jest.fn(),
}))

const renderReport = (status: Status) => {
  ;(useDirectorateOfEqualityReportQuery as jest.Mock).mockReturnValue({
    data: {
      directorateOfEqualityReport: {
        id: 'partner:abc',
        status,
        companies: [],
        improvementPlan: [],
      },
    },
    loading: false,
  })
  render(
    <MockedProvider>
      <MemoryRouter>
        <ReportDetail />
      </MemoryRouter>
    </MockedProvider>,
  )
}

const warning = messages.improvementPlanMissingMessage.defaultMessage

describe('ReportDetail', () => {
  it('warns that a postponed report is missing its improvement plan', () => {
    renderReport(Status.POSTPONED)
    expect(screen.getByText(warning)).toBeTruthy()
  })

  it('shows no warning for a report in review', () => {
    renderReport(Status.IN_REVIEW)
    expect(screen.getByText(messages.resultsTitle.defaultMessage)).toBeTruthy()
    expect(screen.queryByText(warning)).toBeNull()
  })
})
