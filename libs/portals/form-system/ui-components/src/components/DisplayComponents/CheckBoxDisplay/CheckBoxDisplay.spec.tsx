import { FormSystemField } from '@island.is/api/schema'
import { render, screen, within } from '@testing-library/react'
import { ReactNode } from 'react'
import { CheckBoxDisplay } from './CheckBoxDisplay'

let mockLang = 'is'

jest.mock('@island.is/localization', () => ({
  useLocale: () => ({ lang: mockLang }),
}))

jest.mock('@island.is/island-ui/core', () => ({
  Box: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  Text: ({ children }: { children: ReactNode }) => <span>{children}</span>,
}))

it.each([
  { lang: 'is', hasSavedValues: true },
  { lang: 'is', hasSavedValues: false },
  { lang: 'en', hasSavedValues: true },
  { lang: 'en', hasSavedValues: false },
])(
  'displays every configured checkbox with its own answer ($lang, saved: $hasSavedValues)',
  ({ lang, hasSavedValues }) => {
    mockLang = lang
    const item: FormSystemField = {
      id: 'notifications',
      screenId: 'screen',
      fieldType: 'CHECKBOX',
      name: { is: 'Tilkynningar', en: 'Notifications' },
      fieldSettings: { isCheckboxGroup: true },
      list: [
        { id: 'email', label: { is: 'Tölvupóstur', en: 'Email' } },
        null,
        { id: 'sms', label: { is: 'SMS', en: 'SMS' } },
        { id: 'push', label: { is: 'Ýtitilkynning', en: 'Push' } },
      ],
      values: hasSavedValues
        ? [
            { json: { checkboxValue: true } },
            { json: { checkboxValue: false } },
          ]
        : [],
    }
    render(<CheckBoxDisplay item={item} valueIndex={0} />)
    const labels =
      lang === 'is'
        ? ['Tölvupóstur', 'SMS', 'Ýtitilkynning']
        : ['Email', 'SMS', 'Push']
    labels.forEach((label, index) => {
      const row = screen.getByText(label).parentElement
      if (!row) throw new Error('Missing checkbox summary row')
      const selected = hasSavedValues && index === 0
      const answer =
        lang === 'is'
          ? selected
            ? 'Valið'
            : 'Ekki valið'
          : selected
          ? 'Checked'
          : 'Unchecked'
      expect(within(row).getByText(answer)).toBeTruthy()
    })
  },
)

it('preserves the selected answer row for a single or populated checkbox', () => {
  mockLang = 'is'
  render(
    <CheckBoxDisplay
      item={{
        id: 'single',
        name: { is: 'Samþykki' },
        values: [
          { json: { checkboxValue: false } },
          { json: { checkboxValue: true } },
        ],
      }}
      valueIndex={1}
      requiredMissing
    />,
  )
  expect(screen.getByText('Samþykki')).toBeTruthy()
  expect(screen.getByText('Valið')).toBeTruthy()
  expect(screen.getByText('*')).toBeTruthy()
  expect(screen.queryByText('Ekki valið')).toBeNull()
})
