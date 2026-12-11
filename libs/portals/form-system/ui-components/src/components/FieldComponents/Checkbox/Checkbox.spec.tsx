import { FormSystemField } from '@island.is/api/schema'
import '@vanilla-extract/css/disableRuntimeStyles'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { FormProvider, useForm } from 'react-hook-form'
import { IntlProvider } from 'react-intl'
import { m } from '../../../lib/messages'
import { Checkbox, CheckboxListError } from './Checkbox'
import { CheckBoxDisplay } from '../../DisplayComponents/CheckBoxDisplay/CheckBoxDisplay'
import { FieldInformation } from '../../FieldInformation/FieldInformation'
import { populatedItemField } from '../../../lib/populatedItemField'
import { hasFieldValueError } from '../../../lib/hasFieldValueError'

jest.mock('@island.is/localization', () => ({
  useLocale: () => ({ lang: 'is' }),
}))

it('displays every checkbox label and answer from the field list without display metadata', () => {
  render(
    <CheckBoxDisplay
      item={{
        id: 'notifications',
        screenId: 'screen',
        fieldType: 'CHECKBOX',
        name: { is: 'Notifications' },
        isRequired: false,
        isPartOfMultiset: false,
        fieldSettings: { isCheckboxGroup: true },
        list: [
          { id: 'email', label: { is: 'Email' } },
          { id: 'sms', label: { is: 'Text message' } },
        ],
        values: [
          {
            id: 'email-answer',
            order: 0,
            json: { checkboxValue: false, value: 'email-tag' },
          },
          {
            id: 'sms-answer',
            order: 1,
            json: { checkboxValue: true, value: 'sms-tag' },
          },
        ],
      }}
      valueIndex={0}
    />,
  )
  expect(screen.queryByText('Notifications')).toBeNull()
  expect(screen.getByText('Text message')).toBeTruthy()
  expect(screen.getByText('Email')).toBeTruthy()
  expect(screen.getByText('Valið')).toBeTruthy()
  expect(screen.getByText('Ekki valið')).toBeTruthy()
})

it.each([false, true])(
  'renders a named checkbox group and saves multiple selections (saved: %j)',
  async (hasSavedRows) => {
    const user = userEvent.setup()
    const dispatch = jest.fn()
    const item: FormSystemField = {
      id: 'notifications',
      fieldType: 'CHECKBOX',
      name: { is: 'Notifications' },
      isPartOfMultiset: false,
      isRequired: true,
      screenId: 'screen',
      fieldSettings: { isCheckboxGroup: true },
      list: [
        {
          id: 'email',
          value: 'email-tag',
          label: { is: 'Email' },
          isSelected: true,
        },
        {
          id: 'sms',
          value: 'sms-tag',
          label: { is: 'SMS' },
          subLabel: { is: 'Text message' },
        },
      ],
      values: hasSavedRows
        ? [
            {
              id: 'email-answer',
              order: 0,
              json: { checkboxValue: false, value: 'email-tag' },
            },
            {
              id: 'sms-answer',
              order: 1,
              json: { checkboxValue: false, value: 'sms-tag' },
            },
          ]
        : undefined,
    }
    const Form = () => {
      const methods = useForm()
      return (
        <IntlProvider locale="is" defaultLocale="is">
          <FormProvider {...methods}>
            <Checkbox item={item} dispatch={dispatch} />
          </FormProvider>
        </IntlProvider>
      )
    }
    render(<Form />)
    expect(screen.getByRole('group', { name: /^Notifications/ })).toBeTruthy()
    const email = screen.getByRole('checkbox', { name: 'Email' })
    const sms = screen.getByRole('checkbox', { name: /^SMS/ })
    expect(email).toHaveProperty('checked', !hasSavedRows)
    if (!hasSavedRows) {
      expect(dispatch).toHaveBeenCalledWith({
        type: 'SET_FIELD_VALUES',
        payload: {
          id: item.id,
          values: [
            expect.objectContaining({
              order: 0,
              json: { checkboxValue: true, value: 'email-tag' },
            }),
            expect.objectContaining({
              order: 1,
              json: { checkboxValue: false, value: 'sms-tag' },
            }),
          ],
        },
      })
    } else {
      expect(dispatch).not.toHaveBeenCalled()
      await user.click(email)
    }
    const callsBeforeCaptions = dispatch.mock.calls.length
    await user.click(screen.getByText('SMS'))
    await user.click(screen.getByText('Text message'))
    expect(sms).toHaveProperty('checked', false)
    expect(dispatch).toHaveBeenCalledTimes(callsBeforeCaptions)
    sms.focus()
    await user.keyboard(' ')
    expect(email).toHaveProperty('checked', true)
    expect(sms).toHaveProperty('checked', true)
    expect(dispatch).toHaveBeenLastCalledWith({
      type: 'SET_CHECKBOX_VALUE',
      payload: { id: item.id, value: true, valueIndex: 1 },
    })
    await user.click(email)
    await user.click(sms)
    expect(
      await screen.findByText(m.checkboxRequireAtLeastOne.defaultMessage),
    ).toBeTruthy()
    expect(dispatch).toHaveBeenLastCalledWith({
      type: 'SET_CHECKBOX_VALUE',
      payload: { id: item.id, value: false, valueIndex: 1 },
    })
  },
)

it.each([false, true])(
  'validates static checkbox requirements and positions stars (all: %s)',
  async (requireAllCheckboxes) => {
    const user = userEvent.setup()
    const requiredMessage = requireAllCheckboxes
      ? m.required.defaultMessage
      : m.checkboxRequireAtLeastOne.defaultMessage
    const item: FormSystemField = {
      id: 'required-group',
      fieldType: 'CHECKBOX',
      name: { is: 'Notifications' },
      isRequired: true,
      screenId: 'screen',
      isPartOfMultiset: false,
      fieldSettings: { isCheckboxGroup: true, requireAllCheckboxes },
      list: [
        { id: 'email', label: { is: 'Email' } },
        { id: 'sms', label: { is: 'SMS' } },
      ],
      values: [
        { json: { checkboxValue: false } },
        { json: { checkboxValue: false } },
      ],
    }
    const Form = () => {
      const methods = useForm()
      return (
        <IntlProvider locale="is" defaultLocale="is">
          <FormProvider {...methods}>
            <form onSubmit={methods.handleSubmit(jest.fn())}>
              <Checkbox item={item} />
              <button type="submit">Continue</button>
            </form>
          </FormProvider>
        </IntlProvider>
      )
    }
    render(<Form />)
    const heading = screen.getByRole('heading', { name: /^Notifications/ })
    expect(heading.textContent?.includes('*')).toBe(!requireAllCheckboxes)
    expect(
      screen
        .getAllByText('*')
        .filter((star) => !star.closest('[aria-hidden="true"]')),
    ).toHaveLength(requireAllCheckboxes ? 2 : 1)
    const email = screen.getByRole('checkbox', { name: /^Email/ })
    const sms = screen.getByRole('checkbox', { name: /^SMS/ })
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    const initialErrors = await screen.findAllByText(requiredMessage)
    expect(initialErrors).toHaveLength(requireAllCheckboxes ? 2 : 1)
    if (requireAllCheckboxes) {
      for (const checkbox of [email, sms]) {
        const errorId = checkbox.getAttribute('aria-describedby')
        if (!errorId) throw new Error('Missing checkbox error description')
        const error = document.getElementById(errorId)
        expect(error?.textContent).toBe(requiredMessage)
        if (!error) throw new Error('Missing checkbox error')
        expect(checkbox.compareDocumentPosition(error) & 4).toBe(4)
      }
    } else {
      expect(sms.compareDocumentPosition(initialErrors[0]) & 4).toBe(4)
      expect(email.getAttribute('aria-describedby')).toBe(initialErrors[0].id)
      expect(sms.getAttribute('aria-describedby')).toBe(initialErrors[0].id)
    }
    await user.click(email)
    if (requireAllCheckboxes)
      expect(await screen.findByText(m.required.defaultMessage)).toBeTruthy()
    else expect(screen.queryByText(requiredMessage)).toBeNull()
    expect(
      hasFieldValueError(
        {
          ...item,
          values: [
            { json: { checkboxValue: true } },
            { json: { checkboxValue: false } },
          ],
        },
        1,
      ),
    ).toBe(requireAllCheckboxes)
    await user.click(sms)
    await waitFor(() => expect(screen.queryByText(requiredMessage)).toBeNull())
    await user.click(email)
    if (requireAllCheckboxes)
      expect(await screen.findByText(m.required.defaultMessage)).toBeTruthy()
    else expect(screen.queryByText(requiredMessage)).toBeNull()
  },
)

it.each([false, true])(
  'validates populated checkbox requirements across all rows (all: %s)',
  async (requireAllCheckboxes) => {
    const user = userEvent.setup()
    const requiredMessage = requireAllCheckboxes
      ? m.required.defaultMessage
      : m.checkboxRequireAtLeastOne.defaultMessage
    const onSubmit = jest.fn()
    const item: FormSystemField = {
      id: 'populated-required',
      fieldType: 'CHECKBOX',
      name: { is: 'Notifications' },
      isRequired: true,
      screenId: 'screen',
      isPartOfMultiset: false,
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
    }
    const Form = () => {
      const methods = useForm()
      return (
        <IntlProvider locale="is" defaultLocale="is">
          <FormProvider {...methods}>
            <form onSubmit={methods.handleSubmit(onSubmit)}>
              <FieldInformation item={item} informationOnly showName />
              <Checkbox item={populatedItemField(item, 0)} valueIndex={0} />
              <Checkbox item={populatedItemField(item, 1)} valueIndex={1} />
              <CheckboxListError item={item} />
              <button type="submit">Continue</button>
            </form>
          </FormProvider>
        </IntlProvider>
      )
    }
    render(<Form />)
    expect(
      screen
        .getByRole('heading', { name: /^Notifications/ })
        .textContent?.includes('*'),
    ).toBe(!requireAllCheckboxes)
    expect(screen.getAllByText('*')).toHaveLength(requireAllCheckboxes ? 2 : 1)
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    const initialErrors = await screen.findAllByText(requiredMessage)
    expect(initialErrors).toHaveLength(requireAllCheckboxes ? 2 : 1)
    const email = screen.getByRole('checkbox', { name: 'Email' })
    const sms = screen.getByRole('checkbox', { name: 'SMS' })
    if (requireAllCheckboxes) {
      expect(email.compareDocumentPosition(initialErrors[0]) & 4).toBe(4)
      expect(initialErrors[0].compareDocumentPosition(sms) & 4).toBe(4)
      expect(sms.compareDocumentPosition(initialErrors[1]) & 4).toBe(4)
    } else {
      expect(sms.compareDocumentPosition(initialErrors[0]) & 4).toBe(4)
      expect(email.getAttribute('aria-describedby')).toBe(initialErrors[0].id)
      expect(sms.getAttribute('aria-describedby')).toBe(initialErrors[0].id)
    }
    await user.click(screen.getByRole('checkbox', { name: 'Email' }))
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    if (requireAllCheckboxes) {
      expect(await screen.findByText(m.required.defaultMessage)).toBeTruthy()
      expect(onSubmit).not.toHaveBeenCalled()
    } else {
      await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
      expect(screen.queryByText(requiredMessage)).toBeNull()
    }
    expect(
      hasFieldValueError(
        {
          ...item,
          values: [
            { json: { checkboxValue: true } },
            { json: { checkboxValue: false } },
          ],
        },
        1,
      ),
    ).toBe(requireAllCheckboxes)
    await user.click(screen.getByRole('checkbox', { name: 'SMS' }))
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledTimes(requireAllCheckboxes ? 1 : 2),
    )
    await user.click(screen.getByRole('checkbox', { name: 'Email' }))
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    if (requireAllCheckboxes)
      expect(await screen.findByText(m.required.defaultMessage)).toBeTruthy()
    else await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(3))
  },
)

it.each([false, true])(
  'only validates changed all-required options until Continue (populated: %s)',
  async (shouldPopulate) => {
    const user = userEvent.setup()
    const item: FormSystemField = {
      id: 'required-options',
      fieldType: 'CHECKBOX',
      name: { is: 'Notifications' },
      isRequired: true,
      screenId: 'screen',
      isPartOfMultiset: false,
      fieldSettings: {
        isCheckboxGroup: !shouldPopulate,
        shouldPopulate,
        requireAllCheckboxes: true,
      },
      list: [
        { id: 'email', label: { is: 'Email' } },
        { id: 'sms', label: { is: 'SMS' } },
      ],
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
    }
    const Form = () => {
      const methods = useForm({ mode: 'onChange' })
      return (
        <IntlProvider locale="is" defaultLocale="is">
          <FormProvider {...methods}>
            {shouldPopulate ? (
              <>
                <Checkbox item={populatedItemField(item, 0)} valueIndex={0} />
                <Checkbox item={populatedItemField(item, 1)} valueIndex={1} />
              </>
            ) : (
              <Checkbox item={item} />
            )}
            <button type="button" onClick={() => methods.trigger()}>
              Continue
            </button>
          </FormProvider>
        </IntlProvider>
      )
    }
    render(<Form />)
    const email = screen.getByRole('checkbox', { name: /^Email/ })
    const sms = screen.getByRole('checkbox', { name: /^SMS/ })
    await user.click(email)
    expect(screen.queryByText(m.required.defaultMessage)).toBeNull()
    await user.click(email)
    expect(await screen.findAllByText(m.required.defaultMessage)).toHaveLength(
      1,
    )
    expect(email.getAttribute('aria-invalid')).toBe('true')
    expect(sms.getAttribute('aria-describedby')).toBeNull()
    await user.click(email)
    await waitFor(() =>
      expect(screen.queryByText(m.required.defaultMessage)).toBeNull(),
    )
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    expect(await screen.findAllByText(m.required.defaultMessage)).toHaveLength(
      1,
    )
    expect(sms.getAttribute('aria-invalid')).toBe('true')
    await user.click(email)
    expect(await screen.findAllByText(m.required.defaultMessage)).toHaveLength(
      2,
    )
    await user.click(email)
    expect(await screen.findAllByText(m.required.defaultMessage)).toHaveLength(
      1,
    )
    await user.click(sms)
    await waitFor(() =>
      expect(screen.queryByText(m.required.defaultMessage)).toBeNull(),
    )
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    expect(screen.queryByText(m.required.defaultMessage)).toBeNull()
  },
)

it.each([false, true])(
  'shows an error for an empty required checkbox group (all: %s)',
  async (requireAllCheckboxes) => {
    const user = userEvent.setup()
    const Form = () => {
      const methods = useForm()
      return (
        <IntlProvider locale="is" defaultLocale="is">
          <FormProvider {...methods}>
            <form onSubmit={methods.handleSubmit(jest.fn())}>
              <Checkbox
                item={{
                  id: 'empty-group',
                  fieldType: 'CHECKBOX',
                  name: { is: 'Empty group' },
                  screenId: 'screen',
                  isRequired: true,
                  isPartOfMultiset: false,
                  fieldSettings: {
                    isCheckboxGroup: true,
                    requireAllCheckboxes,
                  },
                  list: [],
                  values: [],
                }}
              />
              <button type="submit">Continue</button>
            </form>
          </FormProvider>
        </IntlProvider>
      )
    }
    render(<Form />)
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    expect(
      await screen.findAllByText(
        requireAllCheckboxes
          ? m.required.defaultMessage
          : m.checkboxRequireAtLeastOne.defaultMessage,
      ),
    ).toHaveLength(1)
  },
)

it('places the at-least-one required star on information when a checkbox group has no name', () => {
  const item: FormSystemField = {
    id: 'unnamed-group',
    fieldType: 'CHECKBOX',
    name: { is: ' ' },
    informationText: { is: 'Choose a notification' },
    isRequired: true,
    isPartOfMultiset: false,
    screenId: 'screen',
    fieldSettings: { isCheckboxGroup: true },
    list: [{ id: 'email', label: { is: 'Email' } }],
    values: [{ json: { checkboxValue: false } }],
  }
  const Form = () => {
    const methods = useForm()
    return (
      <IntlProvider locale="is" defaultLocale="is">
        <FormProvider {...methods}>
          <FieldInformation item={item} />
          <Checkbox item={item} />
        </FormProvider>
      </IntlProvider>
    )
  }
  render(<Form />)
  expect(screen.queryByRole('heading')).toBeNull()
  expect(
    screen.getByRole('group', { name: 'Choose a notification *' }),
  ).toBeTruthy()
  expect(screen.getAllByText('*')).toHaveLength(1)
  expect(screen.getByRole('checkbox', { name: 'Email' })).toBeTruthy()
})

it.each([
  [false, [], true],
  [true, [], true],
  [false, [false, false], true],
  [true, [false, false], true],
  [false, [false, true], false],
  [true, [false, true], true],
  [false, [true, true], false],
  [true, [true, true], false],
] as const)(
  'validates checkbox row selections (all: %s, selected: %j)',
  (requireAllCheckboxes, selected, expected) => {
    expect(
      hasFieldValueError({
        id: 'field',
        fieldType: 'CHECKBOX',
        name: {},
        screenId: 'screen',
        isRequired: true,
        isPartOfMultiset: false,
        fieldSettings: { shouldPopulate: true, requireAllCheckboxes },
        values: selected.map((checkboxValue) => ({ json: { checkboxValue } })),
      }),
    ).toBe(expected)
  },
)

it.each([
  [false, false],
  [false, true],
  [true, false],
  [true, true],
])(
  'only toggles from the square or keyboard (large: %s, checked: %s)',
  async (isLarge, checked) => {
    const user = userEvent.setup()
    const dispatch = jest.fn()
    const onSubmit = jest.fn((event: React.FormEvent) => event.preventDefault())
    const item: FormSystemField = {
      id: 'checkbox',
      fieldType: 'CHECKBOX',
      name: { is: 'Accept conditions' },
      isPartOfMultiset: false,
      isRequired: true,
      screenId: 'screen',
      fieldSettings: {
        isLarge,
        subLabel: { is: 'Additional conditions' },
      },
      tooltip: { is: 'Checkbox help' },
      values: [{ json: { checkboxValue: checked } }],
    }
    const Form = () => {
      const methods = useForm()
      return (
        <IntlProvider locale="is" defaultLocale="is">
          <FormProvider {...methods}>
            <form onSubmit={onSubmit}>
              <Checkbox item={item} dispatch={dispatch} />
            </form>
          </FormProvider>
        </IntlProvider>
      )
    }
    render(<Form />)
    const checkbox = screen.getByRole('checkbox', {
      name: 'Accept conditions Additional conditions',
    })
    const help = screen.getByRole('button')

    await user.click(help)
    await screen.findByRole('tooltip')
    expect(checkbox).toHaveProperty('checked', checked)
    expect(dispatch).not.toHaveBeenCalled()
    expect(onSubmit).not.toHaveBeenCalled()

    await user.keyboard('{Enter} ')
    expect(checkbox).toHaveProperty('checked', checked)
    expect(dispatch).not.toHaveBeenCalled()
    expect(onSubmit).not.toHaveBeenCalled()

    await user.unhover(help)
    await user.tab()
    await waitFor(() => expect(screen.queryByRole('tooltip')).toBeNull())
    expect(checkbox).toHaveProperty('checked', checked)
    expect(dispatch).not.toHaveBeenCalled()

    const caption = screen.getAllByText('Accept conditions')[0]
    await user.click(caption)
    expect(checkbox).toHaveProperty('checked', checked)
    expect(dispatch).not.toHaveBeenCalled()
    await user.click(screen.getByText('Additional conditions'))
    expect(checkbox).toHaveProperty('checked', checked)
    const container = caption.parentElement?.parentElement
    if (!container) throw new Error('Missing checkbox container')
    await user.click(container)
    expect(checkbox).toHaveProperty('checked', checked)
    expect(dispatch).not.toHaveBeenCalled()

    const square = checkbox.closest('div')?.querySelector('label')
    if (!square) throw new Error('Missing checkbox square')
    fireEvent.click(square)
    await waitFor(() => expect(checkbox).toHaveProperty('checked', !checked))
    expect(dispatch).toHaveBeenCalledWith({
      type: 'SET_CHECKBOX_VALUE',
      payload: { id: item.id, value: !checked, valueIndex: 0 },
    })

    checkbox.focus()
    await user.keyboard(' ')
    expect(checkbox).toHaveProperty('checked', checked)
    if (!checked) {
      const error = await screen.findByText(m.required.defaultMessage)
      expect(checkbox.getAttribute('aria-invalid')).toBe('true')
      expect(checkbox.getAttribute('aria-describedby')).toBe(error.id)
    }
  },
)
