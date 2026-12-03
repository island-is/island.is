import { FormSystemField } from '@island.is/api/schema'
import { FieldTypesEnum } from '@island.is/form-system/enums'
import { render, screen } from '@testing-library/react'
import { ReactNode } from 'react'
import { Field } from './Field'

jest.mock('../../../../context/ApplicationProvider', () => ({
  useApplicationContext: () => ({}),
}))
jest.mock('react-hook-form', () => ({ useFormContext: () => ({}) }))
jest.mock('@island.is/localization', () => ({
  useLocale: () => ({ lang: 'is' }),
}))
jest.mock('@island.is/island-ui/core', () => ({
  Box: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  Text: ({ children }: { children: ReactNode }) => <span>{children}</span>,
}))
jest.mock('@island.is/form-system/ui', () => ({
  FieldTypesEnum: jest.requireActual('@island.is/form-system/enums')
    .FieldTypesEnum,
  FieldInformation: ({ item }: { item: FormSystemField }) => (
    <span>{item.informationText?.is}</span>
  ),
  TextInput: () => <input />,
}))

it.each([
  [FieldTypesEnum.MESSAGE, false],
  [FieldTypesEnum.TEXTBOX, true],
] as const)(
  'shows field information for populated %s: %s',
  (fieldType, show) => {
    render(
      <Field
        field={{
          id: 'field',
          screenId: 'screen',
          fieldType,
          name: { is: 'Field name' },
          isRequired: false,
          isPartOfMultiset: false,
          informationText: { is: 'Field information' },
          values: [{ json: { text: 'Populated text' }, displayMetadata: {} }],
        }}
      />,
    )

    expect(Boolean(screen.queryByText('Field information'))).toBe(show)
    if (fieldType === FieldTypesEnum.MESSAGE) {
      expect(screen.getByText('Populated text')).toBeTruthy()
    }
  },
)
