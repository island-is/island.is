import { BrowserContext, expect, test } from '@playwright/test'
import { m } from '@island.is/portals/my-pages/core/messages'
import { disableI18n } from '../../../../support/disablers'
import { label } from '../../../../support/i18n'
import { switchUser } from '../../../../support/login'
import { session } from '../../../../support/session'
import { icelandicAndNoPopupUrl, urls } from '../../../../support/urls'

const homeUrl = `${urls.islandisBaseUrl}/minarsidur`
test.use({ baseURL: urls.islandisBaseUrl })

test.describe('MS - Directorate of Equality', () => {
  let context: BrowserContext

  test.beforeAll(async ({ browser }) => {
    context = await session({
      browser,
      storageState: 'service-portal-directorate-of-equality.json',
      homeUrl,
      phoneNumber: '0102399',
      idsLoginOn: true,
    })
  })

  test.afterAll(async () => {
    await context.close()
  })

  test('company can open equality plans and reports', async () => {
    const page = await context.newPage()
    await disableI18n(page)
    await page.goto(icelandicAndNoPopupUrl('/minarsidur'))
    await switchUser(page, homeUrl)
    // The company can be listed more than once, e.g. under last used
    await page
      .getByTestId('delegation-option')
      .filter({ hasText: '65° ARTIC' })
      .first()
      .click()
    await page.waitForURL(new RegExp(homeUrl), {
      waitUntil: 'domcontentloaded',
    })

    await page.goto(
      icelandicAndNoPopupUrl('/minarsidur/jafnretti/jafnrettisaaetlanir'),
    )
    await expect(
      page.getByRole('heading', { name: label(m.equalityPlans), exact: true }),
    ).toBeVisible()

    await page.goto(icelandicAndNoPopupUrl('/minarsidur/jafnretti/skyrslur'))
    await expect(
      page.getByRole('heading', {
        name: label(m.equalityReportsList),
        exact: true,
      }),
    ).toBeVisible()
  })
})
