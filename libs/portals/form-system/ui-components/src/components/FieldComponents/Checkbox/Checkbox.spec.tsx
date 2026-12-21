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
import {
  hasFieldValueError,
  isFieldRequired,
} from '../../../lib/hasFieldValueError'

jest.mock('@island.is/localization', () => ({
  useLocale: () => ({ lang: 'is' }),
}))

it.each([false, true])(
  'opens links independently of checkbox selection (group: %s)',
  async (group) => {
    const user = userEvent.setup()
    const label = {
      is:
        '<strong class="caption">I accept</strong> [<em>the terms</em> &amp; conditions](https://example.is/terms)',
    }
    const subLabel = {
      is:
        'Read <script>hidden</script>[the policy](https://example.is/policy) &lt;now&gt;',
    }
    const item: FormSystemField = {
      id: 'consent',
      fieldType: 'CHECKBOX',
      name: group
        ? { is: 'Consents and [guidance](https://example.is/guidance)' }
        : label,
      fieldSettings: { isCheckboxGroup: group, subLabel },
      list: group ? [{ id: 'terms', label, subLabel }] : undefined,
    }
    const Form = () => {
      const methods = useForm()
      return (
        <IntlProvider locale="is" defaultLocale="is">
          <FormProvider {...methods}>
            <Checkbox item={item} />
          </FormProvider>
        </IntlProvider>
      )
    }
    render(<Form />)
    const checkbox = screen.getByRole('checkbox', {
      name: 'I accept the terms & conditions Read the policy <now>',
    })
    const terms = screen.getByRole('link', {
      name: 'the terms & conditions',
    })
    expect(terms.getAttribute('href')).toBe('https://example.is/terms')
    expect(terms.getAttribute('target')).toBe('_blank')
    expect(
      screen.getByRole('link', { name: 'the policy' }).getAttribute('href'),
    ).toBe('https://example.is/policy')
    if (group) {
      expect(
        screen.getByRole('link', { name: 'guidance' }).getAttribute('href'),
      ).toBe('https://example.is/guidance')
    }

    await user.click(terms)
    expect(checkbox).toHaveProperty('checked', false)
    await user.click(checkbox)
    expect(checkbox).toHaveProperty('checked', true)
  },
)

it('displays provider checkbox captions as literal text', () => {
  const label = '<em>Read</em> [terms](https://example.is/terms)'
  const subLabel = '[details](https://example.is/details) &amp; notices'
  const item: FormSystemField = {
    id: 'consent',
    fieldType: 'CHECKBOX',
    name: { is: 'Consent' },
    values: [
      {
        json: { checkboxValue: false },
        displayMetadata: { label: { is: label }, subLabel: { is: subLabel } },
      },
    ],
  }
  const Form = () => {
    const methods = useForm()
    return (
      <IntlProvider locale="is">
        <FormProvider {...methods}>
          <Checkbox item={populatedItemField(item, 0)} />
        </FormProvider>
      </IntlProvider>
    )
  }
  render(<Form />)
  expect(screen.queryByRole('link')).toBeNull()
  expect(screen.getByText(label)).toBeTruthy()
  expect(screen.getByText(subLabel)).toBeTruthy()
  expect(
    screen.getByRole('checkbox', { name: `${label} ${subLabel}` }),
  ).toBeTruthy()
})

it.each([
  [false, false],
  [false, true],
  [true, false],
  [true, true],
])(
  'requires every marked option (field required: %s, populated: %s)',
  async (isRequired, populated) => {
    const user = userEvent.setup()
    const onSubmit = jest.fn()
    const options = [
      { id: 'a', label: { is: 'Terms' }, isRequired: true },
      { id: 'b', label: { is: 'Newsletter' }, isRequired: false },
      { id: 'c', label: { is: 'Privacy' }, isRequired: true },
    ]
    const item: FormSystemField = {
      id: 'consents',
      fieldType: 'CHECKBOX',
      screenId: 'screen',
      isPartOfMultiset: false,
      name: { is: 'Consents' },
      isRequired,
      fieldSettings: { isCheckboxGroup: !populated, shouldPopulate: populated },
      list: populated ? undefined : options,
      values: options.map(({ label, isRequired }) => ({
        json: { checkboxValue: false },
        displayMetadata: populated ? { label, isRequired } : undefined,
      })),
    }
    const Form = () => {
      const methods = useForm({ mode: 'onChange' })
      return (
        <IntlProvider locale="is" defaultLocale="is">
          <FormProvider {...methods}>
            <form onSubmit={methods.handleSubmit(onSubmit)}>
              {populated ? (
                <>
                  <FieldInformation item={item} informationOnly showName />
                  {options.map(({ id }, index) => (
                    <Checkbox
                      key={id}
                      item={populatedItemField(item, index)}
                      valueIndex={index}
                    />
                  ))}
                  <CheckboxListError item={item} />
                </>
              ) : (
                <Checkbox item={item} />
              )}
              <button type="submit">Continue</button>
            </form>
          </FormProvider>
        </IntlProvider>
      )
    }
    render(<Form />)
    expect(isFieldRequired(item)).toBe(true)
    expect(screen.getAllByText('*')).toHaveLength(2)
    const terms = screen.getByRole('checkbox', { name: /^Terms/ })
    const privacy = screen.getByRole('checkbox', { name: /^Privacy/ })
    const optional = screen.getByRole('checkbox', { name: 'Newsletter' })
    const submit = screen.getByRole('button')
    await user.click(terms)
    const message = m.checkboxRequiredOptions.defaultMessage
    expect(screen.queryByText(message)).toBeNull()
    expect(privacy.getAttribute('aria-invalid')).toBeNull()
    await user.click(submit)
    expect(await screen.findByText(message)).toBeTruthy()
    expect(onSubmit).not.toHaveBeenCalled()
    expect(privacy.getAttribute('aria-invalid')).toBe('true')
    expect(terms.getAttribute('aria-invalid')).toBeNull()
    expect(optional.getAttribute('aria-invalid')).toBeNull()
    const values = item.values?.map((value, index) => ({
      ...value,
      json: { checkboxValue: index === 0 },
    }))
    expect(hasFieldValueError({ ...item, values })).toBe(true)
    await user.click(privacy)
    await waitFor(() => expect(screen.queryByText(message)).toBeNull())
    await user.click(privacy)
    expect(screen.queryByText(message)).toBeNull()
    await user.click(privacy)
    await user.click(submit)
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(
      hasFieldValueError({
        ...item,
        values: values?.map((value, index) => ({
          ...value,
          json: { checkboxValue: index !== 1 },
        })),
      }),
    ).toBe(false)
  },
)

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

it('validates static checkbox requirements and positions stars', async () => {
  const user = userEvent.setup()
  const requiredMessage = m.checkboxRequireAtLeastOne.defaultMessage
  const item: FormSystemField = {
    id: 'required-group',
    fieldType: 'CHECKBOX',
    name: { is: 'Notifications' },
    isRequired: true,
    screenId: 'screen',
    isPartOfMultiset: false,
    fieldSettings: { isCheckboxGroup: true },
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
  expect(heading.textContent?.includes('*')).toBe(true)
  expect(
    screen
      .getAllByText('*')
      .filter((star) => !star.closest('[aria-hidden="true"]')),
  ).toHaveLength(1)
  const email = screen.getByRole('checkbox', { name: /^Email/ })
  const sms = screen.getByRole('checkbox', { name: /^SMS/ })
  await user.click(screen.getByRole('button', { name: 'Continue' }))
  const initialErrors = await screen.findAllByText(requiredMessage)
  expect(initialErrors).toHaveLength(1)
  expect(sms.compareDocumentPosition(initialErrors[0]) & 4).toBe(4)
  expect(email.getAttribute('aria-describedby')).toBe(initialErrors[0].id)
  expect(sms.getAttribute('aria-describedby')).toBe(initialErrors[0].id)
  await user.click(email)
  expect(screen.queryByText(requiredMessage)).toBeNull()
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
  ).toBe(false)
  await user.click(sms)
  await waitFor(() => expect(screen.queryByText(requiredMessage)).toBeNull())
  await user.click(email)
  expect(screen.queryByText(requiredMessage)).toBeNull()
})

it('validates populated checkbox requirements across all rows', async () => {
  const user = userEvent.setup()
  const requiredMessage = m.checkboxRequireAtLeastOne.defaultMessage
  const onSubmit = jest.fn()
  const item: FormSystemField = {
    id: 'populated-required',
    fieldType: 'CHECKBOX',
    name: { is: 'Notifications' },
    isRequired: true,
    screenId: 'screen',
    isPartOfMultiset: false,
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
  ).toBe(true)
  expect(screen.getAllByText('*')).toHaveLength(1)
  await user.click(screen.getByRole('button', { name: 'Continue' }))
  const initialErrors = await screen.findAllByText(requiredMessage)
  expect(initialErrors).toHaveLength(1)
  const email = screen.getByRole('checkbox', { name: 'Email' })
  const sms = screen.getByRole('checkbox', { name: 'SMS' })
  expect(sms.compareDocumentPosition(initialErrors[0]) & 4).toBe(4)
  expect(email.getAttribute('aria-describedby')).toBe(initialErrors[0].id)
  expect(sms.getAttribute('aria-describedby')).toBe(initialErrors[0].id)
  await user.click(screen.getByRole('checkbox', { name: 'Email' }))
  await user.click(screen.getByRole('button', { name: 'Continue' }))
  await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
  expect(screen.queryByText(requiredMessage)).toBeNull()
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
  ).toBe(false)
  await user.click(screen.getByRole('checkbox', { name: 'SMS' }))
  await user.click(screen.getByRole('button', { name: 'Continue' }))
  await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(2))
  await user.click(screen.getByRole('checkbox', { name: 'Email' }))
  await user.click(screen.getByRole('button', { name: 'Continue' }))
  await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(3))
})

it('shows an error for an empty required checkbox group', async () => {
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
    await screen.findAllByText(m.checkboxRequireAtLeastOne.defaultMessage),
  ).toHaveLength(1)
})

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
  [[], true],
  [[false, false], true],
  [[false, true], false],
  [[true, true], false],
] as const)(
  'validates checkbox row selections (selected: %j)',
  (selected, expected) => {
    expect(
      hasFieldValueError({
        id: 'field',
        fieldType: 'CHECKBOX',
        name: {},
        screenId: 'screen',
        isRequired: true,
        isPartOfMultiset: false,
        fieldSettings: { shouldPopulate: true },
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
