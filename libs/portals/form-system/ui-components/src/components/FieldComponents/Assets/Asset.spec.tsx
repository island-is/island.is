import {
  FormSystemField,
  FormSystemPopulationOption,
} from '@island.is/api/schema'
import { FieldTypesEnum } from '@island.is/form-system/enums'
import {
  GET_PUBLIC_VEHICLE_SEARCH,
  GET_REAL_ESTATE_PROPERTIES,
  GET_REAL_ESTATE_PROPERTY,
  GET_VEHICLES_LIST_V3,
} from '@island.is/form-system/graphql'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { InputHTMLAttributes, ReactNode } from 'react'
import { FormProvider, useForm } from 'react-hook-form'
import { Asset } from './Asset'
import { RealEstate } from './RealEstate'

const mockQuery = jest.fn(
  (_options?: { context?: { fetchOptions?: { signal?: AbortSignal } } }) =>
    new Promise(() => undefined),
)
let mockLang = 'is'

jest.mock('@apollo/client', () => ({
  ...jest.requireActual('@apollo/client'),
  useApolloClient: () => ({ query: mockQuery }),
}))

jest.mock('@island.is/localization', () => ({
  useLocale: () => ({ lang: mockLang, formatMessage: () => 'Message' }),
}))

jest.mock('@island.is/island-ui/core', () => ({
  GridColumn: ({ children }: { children: ReactNode }) => <>{children}</>,
  GridRow: ({ children }: { children: ReactNode }) => <>{children}</>,
  Stack: ({ children }: { children: ReactNode }) => <>{children}</>,
  Box: ({ children }: { children: ReactNode }) => <>{children}</>,
  LoadingDots: () => <div data-testid="asset-loading" />,
  SkeletonLoader: () => <div data-testid="asset-skeleton" />,
  Select: ({
    label,
    options,
    value,
    onChange,
  }: {
    label: string
    options: { label: string; value: { value: string } }[]
    value?: { label: string }
    onChange?: (option?: { label: string; value: { value: string } }) => void
  }) => (
    <select
      aria-label={label}
      value={value?.label ?? ''}
      onChange={(event) =>
        onChange?.(
          options.find((option) => option.label === event.target.value),
        )
      }
    >
      <option value="" />
      {options.map((option) => (
        <option key={option.label}>{option.label}</option>
      ))}
    </select>
  ),
  Input: ({
    label,
    value,
    onChange,
    onBlur,
    onFocus,
  }: InputHTMLAttributes<HTMLInputElement> & { label: string }) => (
    <input
      aria-label={label}
      value={value ?? ''}
      onChange={onChange}
      onBlur={onBlur}
      onFocus={onFocus}
      readOnly={!onChange}
    />
  ),
}))

beforeEach(() => {
  mockQuery.mockReset()
  mockQuery.mockImplementation(() => new Promise(() => undefined))
  mockLang = 'is'
})

const suppliedOptions = [
  {
    json: { propertyNumber: '1234567', address: 'Supplied address' },
    displayMetadata: { label: { is: 'Supplied property' } },
  },
]
const ProvidedOptionsForm = ({
  options,
  isRequired = false,
}: {
  options?: FormSystemPopulationOption[]
  isRequired?: boolean
}) => {
  const methods = useForm()
  return (
    <FormProvider {...methods}>
      <RealEstate
        item={{
          id: 'asset',
          name: { is: 'Asset' },
          isRequired,
          fieldSettings: { isDropdown: true },
          values: [
            { json: { propertyNumber: '1234567', address: 'Saved address' } },
          ],
        }}
        populatedOptions={options}
      />
      <output data-testid="property-error">
        {
          methods.getFieldState('asset.0_propertyNumber', methods.formState)
            .error?.type
        }
      </output>
    </FormProvider>
  )
}

it('cancels regular list loading and pagination when supplied options arrive, restarting when they are removed', async () => {
  const oldList = {
    data: {
      assetsOverview: {
        properties: [{ propertyNumber: '9999999' }],
        paging: { hasNextPage: true },
      },
    },
  }
  let resolve: ((value: typeof oldList) => void) | undefined
  mockQuery.mockReturnValueOnce(
    new Promise<typeof oldList>((done) => {
      resolve = done
    }),
  )
  const { rerender } = render(<ProvidedOptionsForm />)
  const signal = mockQuery.mock.calls[0]?.[0]?.context?.fetchOptions?.signal
  if (!signal) throw new Error('Missing property-list abort signal')
  expect(screen.getByTestId('asset-skeleton')).toBeTruthy()
  await act(async () => {
    rerender(<ProvidedOptionsForm options={suppliedOptions} />)
  })
  expect(signal.aborted).toBe(true)
  expect(screen.queryByTestId('asset-skeleton')).toBeNull()
  expect(screen.getByRole('combobox')).toHaveProperty(
    'value',
    'Supplied property',
  )
  await act(async () => {
    if (!resolve) throw new Error('Missing pending property-list request')
    resolve(oldList)
  })
  expect(mockQuery).toHaveBeenCalledTimes(1)
  expect(screen.queryByRole('option', { name: '9999999' })).toBeNull()
  rerender(<ProvidedOptionsForm />)
  expect(mockQuery).toHaveBeenCalledTimes(2)
})

it('revalidates a restored supplied selection after list failure while preserving required checks', async () => {
  const error = new Error('Property list unavailable')
  const log = jest.spyOn(console, 'error').mockImplementation(() => undefined)
  try {
    mockQuery.mockRejectedValueOnce(error)
    const { rerender } = render(<ProvidedOptionsForm />)
    await waitFor(() =>
      expect(log).toHaveBeenCalledWith(
        '[FormSystemRealEstate] Failed to fetch assetsOverview',
        expect.objectContaining({ error }),
      ),
    )
    await screen.findByRole('combobox')
    await waitFor(() =>
      expect(screen.getByTestId('property-error').textContent).toBe('validate'),
    )
    await act(async () => {
      rerender(<ProvidedOptionsForm options={suppliedOptions} />)
    })
    expect(screen.getByRole('combobox')).toHaveProperty(
      'value',
      'Supplied property',
    )
    expect(mockQuery).toHaveBeenCalledTimes(1)
    expect(screen.queryByTestId('asset-skeleton')).toBeNull()
    await waitFor(() =>
      expect(screen.getByTestId('property-error').textContent).toBe(''),
    )
    rerender(
      <ProvidedOptionsForm options={suppliedOptions} isRequired={true} />,
    )
    fireEvent.change(screen.getByRole('combobox'), {
      target: { value: '' },
    })
    await waitFor(() =>
      expect(screen.getByTestId('property-error').textContent).toBe('required'),
    )
  } finally {
    log.mockRestore()
  }
})

it('invalidates a pending property lookup when selecting a supplied option', async () => {
  const dispatch = jest.fn()
  const oldProperty = {
    data: {
      assetsDetail: {
        propertyNumber: '7654321',
        defaultAddress: { display: 'Old address' },
      },
    },
  }
  let resolve: ((value: typeof oldProperty) => void) | undefined
  mockQuery.mockReturnValueOnce(
    new Promise<typeof oldProperty>((done) => {
      resolve = done
    }),
  )
  const Form = ({ options }: { options?: FormSystemPopulationOption[] }) => {
    const methods = useForm()
    return (
      <FormProvider {...methods}>
        <RealEstate
          item={{
            id: 'asset',
            name: { is: 'Asset' },
            fieldSettings: { isDropdown: true },
            list: [
              {
                id: 'ordinary',
                value: '7654321',
                label: { is: 'Ordinary property' },
              },
            ],
            values: [{ json: {} }],
          }}
          populatedOptions={options}
          dispatch={dispatch}
        />
      </FormProvider>
    )
  }
  const { rerender } = render(<Form />)
  fireEvent.change(screen.getByRole('combobox'), {
    target: { value: 'Ordinary property' },
  })
  expect(mockQuery).toHaveBeenCalledTimes(1)
  expect(screen.getByTestId('asset-loading')).toBeTruthy()
  rerender(<Form options={suppliedOptions} />)
  fireEvent.change(screen.getByRole('combobox'), {
    target: { value: 'Supplied property' },
  })
  expect(screen.queryByTestId('asset-loading')).toBeNull()
  await act(async () => {
    if (!resolve) throw new Error('Missing pending property lookup')
    resolve(oldProperty)
  })
  expect(screen.getByRole('combobox')).toHaveProperty(
    'value',
    'Supplied property',
  )
  expect(screen.getByDisplayValue('Supplied address')).toBeTruthy()
  expect(screen.queryByDisplayValue('Old address')).toBeNull()
  expect(dispatch).toHaveBeenLastCalledWith({
    type: 'SET_ASSET_VALUE',
    payload: {
      id: 'asset',
      valueIndex: 0,
      propertyNumber: '1234567',
      address: 'Supplied address',
      postalCode: '',
      municipality: '',
    },
  })
})

it.each(['Restored address', ''])(
  'revalidates supplied details after a failed lookup (address: "%s")',
  async (address) => {
    const error = new Error('Property lookup unavailable')
    const log = jest.spyOn(console, 'error').mockImplementation(() => undefined)
    try {
      mockQuery.mockRejectedValueOnce(error)
      const Form = ({
        options,
      }: {
        options?: FormSystemPopulationOption[]
      }) => {
        const methods = useForm()
        return (
          <FormProvider {...methods}>
            <RealEstate
              item={{
                id: 'asset',
                name: { is: 'Asset' },
                isRequired: true,
                fieldSettings: { isDropdown: true },
                list: [
                  {
                    id: 'ordinary',
                    value: '7654321',
                    label: { is: 'Ordinary property' },
                  },
                ],
                values: [{ json: {} }],
              }}
              populatedOptions={options}
            />
            {['address', 'postalCode', 'municipality'].map((detail) => (
              <output key={detail} data-testid={`${detail}-error`}>
                {
                  methods.getFieldState(`asset.0_${detail}`, methods.formState)
                    .error?.type
                }
              </output>
            ))}
          </FormProvider>
        )
      }
      const { rerender } = render(<Form />)
      await act(async () => {
        fireEvent.change(screen.getByRole('combobox'), {
          target: { value: 'Ordinary property' },
        })
      })
      expect(log).toHaveBeenCalledWith(
        '[FormSystemRealEstate] Failed to fetch assetsDetail',
        expect.objectContaining({ error }),
      )
      for (const detail of ['address', 'postalCode', 'municipality']) {
        expect(screen.getByTestId(`${detail}-error`).textContent).toBe(
          'validate',
        )
      }
      rerender(
        <Form
          options={[
            {
              json: {
                propertyNumber: '1234567',
                address,
                postalCode: '200',
                municipality: 'Example city',
              },
              displayMetadata: { label: { is: 'Supplied property' } },
            },
          ]}
        />,
      )
      await act(async () => {
        fireEvent.change(screen.getByRole('combobox'), {
          target: { value: 'Supplied property' },
        })
      })
      expect(screen.getByTestId('address-error').textContent).toBe(
        address ? '' : 'required',
      )
      expect(screen.getByTestId('postalCode-error').textContent).toBe('')
      expect(screen.getByTestId('municipality-error').textContent).toBe('')
      if (address) expect(screen.getByDisplayValue(address)).toBeTruthy()
      expect(screen.getByDisplayValue('200')).toBeTruthy()
      expect(screen.getByDisplayValue('Example city')).toBeTruthy()
    } finally {
      log.mockRestore()
    }
  },
)

it('updates supplied option and selected form labels when the language changes without changing the saved property', async () => {
  const dispatch = jest.fn()
  const item: FormSystemField = {
    id: 'asset',
    name: { is: 'Asset', en: 'Asset' },
    fieldSettings: { isDropdown: true },
    values: [{ json: { propertyNumber: '1234567', address: 'First street' } }],
  }
  const options = [
    {
      json: { propertyNumber: '1234567', address: 'First street' },
      displayMetadata: { label: { is: 'Fyrsta eign', en: 'First property' } },
    },
    {
      json: { propertyNumber: '1234568' },
      displayMetadata: { label: { is: 'Önnur eign', en: 'Second property' } },
    },
  ]
  const Form = () => {
    const methods = useForm()
    return (
      <FormProvider {...methods}>
        <RealEstate
          item={item}
          populatedOptions={options}
          dispatch={dispatch}
        />
        <output data-testid="selected-label">
          {methods.watch('asset.0_propertyNumber')}
        </output>
      </FormProvider>
    )
  }
  const { rerender } = render(<Form />)
  expect(screen.getByRole('combobox')).toHaveProperty('value', 'Fyrsta eign')
  await act(async () => {
    mockLang = 'en'
    rerender(<Form />)
  })
  expect(screen.getByRole('combobox')).toHaveProperty('value', 'First property')
  expect(screen.getByRole('option', { name: 'Second property' })).toBeTruthy()
  expect(screen.getByTestId('selected-label').textContent).toBe(
    'First property',
  )
  expect(dispatch).not.toHaveBeenCalled()
  expect(item.values?.[0]?.json?.propertyNumber).toBe('1234567')
  expect(mockQuery).not.toHaveBeenCalled()
})

it('fills one set of real-estate inputs from the selected population option', async () => {
  const dispatch = jest.fn()
  const Form = () => {
    const methods = useForm()
    return (
      <FormProvider {...methods}>
        <RealEstate
          item={{
            id: 'asset',
            name: { is: 'Asset' },
            fieldSettings: { isDropdown: true },
            values: [{ id: 'answer', json: {} }],
          }}
          dispatch={dispatch}
          populatedOptions={[
            { json: { propertyNumber: '1234567', address: 'First street' } },
            {
              json: {
                propertyNumber: '1234568',
                address: 'Second street',
                postalCode: '200',
                municipality: 'Example city',
              },
            },
          ]}
        />
      </FormProvider>
    )
  }
  render(<Form />)
  expect(screen.getAllByRole('combobox')).toHaveLength(1)
  expect(screen.getAllByRole('textbox')).toHaveLength(3)
  expect(screen.getByRole('combobox')).toHaveProperty('value', '')
  await act(async () => {
    fireEvent.change(screen.getByRole('combobox'), {
      target: { value: '1234568 - Second street' },
    })
  })
  expect(screen.getByDisplayValue('Second street')).toBeTruthy()
  expect(screen.getByDisplayValue('200')).toBeTruthy()
  expect(screen.getByDisplayValue('Example city')).toBeTruthy()
  expect(dispatch).toHaveBeenLastCalledWith({
    type: 'SET_ASSET_VALUE',
    payload: {
      id: 'asset',
      valueIndex: 0,
      propertyNumber: '1234568',
      address: 'Second street',
      postalCode: '200',
      municipality: 'Example city',
    },
  })
  expect(mockQuery).not.toHaveBeenCalled()
})

const renderAsset = (
  assetType: string,
  isDropdown: boolean,
  isPreview?: boolean,
) => {
  const item = {
    id: 'asset',
    fieldType: FieldTypesEnum.ASSETS,
    name: { is: 'Asset' },
    fieldSettings: { assetType, isDropdown },
    values: [],
  } as FormSystemField
  const Form = () => {
    const methods = useForm()
    return (
      <FormProvider {...methods}>
        <Asset item={item} isPreview={isPreview} />
      </FormProvider>
    )
  }
  render(<Form />)
}

it.each(['VEHICLE', 'REAL_ESTATE'])(
  'does not fetch the %s dropdown list in preview',
  (assetType) => {
    renderAsset(assetType, true, true)

    expect(screen.getByRole('combobox', { name: 'Asset' })).toBeTruthy()
    expect(mockQuery).not.toHaveBeenCalled()
  },
)

it.each([false, true])(
  'renders both populated real-estate rows with their own values (dropdown: %s)',
  async (isDropdown) => {
    const item: FormSystemField = {
      id: 'asset',
      fieldType: FieldTypesEnum.ASSETS,
      isRequired: true,
      name: { is: 'Asset' },
      fieldSettings: { assetType: 'REAL_ESTATE', isDropdown },
      list: [
        { id: 'other', label: { is: 'Other property' }, value: '9999999' },
      ],
      values: [
        {
          json: { propertyNumber: '1234567', address: 'First address' },
          displayMetadata: {},
        },
        {
          json: { propertyNumber: '1234568', address: 'Second address' },
          displayMetadata: {},
        },
      ],
    }
    const Form = () => {
      const methods = useForm()
      return (
        <FormProvider {...methods}>
          <Asset item={item} valueIndex={0} />
          <Asset item={item} valueIndex={1} />
        </FormProvider>
      )
    }
    await act(async () => {
      render(<Form />)
    })

    expect(screen.getByDisplayValue('First address')).toBeTruthy()
    expect(screen.getByDisplayValue('Second address')).toBeTruthy()
    if (isDropdown) {
      expect(screen.getByDisplayValue('1234567 - First address')).toBeTruthy()
      expect(screen.getByDisplayValue('1234568 - Second address')).toBeTruthy()
    } else {
      fireEvent.blur(screen.getByDisplayValue('1234567'))
      fireEvent.blur(screen.getByDisplayValue('1234568'))
    }
    expect(mockQuery).not.toHaveBeenCalled()
  },
)

it.each([
  ['VEHICLE', GET_VEHICLES_LIST_V3],
  ['REAL_ESTATE', GET_REAL_ESTATE_PROPERTIES],
])('still fetches the %s dropdown list outside preview', (assetType, query) => {
  renderAsset(assetType as string, true)

  expect(mockQuery).toHaveBeenCalledWith(expect.objectContaining({ query }))
})

it.each([
  ['VEHICLE', 'AB123'],
  ['REAL_ESTATE', '1234567'],
])('does not fetch %s details on blur in preview', (assetType, value) => {
  renderAsset(assetType, false, true)
  const input = screen.getByRole('textbox', { name: 'Asset' })

  fireEvent.change(input, { target: { value } })
  fireEvent.blur(input)

  expect(mockQuery).not.toHaveBeenCalled()
})

it.each([
  ['VEHICLE', 'AB123', GET_PUBLIC_VEHICLE_SEARCH],
  ['REAL_ESTATE', '1234567', GET_REAL_ESTATE_PROPERTY],
])(
  'still fetches %s details on blur outside preview',
  (assetType, value, query) => {
    renderAsset(assetType as string, false)
    const input = screen.getByRole('textbox', { name: 'Asset' })

    fireEvent.change(input, { target: { value } })
    fireEvent.blur(input)

    expect(mockQuery).toHaveBeenCalledWith(expect.objectContaining({ query }))
  },
)
