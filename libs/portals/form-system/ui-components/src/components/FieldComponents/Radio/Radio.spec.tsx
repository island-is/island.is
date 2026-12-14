import {
  FormSystemField,
  FormSystemPopulationOption,
} from '@island.is/api/schema'
import '@vanilla-extract/css/disableRuntimeStyles'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { FormProvider, useForm } from 'react-hook-form'
import { IntlProvider } from 'react-intl'
import { Radio } from './Radio'
import { m } from '../../../lib/messages'
import * as styles from './Radio.css'
import { hasFieldValueError } from '../../../lib/hasFieldValueError'

jest.mock('@island.is/localization', () => ({
  useLocale: () => ({
    lang: 'is',
    formatMessage: (message: { defaultMessage: string }) =>
      message.defaultMessage,
  }),
}))

const populationOptions: FormSystemPopulationOption[] = [
  { json: { value: 'first', label: { is: 'Same label' } }, isSelected: true },
  { json: { value: 'second', label: { is: 'Same label' } } },
]

const populationField: FormSystemField = {
  id: 'radio',
  fieldType: 'RADIO_BUTTONS',
  name: { is: 'Choose an option' },
  fieldSettings: { shouldPopulate: true },
  list: [
    {
      id: 'configured',
      value: 'configured',
      label: { is: 'Configured option' },
      isSelected: true,
    },
  ],
  values: [{ json: {} }],
}

it.each([
  { json: { value: 'first', label: { en: 'First' } }, missing: false },
  { json: { value: 'not-in-current-options' }, missing: false },
  { json: { value: '', label: { is: 'Display only' } }, missing: true },
])(
  'validates a populated radio answer by identifier: $json',
  ({ json, missing }) => {
    expect(
      hasFieldValueError({
        ...populationField,
        isRequired: true,
        values: [{ json }],
      }),
    ).toBe(missing)
  },
)

const renderPopulationRadio = async (
  item = populationField,
  options?: FormSystemPopulationOption[],
) => {
  const dispatch = jest.fn()
  const Form = ({
    item,
    options,
  }: {
    item: FormSystemField
    options?: FormSystemPopulationOption[]
  }) => {
    const methods = useForm()
    return (
      <IntlProvider locale="is" defaultLocale="is">
        <FormProvider {...methods}>
          <Radio
            item={item}
            dispatch={dispatch}
            state={{
              populatedOptions: options ? { [item.id]: options } : undefined,
            }}
          />
          <button type="button" onClick={() => methods.trigger(`${item.id}.0`)}>
            Validate
          </button>
        </FormProvider>
      </IntlProvider>
    )
  }
  let result: ReturnType<typeof render> | undefined
  await act(async () => {
    result = render(<Form item={item} options={options} />)
  })
  if (!result) throw new Error('Missing radio render result')
  const rendered = result
  return {
    dispatch,
    rerender: async (
      nextItem: FormSystemField,
      nextOptions?: FormSystemPopulationOption[],
    ) => {
      await act(async () =>
        rendered.rerender(<Form item={nextItem} options={nextOptions} />),
      )
    },
  }
}

it('accepts a required configured radio choice without a backend value', async () => {
  const user = userEvent.setup()
  const label = { is: 'Configured option' }
  const { dispatch } = await renderPopulationRadio({
    ...populationField,
    screenId: 'screen',
    isPartOfMultiset: false,
    isRequired: true,
    fieldSettings: { shouldPopulate: false },
    list: [{ id: 'configured', label }],
  })

  await user.click(screen.getByRole('button', { name: 'Validate' }))
  await screen.findByText(m.required.defaultMessage)
  await user.click(screen.getByRole('radio', { name: label.is }))

  await waitFor(() =>
    expect(screen.queryByText(m.required.defaultMessage)).toBeNull(),
  )
  expect(dispatch).toHaveBeenLastCalledWith({
    type: 'SET_LIST_VALUE',
    payload: { id: 'radio', value: { label, value: undefined }, valueIndex: 0 },
  })
})

it('updates the column layout without resetting the selected radio option', async () => {
  const { rerender } = await renderPopulationRadio(
    populationField,
    populationOptions,
  )
  for (const isSingleColumn of [undefined, true, false]) {
    await rerender(
      {
        ...populationField,
        fieldSettings: { ...populationField.fieldSettings, isSingleColumn },
      },
      populationOptions,
    )
    const radio = screen.getAllByRole('radio')[0]
    expect(
      radio.closest(`.${styles.option[isSingleColumn ? 'single' : 'double']}`),
    ).not.toBeNull()
    expect(radio).toHaveProperty('checked', true)
  }
})

it('applies an arriving population default once and distinguishes equal labels by value', async () => {
  const user = userEvent.setup()
  const { dispatch, rerender } = await renderPopulationRadio()
  expect(screen.getByRole('radio')).toHaveProperty('checked', false)
  expect(dispatch).not.toHaveBeenCalled()
  await rerender(populationField, populationOptions)
  expect(screen.queryByText('Configured option')).toBeNull()
  const [first, second] = screen.getAllByRole('radio')
  expect(first).toHaveProperty('checked', true)
  expect(second).toHaveProperty('checked', false)
  expect(dispatch).toHaveBeenCalledWith({
    type: 'SET_LIST_VALUE',
    payload: {
      id: 'radio',
      value: { label: { is: 'Same label' }, value: 'first' },
      valueIndex: 0,
    },
  })
  await user.click(second)
  expect(first).toHaveProperty('checked', false)
  expect(second).toHaveProperty('checked', true)
  expect(dispatch).toHaveBeenLastCalledWith({
    type: 'SET_LIST_VALUE',
    payload: {
      id: 'radio',
      value: { label: { is: 'Same label' }, value: 'second' },
      valueIndex: 0,
    },
  })
  await rerender(
    { ...populationField, name: { is: 'Updated heading' } },
    populationOptions,
  )
  expect(screen.getAllByRole('radio')[1]).toHaveProperty('checked', true)
})

it('restores saved population selections by identifier rather than their old label', async () => {
  const { dispatch } = await renderPopulationRadio(
    {
      ...populationField,
      values: [{ json: { value: 'second', label: { is: 'Old label' } } }],
    },
    populationOptions,
  )
  const [first, second] = screen.getAllByRole('radio')
  expect(first).toHaveProperty('checked', false)
  expect(second).toHaveProperty('checked', true)
  expect(dispatch).not.toHaveBeenCalled()
})

it.each(
  [
    [],
    populationOptions.map((option) => ({ ...option, isSelected: false })),
  ].map((options) => ({ options })),
)(
  'does not fall back to configured choices or defaults for supplied options %j',
  async ({ options }) => {
    const { dispatch } = await renderPopulationRadio(populationField, options)
    expect(screen.queryByText('Configured option')).toBeNull()
    for (const radio of screen.queryAllByRole('radio')) {
      expect(radio).toHaveProperty('checked', false)
    }
    expect(dispatch).not.toHaveBeenCalled()
  },
)

it('preserves but invalidates a saved selection removed by refreshed population options', async () => {
  const item = {
    ...populationField,
    values: [{ json: { value: 'second', label: { is: 'Saved label' } } }],
  }
  const { dispatch, rerender } = await renderPopulationRadio(
    item,
    populationOptions,
  )
  await rerender(item, [populationOptions[0]])
  expect(screen.getByRole('radio')).toHaveProperty('checked', false)
  await screen.findByText(m.basicErrorMessage.defaultMessage)
  expect(dispatch).not.toHaveBeenCalled()
  expect(item.values[0].json.value).toBe('second')
})

it.each([false, true])(
  'only selects from the circle or keyboard (other option selected: %s)',
  async (otherSelected) => {
    const user = userEvent.setup()
    const dispatch = jest.fn()
    const onSubmit = jest.fn((event: React.FormEvent) => event.preventDefault())
    const item: FormSystemField = {
      id: 'radio',
      fieldType: 'RADIO_BUTTONS',
      name: { is: 'Choose an option' },
      isPartOfMultiset: false,
      isRequired: false,
      screenId: 'screen',
      list: [
        {
          id: 'first',
          label: { is: 'First option' },
          value: 'first',
          tooltip: { is: 'First option help' },
          subLabel: { is: 'First option details' },
        },
        {
          id: 'second',
          label: { is: 'Second option' },
          value: 'second',
          tooltip: { is: 'Second option help' },
        },
      ],
      values: otherSelected
        ? [{ json: { label: { is: 'Second option' }, value: 'second' } }]
        : [],
    }
    const Form = () => {
      const methods = useForm()
      return (
        <IntlProvider locale="is" defaultLocale="is">
          <FormProvider {...methods}>
            <form onSubmit={onSubmit}>
              <Radio item={item} dispatch={dispatch} />
            </form>
          </FormProvider>
        </IntlProvider>
      )
    }
    render(<Form />)
    const [first, second] = screen.getAllByRole('radio')
    expect(
      screen.getByRole('radio', {
        name: 'First option First option details',
      }),
    ).toBe(first)
    expect(screen.getByText('First option details')).not.toBeNull()
    const [icon] = await screen.findAllByTestId('icon-informationCircle')

    await user.click(icon)
    expect((await screen.findByRole('tooltip')).textContent).toContain(
      'First option help',
    )
    expect(first).toHaveProperty('checked', false)
    expect(second).toHaveProperty('checked', otherSelected)
    expect(dispatch).not.toHaveBeenCalled()
    expect(onSubmit).not.toHaveBeenCalled()

    await user.keyboard('{Enter} ')
    expect(first).toHaveProperty('checked', false)
    expect(second).toHaveProperty('checked', otherSelected)
    expect(dispatch).not.toHaveBeenCalled()
    expect(onSubmit).not.toHaveBeenCalled()

    await user.unhover(icon)
    await user.tab()
    await waitFor(() => expect(screen.queryByRole('tooltip')).toBeNull())

    const captions = screen.getAllByText('First option')
    const caption = captions[captions.length - 1]
    await user.click(caption)
    expect(first).toHaveProperty('checked', false)
    expect(second).toHaveProperty('checked', otherSelected)
    expect(dispatch).not.toHaveBeenCalled()

    const container = caption.parentElement?.parentElement
    if (!container) throw new Error('Missing radio container')
    await user.click(container)
    expect(first).toHaveProperty('checked', false)
    expect(second).toHaveProperty('checked', otherSelected)
    expect(dispatch).not.toHaveBeenCalled()

    const circle = first.closest('div')?.querySelector('label')
    if (!circle) throw new Error('Missing radio circle')
    await user.click(circle)
    expect(first).toHaveProperty('checked', true)
    expect(second).toHaveProperty('checked', false)
    expect(dispatch).toHaveBeenCalledWith({
      type: 'SET_LIST_VALUE',
      payload: {
        id: item.id,
        value: { label: { is: 'First option' }, value: 'first' },
        valueIndex: 0,
      },
    })

    second.focus()
    await user.keyboard(' ')
    expect(first).toHaveProperty('checked', false)
    expect(second).toHaveProperty('checked', true)
    expect(dispatch).toHaveBeenCalledWith({
      type: 'SET_LIST_VALUE',
      payload: {
        id: item.id,
        value: { label: { is: 'Second option' }, value: 'second' },
        valueIndex: 0,
      },
    })
  },
)
