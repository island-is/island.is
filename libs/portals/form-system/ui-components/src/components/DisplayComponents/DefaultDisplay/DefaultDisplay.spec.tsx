import { FormSystemField } from '@island.is/api/schema'
import { FieldTypesEnum } from '@island.is/form-system/enums'
import { afterEach, expect, it, jest } from '@jest/globals'
import { render, screen } from '@testing-library/react'
import { ReactNode } from 'react'
import { DefaultDisplay } from './DefaultDisplay'

let mockLang = 'is'

jest.mock('@island.is/localization', () => ({
  useLocale: () => ({ lang: mockLang, formatMessage: () => '' }),
}))

afterEach(() => {
  mockLang = 'is'
})

jest.mock('@island.is/island-ui/core', () => ({
  Box: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  Text: ({ children }: { children: ReactNode }) => <span>{children}</span>,
}))

const item: FormSystemField = {
  id: 'amount',
  screenId: 'screen',
  name: { is: 'Amount' },
  isRequired: false,
}

it.each(
  [FieldTypesEnum.ISK_NUMBERBOX, FieldTypesEnum.ISK_SUMBOX].flatMap(
    (fieldType) =>
      [
        { value: '1.234', expected: '1.234 kr.' },
        { value: '0', expected: '0 kr.' },
        { value: 0, expected: '0 kr.' },
        { value: '', expected: '' },
        { value: null, expected: '' },
        { value: undefined, expected: '' },
      ].map((testCase) => ({ fieldType, ...testCase })),
  ),
)(
  'formats $fieldType value $value as "$expected"',
  ({ fieldType, value, expected }) => {
    const { container } = render(
      <DefaultDisplay
        item={{ ...item, fieldType, values: [{ json: { iskNumber: value } }] }}
        valueIndex={0}
      />,
    )

    expect(container.textContent).toBe(`Amount${expected}`)
  },
)

it('formats the selected multiset entry', () => {
  render(
    <DefaultDisplay
      item={{
        ...item,
        fieldType: FieldTypesEnum.ISK_SUMBOX,
        values: [
          { json: { iskNumber: '1.000' } },
          { json: { iskNumber: '2.000' } },
        ],
      }}
      valueIndex={1}
    />,
  )

  expect(screen.getByText('2.000 kr.')).toBeTruthy()
})

it.each([
  { locale: 'is', number: 3.14, formatted: '3,14' },
  { locale: 'en', number: 3.14, formatted: '3.14' },
  { locale: 'is', number: 1234567, formatted: '1234567' },
  { locale: 'is', number: -1234.56789, formatted: '-1234,56789' },
  { locale: 'en', number: -1234.56789, formatted: '-1234.56789' },
])(
  'displays $number as $formatted in $locale',
  ({ locale, number, formatted }) => {
    mockLang = locale
    render(
      <DefaultDisplay
        item={{
          ...item,
          fieldType: FieldTypesEnum.NUMBERBOX,
          values: [{ json: { number } }],
        }}
        valueIndex={0}
      />,
    )

    expect(screen.getByText(formatted)).toBeTruthy()
  },
)

it('does not expose floating-point artifacts in the preview number formatter', () => {
  const nativeNumberFormat = Intl.NumberFormat
  const nativeToLocaleString = Number.prototype.toLocaleString
  jest.requireActual('@formatjs/intl-numberformat/polyfill-force')
  jest.requireActual('@formatjs/intl-numberformat/locale-data/is')
  try {
    render(
      <>
        {[2.2, 1234.56789].map((number) => (
          <DefaultDisplay
            key={number}
            item={{
              ...item,
              fieldType: FieldTypesEnum.NUMBERBOX,
              values: [{ json: { number } }],
            }}
            valueIndex={0}
          />
        ))}
      </>,
    )
    expect(screen.getByText('2,2')).toBeTruthy()
    expect(screen.getByText('1234,56789')).toBeTruthy()
  } finally {
    Intl.NumberFormat = nativeNumberFormat
    Number.prototype.toLocaleString = nativeToLocaleString
  }
})
