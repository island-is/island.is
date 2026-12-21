import { createIntl, createIntlCache } from 'react-intl'
import { applicationMessages } from './messages'

describe('new year overnight stay label', () => {
  const intl = createIntl({ locale: 'is' }, createIntlCache())

  it.each([2026, 2027])(
    'uses the reporting year %i and the following year',
    (year) => {
      expect(
        intl.formatMessage(applicationMessages.newYearsEveLabel, {
          year,
          nextYear: year + 1,
        }),
      ).toBe(
        `Gestur gisti nóttina frá 31. desember ${year} til 1. janúar ${
          year + 1
        }`,
      )
    },
  )
})
