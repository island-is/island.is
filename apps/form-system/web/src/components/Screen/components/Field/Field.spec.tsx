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
  useLocale: () => ({
    lang: 'is',
    formatMessage: (message: string | { defaultMessage: string }) =>
      typeof message === 'string' ? message : message.defaultMessage,
  }),
}))
jest.mock('@island.is/island-ui/core', () => ({
  LinkV2: ({ children, href }: { children: ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
  Box: ({ children, border }: { children: ReactNode; border?: string }) => (
    <div data-border={border}>{children}</div>
  ),
  Text: ({
    children,
    variant,
    color,
  }: {
    children: ReactNode
    variant?: string
    color?: string
  }) =>
    variant === 'h4' ? (
      <h4>{children}</h4>
    ) : (
      <span data-color={color}>{children}</span>
    ),
  Button: ({
    children,
    onClick,
  }: {
    children: ReactNode
    onClick: () => void
  }) => <button onClick={onClick}>{children}</button>,
}))
jest.mock('@island.is/form-system/ui', () => ({
  m: { missingValue: 'Vantar gildi' },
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
    item.isRequired ? <span>Krafist</span> : null,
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
  DefaultDisplay: jest.requireActual(
    '../../../../../../../../libs/portals/form-system/ui-components/src/components/DisplayComponents/DefaultDisplay/DefaultDisplay',
  ).DefaultDisplay,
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

it('renders the populated list-level error below the last option', () => {
  render(
    <Field
      field={{
        id: 'notifications',
        fieldType: FieldTypesEnum.CHECKBOX,
        name: { is: 'Notifications' },
        screenId: 'screen',
        isPartOfMultiset: false,
        isRequired: true,
        fieldSettings: { shouldPopulate: true },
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
  const error = screen.getByText('Krafist')
  expect(screen.getAllByText('Krafist')).toHaveLength(1)
  expect(screen.getByText('SMS').compareDocumentPosition(error) & 4).toBe(4)
})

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

it('marks answered required fields in black and keeps missing stars red', () => {
  const field = {
    ...mixedField,
    isRequired: true,
    values: [{ json: { text: 'Answer' } }],
  }
  const { rerender } = render(<Display field={field} />)
  expect(screen.getByText('*').getAttribute('data-color')).toBe('black')
  rerender(<Display field={{ ...field, values: [] }} requiredMissing />)
  expect(screen.getByText('*').getAttribute('data-color')).toBe('red600')
  rerender(<Display field={{ ...field, isRequired: false }} />)
  expect(screen.queryByText('*')).toBeNull()
})

it('marks a required checkbox list once, not each optional choice', () => {
  render(
    <Display
      field={{
        ...mixedField,
        fieldType: FieldTypesEnum.CHECKBOX,
        isRequired: true,
        fieldSettings: { isCheckboxGroup: true },
        list: [
          { id: 'email', label: { is: 'Email' } },
          { id: 'sms', label: { is: 'SMS' } },
        ],
        values: [{ json: { checkboxValue: true } }],
      }}
    />,
  )
  const star = screen.getByText('*')
  expect(star.getAttribute('data-color')).toBe('black')
  expect(screen.getByRole('heading').contains(star)).toBe(true)
})

it('keeps checkbox information outside the answer borders and flags the missing option', () => {
  render(
    <Display
      requiredMissing
      field={{
        ...mixedField,
        screenId: 'screen',
        isRequired: false,
        isPartOfMultiset: false,
        fieldType: FieldTypesEnum.CHECKBOX,
        name: { is: 'Notifications' },
        informationText: { is: 'Choose notifications' },
        fieldSettings: { isCheckboxGroup: true },
        list: [
          { id: 'email', label: { is: 'Email' }, subLabel: { is: 'Inbox' } },
          { id: 'sms', label: { is: 'SMS' }, isRequired: true },
        ],
        values: [{ json: { checkboxValue: true } }],
      }}
    />,
  )
  expect(
    screen.getByText('Choose notifications').closest('[data-border]'),
  ).toBeNull()
  expect(screen.getByText('Notifications').closest('[data-border]')).toBeNull()
  const email = screen.getByText('Email').closest('[data-border]')
  const sms = screen.getByText('SMS').closest('[data-border]')
  expect(email?.textContent).toContain('Inbox')
  expect(email?.textContent).toContain('Hakað við')
  expect(sms?.textContent).toContain('Ekki hakað við')
  expect(sms?.contains(screen.getByText('Vantar gildi'))).toBe(true)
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

it('renders a message link as text instead of a button on the summary', () => {
  render(
    <Display
      field={{
        ...mixedField,
        fieldType: FieldTypesEnum.MESSAGE,
        fieldSettings: {
          hasLink: true,
          url: 'example.is',
          buttonText: { is: 'Lesa meira' },
        },
      }}
    />,
  )
  expect(
    screen.getByRole('link', { name: 'Lesa meira' }).getAttribute('href'),
  ).toBe('https://example.is')
  expect(screen.queryByRole('button')).toBeNull()
})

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
