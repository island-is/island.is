import type { MockedResponse } from '@apollo/client/testing'
import { MockedProvider } from '@apollo/client/testing'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'

import type { CalculatorConfig } from '@island.is/tax-calculators'
import {
  Calculator as CalculatorSlice,
  TaxCalculatorCalculationErrorCode,
  TaxCalculatorInputFieldSemantic,
  TaxCalculatorInputFieldType,
  TaxCalculatorOutputFieldSemantic,
  TaxCalculatorOutputFieldType,
  TaxCalculatorType,
} from '@island.is/web/graphql/schema'
import I18n from '@island.is/web/i18n/I18n'
import {
  GET_TAX_CALCULATOR,
  GET_TAX_CALCULATOR_CALCULATION,
} from '@island.is/web/screens/queries/TaxCalculators'

import Calculator from './Calculator'

/* Every inline fragment in the query conditions on a concrete object type, so
 * Apollo matches on `__typename` alone and `MockedProvider` needs no
 * `possibleTypes` -- unlike the real client, which feeds in `fragmentTypes`. */
const request = {
  query: GET_TAX_CALCULATOR,
  variables: { type: TaxCalculatorType.ChildBenefit },
}

const metadata = {
  taxCalculator: {
    type: TaxCalculatorType.ChildBenefit,
    inputFields: [
      {
        __typename: 'TaxCalculatorNumberInputField',
        key: 'salary',
        type: TaxCalculatorInputFieldType.Number,
        required: true,
        semantic: TaxCalculatorInputFieldSemantic.Currency,
        min: null,
        max: null,
        integer: false,
        defaultValue: null,
        dependsOn: null,
      },
      {
        __typename: 'TaxCalculatorBooleanInputField',
        key: 'isMarried',
        type: TaxCalculatorInputFieldType.Boolean,
        required: false,
        dependsOn: null,
      },
      {
        __typename: 'TaxCalculatorStringInputField',
        key: 'spouseName',
        type: TaxCalculatorInputFieldType.String,
        required: false,
        dependsOn: {
          fieldKey: 'isMarried',
          equals: {
            __typename: 'TaxCalculatorBooleanInputDependencyValue',
            booleanValue: true,
          },
        },
      },
      {
        __typename: 'TaxCalculatorNumberInputField',
        key: 'childCount',
        type: TaxCalculatorInputFieldType.Number,
        required: false,
        semantic: TaxCalculatorInputFieldSemantic.Count,
        min: null,
        max: null,
        integer: false,
        defaultValue: null,
        dependsOn: null,
      },
      {
        __typename: 'TaxCalculatorStringInputField',
        key: 'note',
        type: TaxCalculatorInputFieldType.String,
        required: false,
        dependsOn: null,
      },
    ],
    outputFields: [
      {
        __typename: 'TaxCalculatorNumberOutputField',
        key: 'total',
        type: TaxCalculatorOutputFieldType.Number,
        semantic: TaxCalculatorOutputFieldSemantic.Currency,
      },
      {
        __typename: 'TaxCalculatorNumberOutputField',
        key: 'netTotal',
        type: TaxCalculatorOutputFieldType.Number,
        semantic: TaxCalculatorOutputFieldSemantic.Currency,
      },
    ],
  },
}

const config: CalculatorConfig = {
  inputSections: [
    {
      key: 'income',
      title: { is: 'Tekjur' },
      fields: [
        {
          uid: 'u1',
          key: 'salary',
          kind: 'field',
          size: 'medium',
          label: { is: 'Laun' },
        },
        /* Keyed but never labelled: omitted from the page entirely. */
        { uid: 'u2', key: 'isMarried', kind: 'field', size: 'medium' },
        /* Keyed to a field the calculator no longer carries. */
        {
          uid: 'u3',
          key: 'renamedAway',
          kind: 'field',
          size: 'medium',
          label: { is: 'Horfið' },
        },
      ],
    },
    {
      key: 'extra',
      title: { is: 'Annað' },
      toggle: { key: 'wantsExtra', label: { is: 'Bæta við' } },
      fields: [
        {
          uid: 'u4',
          key: 'childCount',
          kind: 'field',
          size: 'large',
          label: { is: 'Börn' },
        },
      ],
    },
  ],
  outputTotal: {
    uid: 'hero',
    key: 'netTotal',
    label: { is: 'Heildarlaun eftir frádrátt' },
  },
  outputSections: [
    {
      key: 'result',
      title: { is: 'Niðurstaða reiknings' },
      fields: [
        { uid: 'o1', kind: 'value', key: 'total', label: { is: 'Samtals' } },
      ],
    },
  ],
}

/* The payload the form sends once `salary` is filled: only applicable fields,
 * coerced by metadata type. `isMarried` never reaches it -- the editor left it
 * unlabelled, so it is not rendered and not submitted. */
const calculationRequest = {
  query: GET_TAX_CALCULATOR_CALCULATION,
  variables: {
    input: {
      type: TaxCalculatorType.ChildBenefit,
      values: [{ key: 'salary', value: { numberValue: 500000 } }],
    },
  },
}

const calculationResult = {
  taxCalculatorCalculate: {
    calculation: {
      type: TaxCalculatorType.ChildBenefit,
      values: [
        {
          key: 'total',
          type: TaxCalculatorOutputFieldType.Number,
          numberValue: 120000,
          stringValue: null,
          booleanValue: null,
          dateValue: null,
          arrayValue: null,
          objectValue: null,
        },
        {
          key: 'netTotal',
          type: TaxCalculatorOutputFieldType.Number,
          numberValue: 692762,
          stringValue: null,
          booleanValue: null,
          dateValue: null,
          arrayValue: null,
          objectValue: null,
        },
      ],
    },
    errors: [],
  },
}

const recalculationRequest = {
  query: GET_TAX_CALCULATOR_CALCULATION,
  variables: {
    input: {
      type: TaxCalculatorType.ChildBenefit,
      values: [{ key: 'salary', value: { numberValue: 600000 } }],
    },
  },
}

const recalculationResult = {
  taxCalculatorCalculate: {
    ...calculationResult.taxCalculatorCalculate,
    calculation: {
      ...calculationResult.taxCalculatorCalculate.calculation,
      values: calculationResult.taxCalculatorCalculate.calculation.values.map(
        (value) =>
          value.key === 'total' ? { ...value, numberValue: 150000 } : value,
      ),
    },
  },
}

/* `InputController type="number"` routes through NumberFormat, which renders no
 * `id` on the input and no `htmlFor` on the label -- so the control cannot be
 * reached by its label text and is found through the label's container. */
const salaryInput = (): HTMLInputElement => {
  const input = screen.getByText('Laun').parentElement?.querySelector('input')
  if (!input) throw new Error('No input rendered for the salary field')
  return input
}

const fillSalary = (value = '500000') =>
  fireEvent.change(salaryInput(), { target: { value } })

/* A second input section gated on the first section's toggle. The toggle starts
 * off, so the gate is shut on first render. */
const gatedConfig = (
  gate: { disableOnly?: boolean } = {},
): CalculatorConfig => ({
  ...config,
  inputSections: [
    ...config.inputSections,
    {
      key: 'gated',
      title: { is: 'Hlið' },
      gate: { toggle: 'wantsExtra', ...gate },
      fields: [
        {
          uid: 'u5',
          key: 'note',
          kind: 'field',
          size: 'large',
          label: { is: 'Athugasemd' },
        },
      ],
    },
  ],
})

const rangedSalaryMetadata = {
  taxCalculator: {
    ...metadata.taxCalculator,
    inputFields: metadata.taxCalculator.inputFields.map((field) =>
      field.key === 'salary'
        ? { ...field, min: 0, max: 100, integer: true }
        : field,
    ),
  },
}

const fractionalRangedSalaryMetadata = {
  taxCalculator: {
    ...metadata.taxCalculator,
    inputFields: metadata.taxCalculator.inputFields.map((field) =>
      field.key === 'salary'
        ? { ...field, min: 0, max: 100, integer: false }
        : field,
    ),
  },
}

const int32SalaryMetadata = {
  taxCalculator: {
    ...metadata.taxCalculator,
    inputFields: metadata.taxCalculator.inputFields.map((field) =>
      field.key === 'salary'
        ? { ...field, min: 0, max: 2147483647, integer: true }
        : field,
    ),
  },
}

const maxOnlySalaryMetadata = {
  taxCalculator: {
    ...metadata.taxCalculator,
    inputFields: metadata.taxCalculator.inputFields.map((field) =>
      field.key === 'salary'
        ? { ...field, min: null, max: 100, integer: true }
        : field,
    ),
  },
}

const unboundedInt32SalaryMetadata = {
  taxCalculator: {
    ...metadata.taxCalculator,
    inputFields: metadata.taxCalculator.inputFields.map((field) =>
      field.key === 'salary'
        ? { ...field, min: -2147483648, max: 2147483647, integer: true }
        : field,
    ),
  },
}

const defaultedYearMetadata = {
  taxCalculator: {
    type: TaxCalculatorType.ChildBenefit,
    inputFields: [
      {
        __typename: 'TaxCalculatorNumberInputField',
        key: 'salary',
        type: TaxCalculatorInputFieldType.Number,
        required: true,
        semantic: TaxCalculatorInputFieldSemantic.Currency,
        min: null,
        max: null,
        integer: false,
        defaultValue: null,
        dependsOn: null,
      },
      {
        __typename: 'TaxCalculatorNumberInputField',
        key: 'taxYear',
        type: TaxCalculatorInputFieldType.Number,
        required: true,
        semantic: TaxCalculatorInputFieldSemantic.Year,
        min: 2019,
        max: 2026,
        integer: true,
        defaultValue: 2026,
        dependsOn: null,
      },
    ],
    outputFields: metadata.taxCalculator.outputFields,
  },
}

const defaultedYearConfig: CalculatorConfig = {
  inputSections: [
    {
      key: 'income',
      title: { is: 'Tekjur' },
      fields: [
        {
          uid: 'u1',
          key: 'salary',
          kind: 'field',
          size: 'medium',
          label: { is: 'Laun' },
        },
        {
          uid: 'u6',
          key: 'taxYear',
          kind: 'field',
          size: 'medium',
          label: { is: 'Tekjuár' },
        },
      ],
    },
  ],
  outputTotal: {
    uid: 'hero',
    key: 'total',
    label: { is: 'Samtals' },
  },
  outputSections: [],
}

const defaultedCalculationRequest = {
  query: GET_TAX_CALCULATOR_CALCULATION,
  variables: {
    input: {
      type: TaxCalculatorType.ChildBenefit,
      values: [
        { key: 'salary', value: { numberValue: 500000 } },
        { key: 'taxYear', value: { numberValue: 2026 } },
      ],
    },
  },
}

const slice = (
  configJson: CalculatorSlice['configJson'] = config,
): CalculatorSlice => ({
  id: 'slice-1',
  calculatorType: TaxCalculatorType.ChildBenefit,
  configJson,
})

const renderSlice = (
  mocks: readonly MockedResponse[],
  sliceProps: CalculatorSlice = slice(),
) =>
  render(
    <MockedProvider mocks={mocks} addTypename={false}>
      <I18n locale="is" translations={{}}>
        <Calculator slice={sliceProps} />
      </I18n>
    </MockedProvider>,
  )

describe('Calculator', () => {
  let warn: jest.SpyInstance

  beforeEach(() => {
    warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined)
  })

  afterEach(() => warn.mockRestore())

  it('shows a skeleton until the metadata arrives', () => {
    const { container } = renderSlice([{ request, result: { data: metadata } }])

    /* Four 64px bars -- asserted rather than just "no form yet", which would
     * also pass if the slice rendered nothing at all. */
    expect(container.querySelectorAll('[style*="64px"]').length).toBe(4)
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('shows the load error when the metadata query fails', async () => {
    renderSlice([{ request, error: new Error('nope') }])

    expect(
      await screen.findByText('Ekki tókst að sækja reiknivélina'),
    ).toBeTruthy()
  })

  it('renders the input sections in the authored order', async () => {
    renderSlice([{ request, result: { data: metadata } }])

    await screen.findByText('Tekjur')

    /* `Text variant="h4"` renders a styled paragraph, not a heading element, so
     * the order is read off the document text rather than off heading roles. */
    const text = document.body.textContent ?? ''

    expect(text.indexOf('Tekjur')).toBeGreaterThanOrEqual(0)
    expect(text.indexOf('Tekjur')).toBeLessThan(text.indexOf('Bæta við'))
  })

  it('omits unlabelled and stale fields without leaving an empty column behind', async () => {
    const { container } = renderSlice([{ request, result: { data: metadata } }])

    await screen.findByText('Laun')

    /* Three fields are configured in the first section; only `salary` may
     * render, and the other two must take their columns with them. */
    /* Coupled to island-ui's generated class name, but loudly: the assertion
     * below fails rather than silently passing if the selector stops matching. */
    const row = container.querySelector('[class*="gridRow"]')

    expect(row).not.toBeNull()
    expect(row?.children.length).toBe(1)
    expect(container.querySelectorAll('input').length).toBe(2) // field + toggle
    expect(screen.getByText('Laun')).toBeTruthy()
    /* The stale key's authored label must not reach the page either. */
    expect(screen.queryByText('Horfið')).toBeNull()
  })

  it('renders a text row in its authored place among the fields', async () => {
    renderSlice(
      [{ request, result: { data: metadata } }],
      slice({
        ...config,
        inputSections: [
          {
            key: 'income',
            fields: [
              {
                uid: 't1',
                kind: 'content',
                content: { is: 'Fyrir **texti**' },
              },
              {
                uid: 'u1',
                kind: 'field',
                key: 'salary',
                size: 'medium',
                label: { is: 'Laun' },
              },
              { uid: 't2', kind: 'content', content: { is: 'Eftir texti' } },
            ],
          },
        ],
      }),
    )

    await screen.findByText('Laun')

    const text = document.body.textContent ?? ''

    expect(screen.getByText('texti', { selector: 'strong' })).toBeTruthy()
    expect(text.indexOf('Fyrir')).toBeLessThan(text.indexOf('Laun'))
    expect(text.indexOf('Laun')).toBeLessThan(text.indexOf('Eftir texti'))
  })

  it('renders a section description as markdown', async () => {
    renderSlice(
      [{ request, result: { data: metadata } }],
      slice({
        ...config,
        inputSections: [
          {
            ...config.inputSections[0],
            description: { is: 'Sjá **leiðbeiningar**' },
          },
        ],
      }),
    )

    expect(
      await screen.findByText('leiðbeiningar', { selector: 'strong' }),
    ).toBeTruthy()
  })

  it('fills an input token in a form text row as the visitor types', async () => {
    renderSlice(
      [{ request, result: { data: metadata } }],
      slice({
        ...config,
        inputSections: [
          {
            ...config.inputSections[0],
            fields: [
              ...config.inputSections[0].fields,
              {
                uid: 't1',
                kind: 'content',
                content: { is: 'Þú slóst inn {{input.salary}}' },
              },
            ],
          },
        ],
      }),
    )

    await screen.findByText('Laun')
    expect(screen.queryByText(/Þú slóst inn/)).toBeNull()

    fillSalary()

    expect(await screen.findByText('Þú slóst inn 500.000 kr.')).toBeTruthy()
  })

  it('keeps the submitted input in result text until recalculated', async () => {
    renderSlice(
      [
        { request, result: { data: metadata } },
        { request: calculationRequest, result: { data: calculationResult } },
      ],
      slice({
        ...config,
        outputSections: [
          {
            ...config.outputSections[0],
            fields: [
              ...config.outputSections[0].fields,
              {
                uid: 'oc1',
                kind: 'content',
                content: { is: 'Reiknað út frá {{input.salary}}' },
              },
            ],
          },
        ],
      }),
    )

    await screen.findByText('Laun')
    fillSalary()
    fireEvent.click(await screen.findByRole('button'))

    expect(await screen.findByText('Reiknað út frá 500.000 kr.')).toBeTruthy()

    fillSalary('600000')

    await waitFor(() =>
      expect(
        screen.getByText('120.000 kr.').closest('[class*="opacity_0.5"]'),
      ).not.toBeNull(),
    )
    expect(screen.getByText('Reiknað út frá 500.000 kr.')).toBeTruthy()
  })

  it('shows and announces the empty result when every row waits on a missing value', async () => {
    renderSlice(
      [
        { request, result: { data: metadata } },
        { request: calculationRequest, result: { data: calculationResult } },
      ],
      slice({
        ...config,
        outputTotal: {
          uid: 'hero',
          key: 'notReturned',
          label: { is: 'Ekki skilað' },
        },
        outputSections: [
          {
            key: 'result',
            fields: [
              {
                uid: 'o1',
                kind: 'value',
                key: 'total',
                label: { is: 'Samtals fyrir {{input.childCount}} börn' },
              },
            ],
          },
        ],
      }),
    )

    await screen.findByText('Laun')
    fillSalary()
    fireEvent.click(await screen.findByRole('button'))

    expect(
      await screen.findByText(
        'Engin niðurstaða fannst fyrir þessar forsendur',
        {
          selector: ':not([role="status"] *)',
        },
      ),
    ).toBeTruthy()
    expect(screen.queryByText('120.000 kr.')).toBeNull()
    expect(screen.getByRole('status').textContent).toBe(
      'Engin niðurstaða fannst fyrir þessar forsendur',
    )
  })

  it('hides a section whose fields are all omitted, text rows and all', async () => {
    renderSlice(
      [{ request, result: { data: metadata } }],
      slice({
        ...config,
        inputSections: [
          ...config.inputSections,
          {
            key: 'stale',
            title: { is: 'Úrelt' },
            fields: [
              { uid: 't1', kind: 'content', content: { is: 'Skýring' } },
              {
                uid: 'u9',
                kind: 'field',
                key: 'alsoGone',
                size: 'medium',
                label: { is: 'Horfið' },
              },
            ],
          },
        ],
      }),
    )

    await screen.findByText('Laun')

    expect(screen.queryByText('Úrelt')).toBeNull()
    expect(screen.queryByText('Skýring')).toBeNull()
  })

  it('hides a toggled section body until the toggle is on', async () => {
    renderSlice([{ request, result: { data: metadata } }])

    await screen.findByText('Laun')

    expect(screen.getByText('Bæta við')).toBeTruthy()
    expect(screen.queryByText('Annað')).toBeNull()
  })

  it('reveals a toggled section body once the toggle is switched on', async () => {
    renderSlice([{ request, result: { data: metadata } }])

    await screen.findByText('Laun')
    expect(screen.queryByText('Annað')).toBeNull()

    fireEvent.click(screen.getByRole('checkbox'))

    expect(await screen.findByText('Annað')).toBeTruthy()
    expect(screen.getByText('Börn')).toBeTruthy()
  })

  it('removes a gated section outright while its gate is shut', async () => {
    renderSlice([{ request, result: { data: metadata } }], slice(gatedConfig()))

    await screen.findByText('Laun')

    expect(screen.queryByText('Hlið')).toBeNull()
  })

  it('keeps a disableOnly gated section visible, with its controls dead', async () => {
    const { container } = renderSlice(
      [{ request, result: { data: metadata } }],
      slice(gatedConfig({ disableOnly: true })),
    )

    await screen.findByText('Laun')

    expect(screen.getByText('Hlið')).toBeTruthy()

    /* The section renders, but its own control is dead -- while the ungated
     * section's control stays live. */
    expect(screen.getByLabelText('Athugasemd').hasAttribute('disabled')).toBe(
      true,
    )
    expect(
      container.querySelectorAll('input:not([disabled])').length,
    ).toBeGreaterThan(0)
  })

  it('warns about the omissions in development, naming every key', async () => {
    renderSlice([{ request, result: { data: metadata } }])

    await screen.findByText('Laun')
    await waitFor(() => expect(warn).toHaveBeenCalled())

    const messages = warn.mock.calls.map(([message]) => String(message))

    expect(messages.some((m) => m.includes('renamedAway'))).toBe(true)
    expect(messages.some((m) => m.includes('isMarried'))).toBe(true)
  })

  it('renders nothing and logs the zod issues when the config does not parse', async () => {
    const { container } = renderSlice(
      [{ request, result: { data: metadata } }],
      slice({ inputSections: 'not an array' }),
    )

    expect(container.firstChild).toBeNull()
    await waitFor(() => expect(warn).toHaveBeenCalled())
    expect(
      warn.mock.calls.some(([message]) =>
        String(message).includes('inputSections'),
      ),
    ).toBe(true)
  })

  it('keeps submit disabled until every required applicable value is present', async () => {
    renderSlice([{ request, result: { data: metadata } }])

    await screen.findByText('Laun')

    const submit = screen.getByRole('button')
    expect(submit.hasAttribute('disabled')).toBe(true)

    fillSalary()

    await waitFor(() => expect(submit.hasAttribute('disabled')).toBe(false))
  })

  it('explains why submit is disabled when a required field is not configured', async () => {
    renderSlice([
      {
        request,
        result: {
          data: {
            taxCalculator: {
              ...metadata.taxCalculator,
              inputFields: [
                ...metadata.taxCalculator.inputFields,
                {
                  __typename: 'TaxCalculatorStringInputField',
                  key: 'missingRequiredField',
                  type: TaxCalculatorInputFieldType.String,
                  required: true,
                  dependsOn: null,
                },
              ],
            },
          },
        },
      },
    ])

    await screen.findByText('Laun')
    fillSalary()

    expect(
      await screen.findByText(
        'Ekki er hægt að reikna þar sem nauðsynlega reiti vantar í reiknivélina.',
      ),
    ).toBeTruthy()
    expect(screen.getByRole('button').hasAttribute('disabled')).toBe(true)
  })

  it('renders the calculation through the configured output sections', async () => {
    renderSlice([
      { request, result: { data: metadata } },
      { request: calculationRequest, result: { data: calculationResult } },
    ])

    await screen.findByText('Laun')
    fillSalary()
    fireEvent.click(await screen.findByRole('button'))

    expect(await screen.findByText('Niðurstaða reiknings')).toBeTruthy()
    expect(screen.getByText('120.000 kr.')).toBeTruthy()
  })

  it('submits a defaulted field the visitor never touched at its default', async () => {
    renderSlice(
      [
        { request, result: { data: defaultedYearMetadata } },
        {
          request: defaultedCalculationRequest,
          result: { data: calculationResult },
        },
      ],
      slice(defaultedYearConfig),
    )

    await screen.findByText('Laun')
    fillSalary()

    const submit = screen.getByRole('button')
    await waitFor(() => expect(submit.hasAttribute('disabled')).toBe(false))
    fireEvent.click(submit)

    expect(await screen.findByText('120.000 kr.')).toBeTruthy()
  })

  it('states the contract range when the calculation rejects a value', async () => {
    renderSlice([
      { request, result: { data: rangedSalaryMetadata } },
      {
        request: calculationRequest,
        result: {
          data: {
            taxCalculatorCalculate: {
              calculation: null,
              errors: [
                {
                  code: TaxCalculatorCalculationErrorCode.InvalidValue,
                  key: 'salary',
                  message: 'x',
                },
              ],
            },
          },
        },
      },
    ])

    await screen.findByText('Laun')
    fillSalary()
    fireEvent.click(await screen.findByRole('button'))

    expect(
      await screen.findByText('Sláðu inn heila tölu á bilinu 0 til 100'),
    ).toBeTruthy()
    expect(screen.getByRole('status').textContent).toBe(
      'Leiðréttu villur í reitunum',
    )
  })

  it('states a fractional contract range without the whole-number wording', async () => {
    renderSlice([
      { request, result: { data: fractionalRangedSalaryMetadata } },
      {
        request: calculationRequest,
        result: {
          data: {
            taxCalculatorCalculate: {
              calculation: null,
              errors: [
                {
                  code: TaxCalculatorCalculationErrorCode.InvalidValue,
                  key: 'salary',
                  message: 'x',
                },
              ],
            },
          },
        },
      },
    ])

    await screen.findByText('Laun')
    fillSalary()
    fireEvent.click(await screen.findByRole('button'))

    expect(
      await screen.findByText('Sláðu inn tölu á bilinu 0 til 100'),
    ).toBeTruthy()
  })

  it('leaves the int32 upper bound out of the range message', async () => {
    renderSlice([
      { request, result: { data: int32SalaryMetadata } },
      {
        request: calculationRequest,
        result: {
          data: {
            taxCalculatorCalculate: {
              calculation: null,
              errors: [
                {
                  code: TaxCalculatorCalculationErrorCode.InvalidValue,
                  key: 'salary',
                  message: 'x',
                },
              ],
            },
          },
        },
      },
    ])

    await screen.findByText('Laun')
    fillSalary()
    fireEvent.click(await screen.findByRole('button'))

    expect(
      await screen.findByText('Sláðu inn heila tölu sem er 0 eða hærri'),
    ).toBeTruthy()
  })

  it('states an upper bound alone', async () => {
    renderSlice([
      { request, result: { data: maxOnlySalaryMetadata } },
      {
        request: calculationRequest,
        result: {
          data: {
            taxCalculatorCalculate: {
              calculation: null,
              errors: [
                {
                  code: TaxCalculatorCalculationErrorCode.InvalidValue,
                  key: 'salary',
                  message: 'x',
                },
              ],
            },
          },
        },
      },
    ])

    await screen.findByText('Laun')
    fillSalary()
    fireEvent.click(await screen.findByRole('button'))

    expect(
      await screen.findByText('Sláðu inn heila tölu sem er 100 eða lægri'),
    ).toBeTruthy()
  })

  it('falls back to the invalid-value message when both bounds are int32 limits', async () => {
    renderSlice([
      { request, result: { data: unboundedInt32SalaryMetadata } },
      {
        request: calculationRequest,
        result: {
          data: {
            taxCalculatorCalculate: {
              calculation: null,
              errors: [
                {
                  code: TaxCalculatorCalculationErrorCode.InvalidValue,
                  key: 'salary',
                  message: 'x',
                },
              ],
            },
          },
        },
      },
    ])

    await screen.findByText('Laun')
    fillSalary()
    fireEvent.click(await screen.findByRole('button'))

    expect(await screen.findByText('Ógilt gildi')).toBeTruthy()
  })

  it('states a year range without a thousands separator', async () => {
    renderSlice(
      [
        { request, result: { data: defaultedYearMetadata } },
        {
          request: defaultedCalculationRequest,
          result: {
            data: {
              taxCalculatorCalculate: {
                calculation: null,
                errors: [
                  {
                    code: TaxCalculatorCalculationErrorCode.InvalidValue,
                    key: 'taxYear',
                    message: 'x',
                  },
                ],
              },
            },
          },
        },
      ],
      slice(defaultedYearConfig),
    )

    await screen.findByText('Laun')
    fillSalary()

    const submit = screen.getByRole('button')
    await waitFor(() => expect(submit.hasAttribute('disabled')).toBe(false))
    fireEvent.click(submit)

    expect(
      await screen.findByText('Sláðu inn heila tölu á bilinu 2019 til 2026'),
    ).toBeTruthy()
  })

  it('formats the headline total by its configured numberType', async () => {
    renderSlice(
      [
        { request, result: { data: metadata } },
        { request: calculationRequest, result: { data: calculationResult } },
      ],
      slice({
        ...config,
        outputTotal: {
          ...config.outputTotal,
          numberType: 'percentage',
        },
      }),
    )

    await screen.findByText('Laun')
    fillSalary()
    fireEvent.click(await screen.findByRole('button'))

    expect(await screen.findByText('692.762%')).toBeTruthy()
  })

  it('renders the total as the result heading, above the sections', async () => {
    const { container } = renderSlice([
      { request, result: { data: metadata } },
      { request: calculationRequest, result: { data: calculationResult } },
    ])

    await screen.findByText('Laun')
    fillSalary()
    fireEvent.click(await screen.findByRole('button'))

    expect(await screen.findByText('Heildarlaun eftir frádrátt')).toBeTruthy()
    expect(screen.getByText('692.762 kr.')).toBeTruthy()

    const text = container.textContent ?? ''
    expect(text.indexOf('Heildarlaun eftir frádrátt')).toBeLessThan(
      text.indexOf('Niðurstaða reiknings'),
    )
  })

  it('keeps the result area when only the total survives', async () => {
    const onlyTotal = {
      ...calculationResult,
      taxCalculatorCalculate: {
        ...calculationResult.taxCalculatorCalculate,
        calculation: {
          ...calculationResult.taxCalculatorCalculate.calculation,
          values:
            calculationResult.taxCalculatorCalculate.calculation.values.filter(
              (value) => value.key === 'netTotal',
            ),
        },
      },
    }

    renderSlice([
      { request, result: { data: metadata } },
      { request: calculationRequest, result: { data: onlyTotal } },
    ])

    await screen.findByText('Laun')
    fillSalary()
    fireEvent.click(await screen.findByRole('button'))

    expect(await screen.findByText('692.762 kr.')).toBeTruthy()
    expect(screen.queryByText('Niðurstaða reiknings')).toBeNull()
  })

  it('switches the submit label to recalculate once a result is shown', async () => {
    renderSlice([
      { request, result: { data: metadata } },
      { request: calculationRequest, result: { data: calculationResult } },
    ])

    await screen.findByText('Laun')
    expect(screen.getByRole('button').textContent).toContain('Reikna')

    fillSalary()
    fireEvent.click(await screen.findByRole('button'))
    await screen.findByText('120.000 kr.')

    expect(screen.getByRole('button').textContent).toContain('Endurreikna')
  })

  /* The visible result must not pass for the visible inputs once they change. */
  it('keeps the previous result, faded, until recalculated', async () => {
    renderSlice([
      { request, result: { data: metadata } },
      { request: calculationRequest, result: { data: calculationResult } },
    ])

    await screen.findByText('Laun')
    fillSalary()
    fireEvent.click(await screen.findByRole('button'))
    const total = await screen.findByText('120.000 kr.')

    expect(total.closest('[class*="opacity_0.5"]')).toBeNull()
    expect(
      screen.queryByText('Niðurstöður eru úreltar, reiknaðu aftur'),
    ).toBeNull()

    fillSalary('600000')

    await waitFor(() =>
      expect(
        screen.getByText('120.000 kr.').closest('[class*="opacity_0.5"]'),
      ).not.toBeNull(),
    )
    expect(
      screen.getAllByText('Niðurstöður eru úreltar, reiknaðu aftur'),
    ).toHaveLength(2)
    expect(screen.getByRole('status').textContent).toBe(
      'Niðurstöður eru úreltar, reiknaðu aftur',
    )
  })

  it('announces the calculation and its result in a status region', async () => {
    renderSlice([
      { request, result: { data: metadata } },
      {
        request: calculationRequest,
        result: { data: calculationResult },
        delay: 50,
      },
    ])

    await screen.findByText('Laun')
    fillSalary()
    const submit = screen.getByRole('button')
    await waitFor(() => expect(submit.hasAttribute('disabled')).toBe(false))
    fireEvent.click(submit)

    const status = screen.getByRole('status')
    await waitFor(() => expect(status.textContent).toBe('Reiknar…'))
    await waitFor(() =>
      expect(status.textContent).toBe('Niðurstöður reiknaðar'),
    )
  })

  it('shows a busy skeleton while recalculating, then replaces the values', async () => {
    const { container } = renderSlice([
      { request, result: { data: metadata } },
      { request: calculationRequest, result: { data: calculationResult } },
      {
        request: recalculationRequest,
        result: { data: recalculationResult },
        delay: 50,
      },
    ])

    await screen.findByText('Laun')
    fillSalary()
    fireEvent.click(await screen.findByRole('button'))
    await screen.findByText('120.000 kr.')

    fillSalary('600000')
    const submit = screen.getByRole('button')
    await waitFor(() => expect(submit.hasAttribute('disabled')).toBe(false))
    fireEvent.click(submit)

    await waitFor(() =>
      expect(container.querySelector('[aria-busy="true"]')).not.toBeNull(),
    )
    expect(screen.queryByText('120.000 kr.')).toBeNull()

    expect(await screen.findByText('150.000 kr.')).toBeTruthy()
    expect(container.querySelector('[aria-busy="true"]')).toBeNull()
  })

  it('clears the previous result when a recalculation fails', async () => {
    renderSlice([
      { request, result: { data: metadata } },
      { request: calculationRequest, result: { data: calculationResult } },
      { request: recalculationRequest, error: new Error('RSK is down') },
    ])

    await screen.findByText('Laun')
    fillSalary()
    fireEvent.click(await screen.findByRole('button'))
    await screen.findByText('120.000 kr.')

    fillSalary('600000')
    const submit = screen.getByRole('button')
    await waitFor(() => expect(submit.hasAttribute('disabled')).toBe(false))
    fireEvent.click(submit)

    expect(await screen.findByTestId('alertMessage')).toHaveProperty(
      'textContent',
      'Ekki tókst að reikna',
    )
    expect(screen.queryByText('120.000 kr.')).toBeNull()
  })

  it('attaches a field-keyed domain error to its own control', async () => {
    renderSlice([
      { request, result: { data: metadata } },
      {
        request: calculationRequest,
        result: {
          data: {
            taxCalculatorCalculate: {
              calculation: null,
              errors: [
                {
                  code: TaxCalculatorCalculationErrorCode.InvalidValue,
                  key: 'salary',
                  message: 'salary must be positive',
                },
              ],
            },
          },
        },
      },
    ])

    await screen.findByText('Laun')
    fillSalary()
    fireEvent.click(await screen.findByRole('button'))

    expect(await screen.findByText('Ógilt gildi')).toBeTruthy()
    /* On the control, not in the result area. */
    expect(screen.queryByTestId('alertMessage')).toBeNull()
    /* The form values stay visible through a failure. */
    expect(salaryInput().value).toBe('500.000 kr.')
  })

  it('shows a result-area alert when the calculation itself fails', async () => {
    renderSlice([
      { request, result: { data: metadata } },
      { request: calculationRequest, error: new Error('RSK is down') },
    ])

    await screen.findByText('Laun')
    fillSalary()
    fireEvent.click(await screen.findByRole('button'))

    expect(await screen.findByTestId('alertMessage')).toHaveProperty(
      'textContent',
      'Ekki tókst að reikna',
    )
    expect(salaryInput().value).toBe('500.000 kr.')
  })

  it('announces a failed calculation in the status region', async () => {
    renderSlice([
      { request, result: { data: metadata } },
      { request: calculationRequest, error: new Error('RSK is down') },
    ])

    await screen.findByText('Laun')
    fillSalary()
    fireEvent.click(await screen.findByRole('button'))

    await waitFor(() =>
      expect(screen.getByRole('status').textContent).toBe(
        'Ekki tókst að reikna',
      ),
    )
  })

  /* The button is what prevents a double submit, and island-ui's `Button`
   * derives `disabled` from `loading`, so the in-flight state is asserted on
   * the rendered attribute rather than on a prop. */
  it('disables submit while the calculation is in flight', async () => {
    renderSlice([
      { request, result: { data: metadata } },
      {
        request: calculationRequest,
        result: { data: calculationResult },
        delay: 50,
      },
    ])

    await screen.findByText('Laun')
    fillSalary()

    const submit = await screen.findByRole('button')
    await waitFor(() => expect(submit.hasAttribute('disabled')).toBe(false))

    fireEvent.click(submit)

    await waitFor(() => expect(submit.hasAttribute('disabled')).toBe(true))
    expect(await screen.findByText('120.000 kr.')).toBeTruthy()
  })

  /* An error keyed to a field that renders but is not submitted has nowhere a
   * visitor could act on, so it belongs in the result area. */
  it('falls back to the alert for an error keyed to a field out of play', async () => {
    renderSlice(
      [
        { request, result: { data: metadata } },
        {
          request: calculationRequest,
          result: {
            data: {
              taxCalculatorCalculate: {
                calculation: null,
                errors: [
                  {
                    code: TaxCalculatorCalculationErrorCode.MissingRequiredValue,
                    key: 'note',
                    message: 'note is required',
                  },
                ],
              },
            },
          },
        },
      ],
      slice(gatedConfig({ disableOnly: true })),
    )

    await screen.findByText('Laun')
    fillSalary()
    fireEvent.click(await screen.findByRole('button'))

    /* `note` renders, disabled, inside the shut gate -- and the message is in
     * the result area rather than on that dead control. Asserted on the alert
     * itself: attached to the control, the same text would still be in the
     * document and the test would pass either way. */
    const alert = await screen.findByTestId('alertMessage')

    expect(alert.textContent).toContain('Ógilt gildi')
    expect(screen.getByLabelText('Athugasemd').hasAttribute('disabled')).toBe(
      true,
    )
  })
})
