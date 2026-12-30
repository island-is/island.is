import { MockedProvider } from '@apollo/client/testing'
import {
  DirectorateOfEqualitySubmissionChannel as Channel,
  DirectorateOfEqualitySubmissionStatus as Status,
  DirectorateOfEqualitySubmissionType as Type,
} from '@island.is/api/schema'
import { m as coreMessages } from '@island.is/portals/my-pages/core'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

import { SubmissionsList } from './SubmissionsList'
import { useDirectorateOfEqualitySubmissionsQuery } from './SubmissionsList.generated'

jest.mock('@island.is/localization', () => ({
  ...jest.requireActual('@island.is/localization'),
  useNamespaces: jest.fn(),
  useLocale: () => ({
    lang: 'is',
    formatMessage: (message: string | { defaultMessage: string }) =>
      typeof message === 'string' ? message : message.defaultMessage,
  }),
}))
jest.mock('@island.is/portals/core', () => ({
  ...jest.requireActual('@island.is/portals/core'),
  useRoutes: () => [],
}))
jest.mock('./SubmissionsList.generated', () => ({
  useDirectorateOfEqualitySubmissionsQuery: jest.fn(),
}))

const renderList = (id: string, submittedVia: Channel) => {
  ;(useDirectorateOfEqualitySubmissionsQuery as jest.Mock).mockReturnValue({
    data: {
      directorateOfEqualitySubmissions: {
        items: [
          {
            id,
            type: Type.SALARY_REPORT,
            status: Status.POSTPONED,
            submittedVia,
          },
        ],
      },
    },
    loading: false,
  })
  render(
    <MockedProvider>
      <MemoryRouter>
        <SubmissionsList type={Type.SALARY_REPORT} hasAccess />
      </MemoryRouter>
    </MockedProvider>,
  )
}

describe('SubmissionsList', () => {
  it('links a postponed island.is report to its application', () => {
    renderList('application-id', Channel.ISLAND_IS)
    expect(screen.getByText('Opna umsókn')).toBeTruthy()
    expect(document.querySelector('a')?.getAttribute('href')).toContain(
      '/umsoknir/jafnrettisstofa-skyrslugjof/application-id',
    )
  })

  it('links a postponed service provider report to the report detail', () => {
    renderList('partner:abc', Channel.SERVICE_PROVIDER)
    expect(screen.getByText(coreMessages.view.defaultMessage)).toBeTruthy()
    expect(screen.queryByText('Opna umsókn')).toBeNull()
    expect(document.querySelector('a')?.getAttribute('href')).toContain(
      encodeURIComponent('partner:abc'),
    )
  })
})
