/**
 * @jest-environment jsdom
 */
import { render, screen, within } from '@testing-library/react'
import { ReactNode } from 'react'
import { EducationPaths } from '../../lib/paths'
import { EducationQuickLinks } from './EducationQuickLinks'

jest.mock('@island.is/localization', () => ({
  useLocale: () => ({
    formatMessage: (message: { defaultMessage: string }) =>
      message.defaultMessage,
  }),
}))

jest.mock('@island.is/island-ui/core', () => ({
  Box: ({
    children,
    component: Component = 'div',
    'aria-label': label,
  }: {
    children?: ReactNode
    component?: 'div' | 'nav'
    'aria-label'?: string
  }) => <Component aria-label={label}>{children}</Component>,
  Inline: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  Tag: ({ children }: { children?: ReactNode }) => <span>{children}</span>,
}))

jest.mock('@island.is/portals/my-pages/core', () => ({
  LinkResolver: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}))

describe('EducationQuickLinks', () => {
  it('links to each school level page in a labelled navigation', () => {
    render(<EducationQuickLinks />)

    const nav = screen.getByRole('navigation', { name: 'Flýtileiðir' })
    const links = within(nav).getAllByRole('link')

    expect(
      links.map((link) => [link.textContent, link.getAttribute('href')]),
    ).toEqual([
      ['Námsmat', EducationPaths.EducationAssessment],
      ['Prófskírteini', EducationPaths.EducationFramhskoliGraduationOverview],
      ['Háskólanám', EducationPaths.EducationHaskoliGraduation],
    ])
  })
})
