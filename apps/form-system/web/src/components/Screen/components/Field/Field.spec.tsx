import {
  FormSystemField,
  FormSystemPopulationOption,
} from '@island.is/api/schema'
import { FieldTypesEnum } from '@island.is/form-system/enums'
import { fireEvent, render, screen } from '@testing-library/react'
import { ReactNode } from 'react'
import { Field } from './Field'

jest.mock('../../../../context/ApplicationProvider', () => ({
  useApplicationContext: () => ({
    state: {
      populatedOptions: { radio: [{ json: { value: 'Supplied option' } }] },
    },
  }),
}))
jest.mock('react-hook-form', () => ({ useFormContext: () => ({}) }))
jest.mock(
  '../../../../../../../../libs/portals/form-system/ui-components/src/lib/renderInformationText.css',
  () => ({}),
)
jest.mock('@island.is/localization', () => ({
  useLocale: () => ({
    lang: 'is',
    formatMessage: (message: string | { defaultMessage: string }) =>
      typeof message === 'string' ? message : message.defaultMessage,
  }),
}))
jest.mock('@island.is/island-ui/core', () => ({
  Icon: ({ icon }: { icon: string }) =>
    icon === 'open' ? <svg aria-hidden="true" data-testid="icon-open" /> : null,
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

it('shows an open icon at the end of an information text link', () => {
  render(
    <Field
      field={{
        id: 'field',
        fieldType: FieldTypesEnum.TEXTBOX,
        informationText: { is: 'See [the instructions](https://example.is).' },
      }}
    />,
  )
  const link = screen.getByRole('link', { name: 'the instructions' })
  expect(link.getAttribute('href')).toBe('https://example.is')
  const underlined = link.querySelector('span')
  expect(underlined?.style.borderBottom).toBe('1px solid currentcolor')
  expect(underlined?.lastElementChild).toBe(screen.getByTestId('icon-open'))
})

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

it('renders a checkbox group once instead of splitting its value rows', () => {
  render(
    <Field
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
})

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
