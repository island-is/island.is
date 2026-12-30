import type {
  CalculatorConfig,
  CalculatorNumberType,
} from '@island.is/tax-calculators'
import {
  TaxCalculatorInputFieldSemantic,
  TaxCalculatorInputFieldType,
  TaxCalculatorOutputFieldSemantic,
  TaxCalculatorOutputFieldType,
} from '@island.is/web/graphql/schema'

import type { OutputFieldContract } from '../contract'
import type { ApplicableField, ApplicableFields } from './applicability'
import {
  collectInputTokenValues,
  collectOutputTokenValues,
  resolveCalculatorText,
} from './tokens'

const entry = (
  key: string,
  type: TaxCalculatorInputFieldType,
  extra: {
    semantic?: TaxCalculatorInputFieldSemantic
    optionLabels?: Record<string, { is: string }>
    numberType?: CalculatorNumberType
    disabled?: boolean
  } = {},
): [string, ApplicableField] => [
  key,
  {
    field: {
      uid: key,
      kind: 'field',
      key,
      size: 'medium',
      label: { is: key },
      optionLabelsEnabled: Boolean(extra.optionLabels),
      optionLabels: extra.optionLabels,
      numberType: extra.numberType,
    },
    contractField: {
      key,
      type,
      semantic: extra.semantic,
      required: false,
    },
    label: key,
    disabled: extra.disabled ?? false,
  },
]

describe('collectInputTokenValues', () => {
  const applicable: ApplicableFields = new Map([
    entry('salary', TaxCalculatorInputFieldType.Number, {
      semantic: TaxCalculatorInputFieldSemantic.Currency,
    }),
    entry('month', TaxCalculatorInputFieldType.Number, {
      semantic: TaxCalculatorInputFieldSemantic.Month,
    }),
    entry('status', TaxCalculatorInputFieldType.Select, {
      optionLabels: { MARRIED: { is: 'Í hjúskap' } },
    }),
    entry('hasCar', TaxCalculatorInputFieldType.Boolean),
    entry('note', TaxCalculatorInputFieldType.String),
    entry('empty', TaxCalculatorInputFieldType.Number),
    entry('dead', TaxCalculatorInputFieldType.String, { disabled: true }),
    entry('rate', TaxCalculatorInputFieldType.Number, {
      semantic: TaxCalculatorInputFieldSemantic.Percentage,
    }),
    entry('year', TaxCalculatorInputFieldType.Number, {
      semantic: TaxCalculatorInputFieldSemantic.Year,
    }),
    entry('children', TaxCalculatorInputFieldType.Number, {
      semantic: TaxCalculatorInputFieldSemantic.Count,
      numberType: 'currency',
    }),
    entry('badMonth', TaxCalculatorInputFieldType.Number, {
      semantic: TaxCalculatorInputFieldSemantic.Month,
    }),
    entry('typing', TaxCalculatorInputFieldType.Number),
    entry('born', TaxCalculatorInputFieldType.Date),
    entry('badDate', TaxCalculatorInputFieldType.Date),
  ])

  const tokens = collectInputTokenValues(
    applicable,
    {
      salary: '500000',
      month: '3',
      status: 'MARRIED',
      hasCar: true,
      note: 'texti',
      empty: '',
      dead: 'ekki',
      rate: '12.5',
      year: '2026',
      children: '1500',
      badMonth: '13',
      typing: '-',
      born: '2026-03-05',
      badDate: 'ekki dagsetning',
    },
    'is',
  )

  it('formats each input by its type', () => {
    expect(tokens.get('salary')).toBe('500.000 kr.')
    expect(tokens.get('month')).toBe('mars')
    expect(tokens.get('status')).toBe('Í hjúskap')
    expect(tokens.get('hasCar')).toBe('Já')
    expect(tokens.get('note')).toBe('texti')
    expect(tokens.get('rate')).toBe('12,5%')
    expect(tokens.get('year')).toBe('2026')
    expect(tokens.get('born')).toContain('2026')
  })

  it('formats by the configured numberType over the contract semantic', () => {
    expect(tokens.get('children')).toBe('1.500 kr.')
  })

  it('leaves out empty and disabled inputs', () => {
    expect(tokens.has('empty')).toBe(false)
    expect(tokens.has('dead')).toBe(false)
  })

  it('leaves out values that cannot be formatted', () => {
    expect(tokens.has('badMonth')).toBe(false)
    expect(tokens.has('typing')).toBe(false)
    expect(tokens.has('badDate')).toBe(false)
  })
})

describe('collectOutputTokenValues', () => {
  const contract: OutputFieldContract = new Map([
    [
      'amount',
      {
        key: 'amount',
        type: TaxCalculatorOutputFieldType.Number,
        semantic: TaxCalculatorOutputFieldSemantic.Currency,
      },
    ],
    [
      'total',
      {
        key: 'total',
        type: TaxCalculatorOutputFieldType.Number,
      },
    ],
    [
      'rows',
      { key: 'rows', type: TaxCalculatorOutputFieldType.Array, itemFields: [] },
    ],
    [
      'share',
      {
        key: 'share',
        type: TaxCalculatorOutputFieldType.Number,
        semantic: TaxCalculatorOutputFieldSemantic.Percentage,
      },
    ],
  ])

  const config: CalculatorConfig = {
    inputSections: [],
    outputTotal: {
      uid: 'hero',
      key: 'total',
      label: { is: 'Samtals' },
      numberType: 'currency',
    },
    outputSections: [
      {
        key: 'result',
        fields: [
          {
            uid: 'o1',
            kind: 'value',
            key: 'amount',
            label: { is: 'Upphæð' },
            numberType: 'plain',
          },
        ],
      },
    ],
  }

  const tokens = collectOutputTokenValues(
    config,
    contract,
    new Map([
      [
        'amount',
        {
          key: 'amount',
          type: TaxCalculatorOutputFieldType.Number,
          numberValue: 12345,
        },
      ],
      [
        'total',
        {
          key: 'total',
          type: TaxCalculatorOutputFieldType.Number,
          numberValue: 12345,
        },
      ],
      [
        'rows',
        {
          key: 'rows',
          type: TaxCalculatorOutputFieldType.Array,
          arrayValue: [],
        },
      ],
      [
        'share',
        {
          key: 'share',
          type: TaxCalculatorOutputFieldType.Number,
          numberValue: 31.45,
        },
      ],
    ]),
    'is',
  )

  it('formats by the placed field before the total and the contract', () => {
    expect(tokens.get('amount')).toBe('12.345')
    expect(tokens.get('total')).toBe('12.345 kr.')
  })

  it('falls back to the contract semantic for an unplaced output', () => {
    expect(tokens.get('share')).toBe('31,45%')
  })

  it('leaves out array and object outputs', () => {
    expect(tokens.has('rows')).toBe(false)
  })
})

describe('resolveCalculatorText', () => {
  const tokens = {
    input: new Map([['note', '*a* <b>']]),
    output: new Map([['amount', '1.000 kr.']]),
  }

  it('fills every token', () => {
    expect(
      resolveCalculatorText('{{output.amount}} / {{ input.note }}', tokens),
    ).toBe('1.000 kr. / *a* <b>')
  })

  it('returns undefined when a token has no value', () => {
    expect(
      resolveCalculatorText('{{output.amount}} {{input.missing}}', tokens),
    ).toBeUndefined()
  })

  it('escapes values for markdown', () => {
    expect(
      resolveCalculatorText('{{input.note}}', tokens, { markdown: true }),
    ).toBe('\\*a\\* \\<b\\>')
  })

  it('escapes backslashes, entities, links and emails', () => {
    const escaped = (value: string) =>
      resolveCalculatorText(
        '{{input.value}}',
        { input: new Map([['value', value]]), output: new Map() },
        { markdown: true },
      )

    expect(escaped('a\\b')).toBe('a\\\\b')
    expect(escaped('&amp;')).toBe('\\&amp;')
    expect(escaped('http://x.is')).toBe('http\\://x\\.is')
    expect(escaped('a@b.is')).toBe('a\\@b\\.is')
  })
})
