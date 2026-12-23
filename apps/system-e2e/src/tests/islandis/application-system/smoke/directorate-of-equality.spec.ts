import { expect, test } from '@playwright/test'
import { messages as equalityReportMessages } from '@island.is/application/templates/directorate-of-equality/equality-report'
import { messages as salaryReportMessages } from '@island.is/application/templates/directorate-of-equality/salary-report'
import { disableI18n, mockQGL } from '../../../../support/disablers'
import { label } from '../../../../support/i18n'
import { session } from '../../../../support/session'
import { urls } from '../../../../support/urls'

test.use({ baseURL: urls.islandisBaseUrl })

const applications = [
  {
    name: 'Equality report',
    homeUrl: '/umsoknir/jafnrettisstofa-jafnrettisaaetlun',
    section: equalityReportMessages.prerequisites.section,
  },
  {
    name: 'Salary report',
    homeUrl: '/umsoknir/jafnrettisstofa-skyrslugjof',
    section: salaryReportMessages.prerequisites.section,
  },
]

test.describe('Directorate of Equality applications', () => {
  for (const { name, homeUrl, section } of applications) {
    test(`${name} should open as a company`, async ({ browser }) => {
      const context = await session({
        browser,
        homeUrl,
        phoneNumber: '0102399',
        idsLoginOn: true,
      })
      const page = await context.newPage()
      await disableI18n(page)
      // With no earlier applications the overview goes straight to a new one
      await mockQGL(page, 'ApplicationSystemCards', [], {
        responseKey: 'ApplicationSystemCard',
      })

      await page.goto(homeUrl)
      await page.getByRole('button', { name: '65° ARTIC' }).click()

      // Stops at the first screen, so nothing is sent to the institution
      await expect(
        page.getByRole('heading', { name: label(section.title) }),
      ).toBeVisible()
      await expect(page.getByTestId('agree-to-data-providers')).toBeVisible()

      await context.close()
    })
  }
})
