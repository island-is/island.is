import {
  FormSystemField,
  FormSystemPopulationOption,
} from '@island.is/api/schema'
import { FieldTypesEnum } from '@island.is/form-system/enums'
import { fireEvent, render, screen } from '@testing-library/react'
import { ReactNode } from 'react'
import { Field } from './Field'
import { Display } from '../Display/Display'

jest.mock('../../../../context/ApplicationProvider', () => ({
  useApplicationContext: () => ({
    state: {
      populatedOptions: { radio: [{ json: { value: 'Supplied option' } }] },
    },
  }),
}))
jest.mock('react-hook-form', () => ({ useFormContext: () => ({}) }))
jest.mock('@island.is/localization', () => ({
  useLocale: () => ({ lang: 'is' }),
}))
jest.mock('@island.is/island-ui/core', () => ({
  Box: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  Text: ({ children, variant }: { children: ReactNode; variant?: string }) =>
    variant === 'h4' ? <h4>{children}</h4> : <span>{children}</span>,
  Button: ({
    children,
    onClick,
  }: {
    children: ReactNode
    onClick: () => void
  }) => <button onClick={onClick}>{children}</button>,
}))
jest.mock('@island.is/form-system/ui', () => ({
  populatedItemField: jest.requireActual(
    '../../../../../../../../libs/portals/form-system/ui-components/src/lib/populatedItemField',
  ).populatedItemField,
  FieldTypesEnum: jest.requireActual('@island.is/form-system/enums')
    .FieldTypesEnum,
  FieldInformation: jest.requireActual(
    '../../../../../../../../libs/portals/form-system/ui-components/src/components/FieldInformation/FieldInformation',
  ).FieldInformation,
  Checkbox: ({ item }: { item: FormSystemField }) => (
    <span>{item.name.is}</span>
  ),
  CheckboxListError: ({ item }: { item: FormSystemField }) =>
    item.isRequired && !item.fieldSettings?.requireAllCheckboxes ? (
      <span>Krafist</span>
    ) : null,
  CheckBoxDisplay: ({ item }: { item: FormSystemField }) => (
    <span>{item.name.is}</span>
  ),
  Radio: ({
    item,
    state,
  }: {
    item: FormSystemField
    state?: { populatedOptions?: Record<string, FormSystemPopulationOption[]> }
  }) => <span>{state?.populatedOptions?.[item.id]?.[0]?.json?.value}</span>,
  TextInput: ({
    item,
    valueIndex = 0,
  }: {
    item: FormSystemField
    valueIndex?: number
  }) => (
    <input
      aria-label={item.name?.is ?? ''}
      defaultValue={item.values?.[valueIndex]?.json?.text ?? ''}
    />
  ),
  DefaultDisplay: ({
    item,
    valueIndex = 0,
  }: {
    item: FormSystemField
    valueIndex?: number
  }) => <span>{item.values?.[valueIndex]?.json?.text}</span>,
  MessageWithLink: jest.requireActual(
    '../../../../../../../../libs/portals/form-system/ui-components/src/components/FieldComponents/MessageWithLink/MessageWithLink',
  ).MessageWithLink,
}))

const mixedField: FormSystemField = {
  id: 'mixed-field',
  fieldType: FieldTypesEnum.TEXTBOX,
  name: { is: 'Field label' },
  values: [
    {
      id: 'populated',
      json: { text: 'Populated answer' },
      displayMetadata: { label: { is: 'Provider label' } },
    },
    null,
    { id: 'ordinary', json: { text: 'Answer without metadata' } },
  ],
}

it('passes transient population options to radio fields', () => {
  render(
    <Field field={{ id: 'radio', fieldType: FieldTypesEnum.RADIO_BUTTONS }} />,
  )
  expect(screen.getByText('Supplied option')).toBeTruthy()
})

it('renders a single field heading above populated checkbox labels', () => {
  render(
    <Field
      field={{
        id: 'notifications',
        fieldType: FieldTypesEnum.CHECKBOX,
        name: { is: 'Notifications' },
        fieldSettings: { shouldPopulate: true },
        values: [
          {
            json: { checkboxValue: false },
            displayMetadata: { label: { is: 'Email' } },
          },
          {
            json: { checkboxValue: true },
            displayMetadata: { label: { is: 'SMS' } },
          },
        ],
      }}
    />,
  )
  const heading = screen.getByRole('heading', {
    name: 'Notifications',
    level: 4,
  })
  expect(screen.getAllByText('Notifications')).toHaveLength(1)
  for (const label of ['Email', 'SMS']) {
    expect(heading.compareDocumentPosition(screen.getByText(label)) & 4).toBe(4)
  }
})

it.each([false, true])(
  'renders the populated list-level error only in at-least-one mode (all: %s)',
  (requireAllCheckboxes) => {
    render(
      <Field
        field={{
          id: 'notifications',
          fieldType: FieldTypesEnum.CHECKBOX,
          name: { is: 'Notifications' },
          screenId: 'screen',
          isPartOfMultiset: false,
          isRequired: true,
          fieldSettings: { shouldPopulate: true, requireAllCheckboxes },
          values: [
            {
              json: { checkboxValue: false },
              displayMetadata: { label: { is: 'Email' } },
            },
            {
              json: { checkboxValue: false },
              displayMetadata: { label: { is: 'SMS' } },
            },
          ],
        }}
      />,
    )
    if (requireAllCheckboxes) expect(screen.queryByText('Krafist')).toBeNull()
    else {
      const error = screen.getByText('Krafist')
      expect(screen.getAllByText('Krafist')).toHaveLength(1)
      expect(screen.getByText('SMS').compareDocumentPosition(error) & 4).toBe(4)
    }
  },
)

it('renders metadata-less values alongside populated inputs using the field label', () => {
  render(<Field field={mixedField} />)
  expect(screen.getByDisplayValue('Populated answer')).toBeTruthy()
  expect(screen.queryByRole('heading')).toBeNull()
  expect(screen.getByRole('textbox', { name: 'Field label' })).toBe(
    screen.getByDisplayValue('Answer without metadata'),
  )
})

it('displays every populated value even when a sibling omits metadata', () => {
  render(<Display field={mixedField} />)
  expect(screen.getByText('Populated answer')).toBeTruthy()
  expect(screen.getByText('Answer without metadata')).toBeTruthy()
})

it.each([Field, Display])(
  'renders a checkbox group once instead of splitting its value rows',
  (Component) => {
    render(
      <Component
        field={{
          ...mixedField,
          fieldType: FieldTypesEnum.CHECKBOX,
          name: { is: 'Notifications' },
          fieldSettings: { isCheckboxGroup: true },
          values: [
            {
              id: 'email-answer',
              json: { checkboxValue: true },
              displayMetadata: { label: { is: 'Email' } },
            },
            {
              id: 'sms-answer',
              json: { checkboxValue: false },
              displayMetadata: { label: { is: 'SMS' } },
            },
          ],
        }}
      />,
    )
    expect(screen.getAllByText('Notifications')).toHaveLength(1)
  },
)

it.each([
  [0, 'Populated answer', 'Answer without metadata'],
  [2, 'Answer without metadata', 'Populated answer'],
] as const)(
  'renders only multiset value %s, including values without metadata',
  (valueIndex, selected, other) => {
    render(
      <Field
        field={mixedField}
        valueIndex={valueIndex}
        isMultisetItem
        groupNumber={2}
      />,
    )
    expect(screen.getByDisplayValue(selected)).toBeTruthy()
    expect(screen.queryByDisplayValue(other)).toBeNull()
    expect(screen.getAllByRole('textbox')).toHaveLength(1)
    expect(screen.getByText('2.')).toBeTruthy()
  },
)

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
