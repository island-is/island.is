import { FormSystemField } from '@island.is/api/schema'
import { FieldTypesEnum } from '@island.is/form-system/enums'
import { fireEvent, render, screen } from '@testing-library/react'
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
  Button: ({
    children,
    onClick,
  }: {
    children: ReactNode
    onClick: () => void
  }) => <button onClick={onClick}>{children}</button>,
}))
jest.mock('@island.is/form-system/ui', () => ({
  FieldTypesEnum: jest.requireActual('@island.is/form-system/enums')
    .FieldTypesEnum,
  FieldInformation: ({ item }: { item: FormSystemField }) => (
    <span>{item.informationText?.is}</span>
  ),
  TextInput: () => <input />,
  MessageWithLink: jest.requireActual(
    '../../../../../../../../libs/portals/form-system/ui-components/src/components/FieldComponents/MessageWithLink/MessageWithLink',
  ).MessageWithLink,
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

it.each([true, false, undefined])(
  'shows the URL button beneath a populated message only when hasLink is enabled: %s',
  (hasLink) => {
    render(
      <Field
        field={{
          id: 'message',
          fieldType: FieldTypesEnum.MESSAGE,
          name: { is: 'Message name' },
          informationText: { is: 'Configured message' },
          fieldSettings: {
            hasLink,
            url: 'http://example.is',
            buttonText: { is: 'Open link' },
          },
          values: [
            {
              json: { text: 'Populated text' },
              displayMetadata: { label: { is: 'Populated label' } },
            },
          ],
        }}
      />,
    )

    expect(screen.getByText('Populated label')).toBeTruthy()
    const message = screen.getByText('Populated text')
    expect(screen.queryByText('Configured message')).toBeNull()
    const button = screen.queryByRole('button', { name: 'Open link' })
    expect(Boolean(button)).toBe(hasLink === true)
    if (button) {
      expect(
        message.compareDocumentPosition(button) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy()
      const open = jest.spyOn(window, 'open').mockImplementation(() => null)
      try {
        fireEvent.click(button)
        expect(open).toHaveBeenCalledWith('https://example.is', '_blank')
      } finally {
        open.mockRestore()
      }
    }
  },
)
