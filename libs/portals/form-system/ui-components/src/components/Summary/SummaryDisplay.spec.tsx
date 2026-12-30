import { FormSystemField } from '@island.is/api/schema'
import { FieldTypesEnum } from '@island.is/form-system/enums'
import { render, screen } from '@testing-library/react'
import { ReactNode } from 'react'
import { SummaryDisplay as Display } from './SummaryDisplay'

jest.mock('@island.is/localization', () => ({
  useLocale: () => ({
    lang: 'is',
    formatMessage: (message: string | { defaultMessage: string }) =>
      typeof message === 'string' ? message : message.defaultMessage,
  }),
}))
jest.mock('@island.is/island-ui/core', () => ({
  Icon: () => null,
  Stack: ({ children }: { children: ReactNode }) => <div>{children}</div>,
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

it('displays every populated value even when a sibling omits metadata', () => {
  render(<Display field={mixedField} />)
  expect(screen.getByText('Populated answer')).toBeTruthy()
  expect(screen.getByText('Answer without metadata')).toBeTruthy()
})

it('lists every registration participant with its status', () => {
  render(
    <Display
      field={{
        id: 'registration',
        fieldType: FieldTypesEnum.REGISTRATION,
        name: { is: 'Námskeið' },
        values: [1, 2].map((index) => ({
          id: `participant-${index}`,
          json: {
            nationalId: `010130000${index}`,
            name: `Þátttakandi ${index}`,
            status: index === 1 ? 'REGISTERED' : 'WAITING_LIST',
          },
        })),
      }}
    />,
  )
  expect(screen.getByText('Þátttakandi 1')).toBeTruthy()
  expect(screen.getByText('Þátttakandi 2')).toBeTruthy()
  expect(screen.getByText('Skráð')).toBeTruthy()
  expect(screen.getByText('Á biðlista')).toBeTruthy()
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
        name: { is: '[Notifications](https://example.is/preferences)' },
        informationText: { is: 'Choose notifications' },
        fieldSettings: { isCheckboxGroup: true },
        list: [
          {
            id: 'email',
            label: { is: '[Email](https://example.is/email)' },
            subLabel: { is: '[Inbox](https://example.is/inbox)' },
          },
          { id: 'sms', label: { is: 'SMS' }, isRequired: true },
        ],
        values: [{ json: { checkboxValue: true } }],
      }}
    />,
  )
  expect(
    screen.getByText('Choose notifications').closest('[data-border]'),
  ).toBeNull()
  for (const [name, path] of [
    ['Notifications', 'preferences'],
    ['Email', 'email'],
    ['Inbox', 'inbox'],
  ]) {
    expect(screen.getByRole('link', { name }).getAttribute('href')).toBe(
      `https://example.is/${path}`,
    )
  }
  expect(
    screen
      .getByRole('link', { name: 'Notifications' })
      .closest('[data-border]'),
  ).toBeNull()
  const email = screen.getByText('Email').closest('[data-border]')
  const sms = screen.getByText('SMS').closest('[data-border]')
  expect(email?.textContent).toContain('Inbox')
  expect(email?.textContent).toContain('Hakað við')
  expect(sms?.textContent).toContain('Ekki hakað við')
  expect(sms?.contains(screen.getByText('Vantar gildi'))).toBe(true)
})

it('renders the configured checkbox heading once and provider captions literally', () => {
  const label = '<em>Email</em> [terms](https://example.is/terms)'
  const subLabel = '[Details](https://example.is/details)'
  render(
    <Display
      field={{
        ...mixedField,
        fieldType: FieldTypesEnum.CHECKBOX,
        name: { is: '[Notifications](https://example.is/preferences)' },
        fieldSettings: { isCheckboxGroup: true },
        values: [
          {
            id: 'email-answer',
            json: { checkboxValue: true },
            displayMetadata: {
              label: { is: label },
              subLabel: { is: subLabel },
            },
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
  expect(screen.getAllByRole('link')).toEqual([
    screen.getByRole('link', { name: 'Notifications' }),
  ])
  expect(screen.getByText(label)).toBeTruthy()
  expect(screen.getByText(subLabel)).toBeTruthy()
})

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

it('validates populated rows by their own index when a row check is given', () => {
  render(
    <Display
      requiredMissing
      isRowMissing={(index) => index === 0}
      field={{
        ...mixedField,
        isRequired: true,
        values: [
          { json: { text: 'Missing' }, displayMetadata: {} },
          { json: { text: 'Valid' }, displayMetadata: {} },
        ],
      }}
    />,
  )
  expect(screen.getAllByText('Vantar gildi')).toHaveLength(1)
})
