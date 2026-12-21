import { ApolloLink } from '@apollo/client'
import { MockedProvider } from '@apollo/client/testing'
import type { FormSystemField } from '@island.is/api/schema'
import {
  AssetTypes,
  FieldTypesEnum,
  ListTypesEnum,
} from '@island.is/form-system/enums'
import { act, fireEvent, render, screen } from '@testing-library/react'
import type { ComponentProps, InputHTMLAttributes, ReactNode } from 'react'
import { IntlProvider } from 'react-intl'
import { Preview } from './Preview'

jest.mock('@island.is/localization', () => ({
  useLocale: () => ({
    lang: 'is',
    formatMessage: (message: { defaultMessage: string }) =>
      message.defaultMessage,
  }),
}))
jest.mock('@island.is/island-ui/theme', () => ({
  helperStyles: { srOnly: 'sr-only' },
}))
jest.mock('../PreviewStepOrGroup/components/PreviewSections', () => ({
  PreviewApplicant: () => null,
}))
jest.mock(
  '../../../../../../../form-system/ui-components/src/lib/renderInformationText.css',
  () => ({}),
)
jest.mock(
  '../../../../../../../form-system/ui-components/src/components/FieldComponents/Checkbox/Checkbox.css',
  () => ({}),
)
jest.mock(
  '../../../../../../../form-system/ui-components/src/components/FieldComponents/FieldTooltip.css',
  () => ({}),
)
jest.mock(
  '../../../../../../../form-system/ui-components/src/components/FieldComponents/Radio/Radio.css',
  () => ({ option: { single: 'radio-single', double: 'radio-double' } }),
)
jest.mock('@island.is/form-system/ui', () => ({
  ...jest.requireActual(
    '../../../../../../../form-system/ui-components/src/lib/previewMockData',
  ),
  ...jest.requireActual(
    '../../../../../../../form-system/ui-components/src/lib/populatedItemField',
  ),
  TextInput: jest.requireActual(
    '../../../../../../../form-system/ui-components/src/components/FieldComponents/TextInput/TextInput',
  ).TextInput,
  Email: jest.requireActual(
    '../../../../../../../form-system/ui-components/src/components/FieldComponents/Email/Email',
  ).Email,
  PhoneNumber: jest.requireActual(
    '../../../../../../../form-system/ui-components/src/components/FieldComponents/PhoneNumber/PhoneNumber',
  ).PhoneNumber,
  NumberInput: jest.requireActual(
    '../../../../../../../form-system/ui-components/src/components/FieldComponents/NumberInput/NumberInput',
  ).NumberInput,
  CurrencyField: jest.requireActual(
    '../../../../../../../form-system/ui-components/src/components/FieldComponents/CurrencyField/CurrencyField',
  ).CurrencyField,
  Checkbox: jest.requireActual(
    '../../../../../../../form-system/ui-components/src/components/FieldComponents/Checkbox/Checkbox',
  ).Checkbox,
  CheckboxListError: jest.requireActual(
    '../../../../../../../form-system/ui-components/src/components/FieldComponents/Checkbox/Checkbox',
  ).CheckboxListError,
  List: jest.requireActual(
    '../../../../../../../form-system/ui-components/src/components/FieldComponents/List/List',
  ).List,
  Radio: jest.requireActual(
    '../../../../../../../form-system/ui-components/src/components/FieldComponents/Radio/Radio',
  ).Radio,
  Asset: jest.requireActual(
    '../../../../../../../form-system/ui-components/src/components/FieldComponents/Assets/Asset',
  ).Asset,
  FileUpload: jest.requireActual(
    '../../../../../../../form-system/ui-components/src/components/FieldComponents/FileUpload/FileUpload',
  ).FileUpload,
  NationalId: jest.requireActual(
    '../../../../../../../form-system/ui-components/src/components/FieldComponents/NationalId/NationalId',
  ).NationalId,
  MessageWithLink: jest.requireActual(
    '../../../../../../../form-system/ui-components/src/components/FieldComponents/MessageWithLink/MessageWithLink',
  ).MessageWithLink,
  FieldInformation: jest.requireActual(
    '../../../../../../../form-system/ui-components/src/components/FieldInformation/FieldInformation',
  ).FieldInformation,
}))
jest.mock('@island.is/island-ui/core', () => {
  const { Children, isValidElement } = jest.requireActual<
    typeof import('react')
  >('react')
  const Container = ({ children }: { children: ReactNode }) => (
    <div>
      {Children.map(children, (child) =>
        isValidElement<{ href?: string; children: ReactNode }>(child) &&
        child.props.href ? (
          <a href={child.props.href}>{child.props.children}</a>
        ) : (
          child
        ),
      )}
    </div>
  )
  return {
    Box: Container,
    Text: ({
      children,
      variant,
      as,
    }: {
      children: ReactNode
      variant?: string
      as?: string
    }) =>
      variant === 'h4' ? (
        <h4>{children}</h4>
      ) : as === 'span' ? (
        <span>{children}</span>
      ) : (
        <div>{children}</div>
      ),
    GridColumn: Container,
    GridRow: Container,
    Stack: Container,
    Icon: ({ icon }: { icon: string }) =>
      icon === 'open' ? (
        <svg aria-hidden="true" data-testid="icon-open" />
      ) : null,
    LinkV2: ({
      children,
      href,
      newTab,
    }: {
      children: ReactNode
      href: string
      newTab?: boolean
    }) => (
      <a href={href} target={newTab ? '_blank' : undefined}>
        {children}
      </a>
    ),
    LoadingDots: () => null,
    SkeletonLoader: () => null,
    InputError: ({ errorMessage }: { errorMessage: string }) => (
      <span role="alert">{errorMessage}</span>
    ),
    Tooltip: ({ text }: { text: string }) => <span>{text}</span>,
    Button: ({ children }: { children: ReactNode }) => (
      <button>{children}</button>
    ),
    Input: ({
      label,
      value,
      onChange,
      onBlur,
      readOnly,
    }: InputHTMLAttributes<HTMLInputElement> & { label: string }) => (
      <input
        aria-label={label}
        value={value ?? ''}
        onChange={onChange}
        onBlur={onBlur}
        readOnly={readOnly || !onChange}
      />
    ),
    Checkbox: ({
      ariaLabel,
      checked,
      onChange,
    }: InputHTMLAttributes<HTMLInputElement> & { ariaLabel: string }) => (
      <input
        type="checkbox"
        aria-label={ariaLabel}
        checked={checked}
        onChange={onChange}
      />
    ),
    PhoneInput: ({
      label,
      value,
      readOnly,
      onFormatValueChange,
      onBlur,
    }: {
      label: string
      value?: string
      readOnly?: boolean
      onFormatValueChange: (value: string) => void
      onBlur: () => void
    }) => (
      <input
        aria-label={label}
        value={value ?? ''}
        readOnly={readOnly}
        onChange={(event) => onFormatValueChange(event.target.value)}
        onBlur={onBlur}
      />
    ),
    RadioButton: ({
      id,
      label,
      name,
      value,
      checked,
      onChange,
    }: InputHTMLAttributes<HTMLInputElement> & { label: ReactNode }) => (
      <label htmlFor={id}>
        {label}
        <input
          type="radio"
          id={id}
          name={name}
          value={value}
          checked={checked}
          onChange={onChange}
        />
      </label>
    ),
    Select: ({
      label,
      options,
      value,
      onChange,
    }: {
      label: string
      options: { label: string; value: object }[]
      value?: { label: string }
      onChange: (option?: { label: string; value: object }) => void
    }) => (
      <select
        aria-label={label}
        value={value?.label ?? ''}
        onChange={(event) =>
          onChange(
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
    FileUploadStatus: { done: 'done' },
    InputFileUpload: ({
      title,
      files,
    }: {
      title: string
      files: { name: string }[]
    }) => (
      <div role="group" aria-label={title}>
        {files.map((file) => (
          <span key={file.name}>{file.name}</span>
        ))}
      </div>
    ),
  }
})

const field = (fieldType: string): FormSystemField => ({
  id: 'field',
  name: { is: 'Configured label' },
  informationText: { is: 'Configured information' },
  fieldType,
  fieldSettings: {
    shouldPopulate: true,
    assetType: AssetTypes.REAL_ESTATE,
    isDropdown: true,
    listType: ListTypesEnum.ORGANIZATIONS,
  },
  values: [{ json: {} }],
})

type PreviewOptions = Pick<
  ComponentProps<typeof Preview>,
  'populationEnabled' | 'isMultisetItem'
>

const renderPreview = async (
  data: FormSystemField,
  options: PreviewOptions = {},
) => {
  const requests = jest.fn()
  const link = new ApolloLink(() => {
    requests()
    throw new Error('Preview must not request external data')
  })
  const content = (item: FormSystemField, previewOptions = options) => (
    <MockedProvider link={link}>
      <IntlProvider locale="is" defaultLocale="is">
        <Preview data={item} {...previewOptions} />
      </IntlProvider>
    </MockedProvider>
  )
  let result: ReturnType<typeof render> | undefined
  await act(async () => {
    result = render(content(data))
  })
  if (!result) throw new Error('Missing preview render result')
  const rendered = result
  return {
    requests,
    rerender: async (item: FormSystemField, nextOptions = options) => {
      await act(async () => rendered.rerender(content(item, nextOptions)))
    },
  }
}

it('shows an open icon at the end of an information text link in preview', async () => {
  await renderPreview(
    {
      ...field(FieldTypesEnum.TEXTBOX),
      informationText: { is: 'See [the instructions](https://example.is).' },
    },
    { populationEnabled: false },
  )
  const link = screen.getByRole('link', { name: 'the instructions' })
  expect(link.getAttribute('href')).toBe('https://example.is')
  expect(link.getAttribute('target')).toBe('_blank')
  const underlined = link.querySelector('span')
  expect(underlined?.style.borderBottom).toBe('1px solid currentcolor')
  expect(underlined?.lastElementChild).toBe(screen.getByTestId('icon-open'))
})

it.each(['replace', 'reorder', 'add', 'remove'])(
  'resets checkbox preview answers and form values when option IDs change (%s)',
  async (change) => {
    const data = {
      ...field(FieldTypesEnum.CHECKBOX),
      fieldSettings: { isCheckboxGroup: true },
      values: [],
      list: [
        { id: 'first', label: { is: 'First' } },
        { id: 'second', label: { is: 'Second' } },
      ],
    }
    const { rerender } = await renderPreview(data)
    await act(async () =>
      fireEvent.click(screen.getByRole('checkbox', { name: 'First' })),
    )
    expect(screen.getByRole('checkbox', { name: 'First' })).toHaveProperty(
      'checked',
      true,
    )
    const list =
      change === 'replace'
        ? [{ ...data.list[0], id: 'replacement' }, data.list[1]]
        : change === 'reorder'
        ? [...data.list].reverse()
        : change === 'add'
        ? [...data.list, { id: 'third', label: { is: 'Third' } }]
        : [data.list[0]]
    await rerender({ ...data, list })
    expect(screen.getByRole('checkbox', { name: 'First' })).toHaveProperty(
      'checked',
      false,
    )
    await act(async () =>
      fireEvent.click(screen.getByRole('checkbox', { name: 'First' })),
    )
    expect(screen.getByRole('checkbox', { name: 'First' })).toHaveProperty(
      'checked',
      true,
    )
  },
)

it('preserves checkbox preview answers when only option labels change', async () => {
  const data = {
    ...field(FieldTypesEnum.CHECKBOX),
    fieldSettings: { isCheckboxGroup: true },
    values: [],
    list: [{ id: 'first', label: { is: 'First' } }],
  }
  const { rerender } = await renderPreview(data)
  await act(async () =>
    fireEvent.click(screen.getByRole('checkbox', { name: 'First' })),
  )
  await rerender({
    ...data,
    list: [{ id: 'first', label: { is: 'Renamed' } }],
  })
  expect(screen.getByRole('checkbox', { name: 'Renamed' })).toHaveProperty(
    'checked',
    true,
  )
})

it.each([FieldTypesEnum.TEXTBOX, FieldTypesEnum.NATIONAL_ID])(
  'prefills %s using mock data without changing editor data or requesting a service',
  async (fieldType) => {
    const data = field(fieldType)
    const { requests } = await renderPreview(data)
    if (fieldType === FieldTypesEnum.TEXTBOX) {
      expect(
        screen.getByDisplayValue('Sýnigögn úr þjónustu (mock)'),
      ).toBeTruthy()
      fireEvent.change(screen.getByRole('textbox'), {
        target: { value: 'Edited answer' },
      })
      expect(screen.getByDisplayValue('Edited answer')).toBeTruthy()
    } else {
      expect(screen.getByDisplayValue('010130-2399')).toBeTruthy()
      expect(screen.getByDisplayValue('Dæmi Dæmason')).toBeTruthy()
    }
    expect(requests).not.toHaveBeenCalled()
    expect(data.values).toEqual([{ json: {} }])
  },
)

it('renders every populated checkbox with item labels and preserves edits on rerender', async () => {
  const data = field(FieldTypesEnum.CHECKBOX)
  const { requests, rerender } = await renderPreview(data)
  const heading = screen.getByRole('heading', {
    name: 'Configured label',
    level: 4,
  })
  expect(screen.getAllByText('Configured label')).toHaveLength(1)
  expect(screen.getAllByRole('checkbox')).toHaveLength(6)
  expect(screen.getByText('Lýsing á valkosti 6')).toBeTruthy()
  const checkbox = screen.getByRole('checkbox', {
    name: 'Valkostur 2 Lýsing á valkosti 2',
  })
  expect(heading.compareDocumentPosition(checkbox) & 4).toBe(4)
  await act(async () => fireEvent.click(checkbox))
  await rerender({ ...data, name: { is: 'Renamed field' } })
  expect(
    screen.getByRole('heading', { name: 'Renamed field', level: 4 }),
  ).toBeTruthy()
  expect(screen.queryByRole('heading', { name: 'Configured label' })).toBeNull()
  expect(checkbox).toHaveProperty('checked', true)
  expect(requests).not.toHaveBeenCalled()
  expect(data.values).toEqual([{ json: {} }])
})

it('marks only the first populated checkbox as required in preview', async () => {
  const data = field(FieldTypesEnum.CHECKBOX)
  data.isRequired = true
  await renderPreview(data)
  const heading = screen.getByRole('heading', { name: /^Configured label/ })
  expect(heading.textContent?.includes('*')).toBe(false)
  expect(screen.getAllByText('*')).toHaveLength(1)
  const required = screen.getByRole('checkbox', {
    name: /^Valkostur 1 .*Krafist$/,
  })
  await act(async () => fireEvent.click(required))
  await act(async () => fireEvent.click(required))
  expect(screen.queryAllByRole('alert')).toHaveLength(0)
})

it.each([
  [FieldTypesEnum.DROPDOWN_LIST, false],
  [FieldTypesEnum.DROPDOWN_LIST, true],
  [FieldTypesEnum.ASSETS, false],
] as const)(
  'provides selectable mock options for %s without ordinary list requests, repeated=%s',
  async (fieldType, isMultisetItem) => {
    const data = field(fieldType)
    const { requests, rerender } = await renderPreview(data, { isMultisetItem })
    expect(screen.getAllByRole('combobox')).toHaveLength(1)
    const label =
      fieldType === FieldTypesEnum.ASSETS
        ? '1234568 - Dæmigata 2'
        : 'Valkostur 2'
    await act(async () => {
      fireEvent.change(screen.getByRole('combobox'), {
        target: { value: label },
      })
    })
    await rerender({ ...data })
    expect(screen.getByRole('combobox')).toHaveProperty('value', label)
    if (fieldType === FieldTypesEnum.ASSETS) {
      expect(screen.getByDisplayValue('Dæmigata 2')).toBeTruthy()
      expect(screen.getByDisplayValue('200')).toBeTruthy()
    }
    expect(requests).not.toHaveBeenCalled()
    expect(data.values).toEqual([{ json: {} }])
  },
)

it('renders populated message text and retains its configured link button', async () => {
  const data = field(FieldTypesEnum.MESSAGE)
  data.fieldSettings = {
    ...data.fieldSettings,
    hasLink: true,
    buttonText: { is: 'Read more' },
    url: 'https://example.org',
  }
  const { requests } = await renderPreview(data)
  expect(
    screen.getByText('Þetta eru sýniskilaboð úr þjónustu (mock).'),
  ).toBeTruthy()
  expect(screen.queryByText('Configured information')).toBeNull()
  expect(screen.getByRole('button', { name: 'Read more' })).toBeTruthy()
  expect(requests).not.toHaveBeenCalled()
})

it('renders both mock upload slots without uploading files', async () => {
  const { requests } = await renderPreview(field(FieldTypesEnum.FILE))
  expect(screen.getByRole('group', { name: 'Skilríki (mock)' })).toBeTruthy()
  expect(screen.getByRole('group', { name: 'Fylgiskjal (mock)' })).toBeTruthy()
  expect(requests).not.toHaveBeenCalled()
})

it('prefills both ordinary real-estate items without property lookups', async () => {
  const data = field(FieldTypesEnum.ASSETS)
  data.fieldSettings = { ...data.fieldSettings, isDropdown: false }
  const { requests } = await renderPreview(data)
  expect(screen.getByDisplayValue('1234567')).toBeTruthy()
  expect(screen.getByDisplayValue('1234568')).toBeTruthy()
  expect(screen.getByDisplayValue('Dæmigata 1')).toBeTruthy()
  expect(screen.getByDisplayValue('Dæmigata 2')).toBeTruthy()
  expect(requests).not.toHaveBeenCalled()
})

it.each([false, true])(
  'previews vehicle population without registry lookups (dropdown: %s)',
  async (isDropdown) => {
    const data = field(FieldTypesEnum.ASSETS)
    data.fieldSettings = {
      ...data.fieldSettings,
      assetType: AssetTypes.VEHICLE,
      isDropdown,
    }
    const { requests, rerender } = await renderPreview(data)
    if (isDropdown) {
      await act(async () => {
        fireEvent.change(screen.getByRole('combobox'), {
          target: { value: 'CD456 - Volvo XC60 (Grár)' },
        })
      })
      await rerender({ ...data })
      expect(screen.getByRole('combobox')).toHaveProperty(
        'value',
        'CD456 - Volvo XC60 (Grár)',
      )
      expect(screen.getByDisplayValue('Volvo XC60')).toHaveProperty(
        'readOnly',
        true,
      )
      expect(screen.getByDisplayValue('Grár')).toHaveProperty('readOnly', true)
    } else {
      expect(screen.getByDisplayValue('AB123')).toBeTruthy()
      expect(screen.getByDisplayValue('CD456')).toBeTruthy()
      expect(screen.getByDisplayValue('Toyota Corolla')).toBeTruthy()
      expect(screen.getByDisplayValue('Grár')).toBeTruthy()
    }
    expect(requests).not.toHaveBeenCalled()
    expect(data.values).toEqual([{ json: {} }])
  },
)

it('updates inline population when enabled and restores ordinary rendering when disabled', async () => {
  const data = field(FieldTypesEnum.TEXTBOX)
  const ordinary = {
    ...data,
    fieldSettings: { ...data.fieldSettings, shouldPopulate: false },
  }
  const { rerender } = await renderPreview(ordinary)
  expect(screen.getByRole('textbox')).toHaveProperty('value', '')
  await rerender(data)
  expect(screen.getByDisplayValue('Sýnigögn úr þjónustu (mock)')).toBeTruthy()
  await rerender(ordinary)
  expect(screen.getByRole('textbox')).toHaveProperty('value', '')
})

it('previews populated ISK amounts and preserves edits without external requests', async () => {
  const data = field(FieldTypesEnum.ISK_NUMBERBOX)
  data.tooltip = { is: 'Currency tooltip' }
  const { requests, rerender } = await renderPreview(data)
  expect(screen.getByDisplayValue('125.000 kr.')).toBeTruthy()
  expect(screen.getByText('Currency tooltip')).toBeTruthy()
  await act(async () => {
    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: '250000' },
    })
  })
  await rerender({ ...data, name: { is: 'Renamed amount' } })
  expect(screen.getByDisplayValue('250.000 kr.')).toBeTruthy()
  expect(requests).not.toHaveBeenCalled()
  expect(data.values).toEqual([{ json: {} }])
})

it('preserves saved zero ISK amounts in population previews', async () => {
  const data = field(FieldTypesEnum.ISK_NUMBERBOX)
  data.values = [{ json: { iskNumber: '0' } }]
  const { requests } = await renderPreview(data)
  expect(screen.getByDisplayValue('0 kr.')).toBeTruthy()
  expect(requests).not.toHaveBeenCalled()
  expect(data.values).toEqual([{ json: { iskNumber: '0' } }])
})

it.each([{ populationEnabled: false }, { isMultisetItem: true }])(
  'does not initialize mock answers for excluded population: %j',
  async (options) => {
    const data = field(FieldTypesEnum.TEXTBOX)
    const { requests } = await renderPreview(data, options)
    expect(screen.getByRole('textbox')).toHaveProperty('value', '')
    expect(requests).not.toHaveBeenCalled()
    expect(data.fieldSettings?.shouldPopulate).toBe(true)
    expect(data.values).toEqual([{ json: {} }])
  },
)

it('clears mock answers when population becomes hidden and restores them when eligible again', async () => {
  const data = field(FieldTypesEnum.TEXTBOX)
  const { rerender, requests } = await renderPreview(data)
  expect(screen.getByDisplayValue('Sýnigögn úr þjónustu (mock)')).toBeTruthy()
  await rerender(data, { populationEnabled: false })
  expect(screen.getByRole('textbox')).toHaveProperty('value', '')
  await rerender(data, { populationEnabled: true })
  expect(screen.getByDisplayValue('Sýnigögn úr þjónustu (mock)')).toBeTruthy()
  expect(requests).not.toHaveBeenCalled()
  expect(data.fieldSettings?.shouldPopulate).toBe(true)
  expect(data.values).toEqual([{ json: {} }])
})

it.each([false, true])(
  'previews populated radio options and keeps selection edits local, repeated=%s',
  async (isMultisetItem) => {
    const data = field(FieldTypesEnum.RADIO_BUTTONS)
    data.list = [
      {
        id: 'configured',
        value: 'configured',
        label: { is: 'Configured option' },
      },
    ]
    const { requests, rerender } = await renderPreview(data, { isMultisetItem })
    expect(
      screen.queryByRole('radio', { name: 'Configured option' }),
    ).toBeNull()
    expect(
      screen.getAllByText('Nánari upplýsingar um valkost 1.'),
    ).toHaveLength(1)
    expect(screen.getByRole('radio', { name: 'Valkostur 1' })).toHaveProperty(
      'checked',
      true,
    )
    await act(async () =>
      fireEvent.click(screen.getByRole('radio', { name: 'Valkostur 2' })),
    )
    await rerender({ ...data, name: { is: 'Updated label' } })
    expect(screen.getByRole('radio', { name: 'Valkostur 2' })).toHaveProperty(
      'checked',
      true,
    )
    expect(requests).not.toHaveBeenCalled()
    expect(data.values).toEqual([{ json: {} }])
  },
)

it('preserves saved radio selections instead of the population preview default', async () => {
  const data = field(FieldTypesEnum.RADIO_BUTTONS)
  data.values = [{ json: { value: 'option-2', label: { is: 'Old label' } } }]
  const { requests } = await renderPreview(data)
  expect(screen.getByRole('radio', { name: 'Valkostur 2' })).toHaveProperty(
    'checked',
    true,
  )
  expect(screen.getByRole('radio', { name: 'Valkostur 1' })).toHaveProperty(
    'checked',
    false,
  )
  expect(requests).not.toHaveBeenCalled()
  expect(data.values[0]?.json?.value).toBe('option-2')
})

it.each([true, false])(
  'restores radio population selection after toggling population eligibility (saved: %s)',
  async (hasSavedValue) => {
    const data = field(FieldTypesEnum.RADIO_BUTTONS)
    if (hasSavedValue) {
      data.values = [{ json: { value: 'option-2', label: { en: 'Second' } } }]
    }
    const { rerender } = await renderPreview(data)
    await rerender(data, { populationEnabled: false })
    await rerender(data, { populationEnabled: true })
    expect(
      screen.getByRole('radio', {
        name: hasSavedValue ? 'Valkostur 2' : 'Valkostur 1',
      }),
    ).toHaveProperty('checked', true)
  },
)

it.each([
  { fieldType: FieldTypesEnum.TEXTBOX, json: { text: 'Saved text' } },
  { fieldType: FieldTypesEnum.CHECKBOX, json: { checkboxValue: true } },
  { fieldType: FieldTypesEnum.CHECKBOX, json: { checkboxValue: false } },
])(
  'preserves saved $fieldType answers without metadata',
  async ({ fieldType, json }) => {
    const data = field(fieldType)
    data.values = [{ json }]
    const { requests, rerender } = await renderPreview(data)
    await rerender({ ...data, name: { is: 'Renamed field' } })
    if (fieldType === FieldTypesEnum.TEXTBOX) {
      expect(screen.getByRole('textbox')).toHaveProperty('value', json.text)
    } else {
      expect(screen.getAllByRole('checkbox')).toHaveLength(1)
      expect(screen.getByRole('checkbox')).toHaveProperty(
        'checked',
        json.checkboxValue,
      )
    }
    expect(requests).not.toHaveBeenCalled()
    expect(data.values).toEqual([{ json }])
  },
)

it.each([
  [FieldTypesEnum.EMAIL, 'demo@example.com'],
  [FieldTypesEnum.PHONE_NUMBER, '+3545812345'],
  [FieldTypesEnum.ISK_NUMBERBOX, '125.000 kr.'],
])(
  'toggles the populated %s preview between editable and read-only without clearing its value',
  async (fieldType, value) => {
    const data = field(fieldType)
    const { rerender } = await renderPreview(data)
    expect(screen.getByDisplayValue(value)).toHaveProperty('readOnly', false)

    await rerender({
      ...data,
      fieldSettings: { ...data.fieldSettings, isReadonly: true },
    })
    expect(screen.getByDisplayValue(value)).toHaveProperty('readOnly', true)

    await rerender({
      ...data,
      fieldSettings: { ...data.fieldSettings, isReadonly: false },
    })
    expect(screen.getByDisplayValue(value)).toHaveProperty('readOnly', false)
  },
)

it.each([
  [FieldTypesEnum.EMAIL, 'demo@example.com', 'edited@example.com'],
  [FieldTypesEnum.PHONE_NUMBER, '+3545812345', '+3545551234'],
  [FieldTypesEnum.NUMBERBOX, '125', '250'],
])(
  'previews populated %s values and preserves edits without external requests',
  async (fieldType, mockValue, editedValue) => {
    const data = field(fieldType)
    const { requests, rerender } = await renderPreview(data)
    expect(screen.getByDisplayValue(mockValue)).toBeTruthy()
    await act(async () => {
      fireEvent.change(screen.getByRole('textbox'), {
        target: { value: editedValue },
      })
    })
    await rerender({ ...data, name: { is: 'Updated label' } })
    expect(screen.getByDisplayValue(editedValue)).toBeTruthy()
    expect(requests).not.toHaveBeenCalled()
    expect(data.values).toEqual([{ json: {} }])
  },
)

it.each([
  {
    fieldType: FieldTypesEnum.EMAIL,
    json: { email: 'saved@example.com' },
    expectedValue: 'saved@example.com',
  },
  {
    fieldType: FieldTypesEnum.PHONE_NUMBER,
    json: { phoneNumber: '+3545551234' },
    expectedValue: '+3545551234',
  },
  {
    fieldType: FieldTypesEnum.NUMBERBOX,
    json: { number: 0 },
    expectedValue: '0',
  },
])(
  'preserves saved $fieldType values in population previews',
  async ({ fieldType, json, expectedValue }) => {
    const data = field(fieldType)
    data.values = [{ json }]
    const { requests } = await renderPreview(data)
    expect(screen.getByDisplayValue(expectedValue)).toBeTruthy()
    expect(requests).not.toHaveBeenCalled()
    expect(data.values).toEqual([{ json }])
  },
)

it('does not supply populated dropdown options when population is hidden', async () => {
  const data = field(FieldTypesEnum.DROPDOWN_LIST)
  data.fieldSettings = {
    ...data.fieldSettings,
    listType: ListTypesEnum.CUSTOM,
  }
  data.list = [
    {
      id: 'configured',
      value: 'configured',
      label: { is: 'Configured option' },
    },
  ]
  const { requests } = await renderPreview(data, { populationEnabled: false })
  expect(screen.queryByRole('option', { name: 'Valkostur 1' })).toBeNull()
  expect(screen.getByRole('option', { name: 'Configured option' })).toBeTruthy()
  expect(requests).not.toHaveBeenCalled()
  expect(data.values).toEqual([{ json: {} }])
})
