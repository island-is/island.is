import { render, screen } from '@testing-library/react'

import type { CalculatorConfig } from '@island.is/tax-calculators'
import {
  TaxCalculatorOutputFieldSemantic,
  TaxCalculatorOutputFieldType,
} from '@island.is/web/graphql/schema'

import type { OutputFieldContract } from '../contract'
import type { OutputValue } from '../utils/outputValues'
import type { CalculatorTokenValues } from '../utils/tokens'
import { CalculatorResults } from './CalculatorResults'

const contract: OutputFieldContract = new Map([
  [
    'total',
    {
      key: 'total',
      type: TaxCalculatorOutputFieldType.Number,
      semantic: TaxCalculatorOutputFieldSemantic.Currency,
    },
  ],
  [
    'rate',
    {
      key: 'rate',
      type: TaxCalculatorOutputFieldType.Number,
      semantic: TaxCalculatorOutputFieldSemantic.Percentage,
    },
  ],
  [
    'months',
    {
      key: 'months',
      type: TaxCalculatorOutputFieldType.Array,
      itemFields: [
        {
          key: 'month',
          type: TaxCalculatorOutputFieldType.Number,
          semantic: TaxCalculatorOutputFieldSemantic.Month,
        },
        {
          key: 'amount',
          type: TaxCalculatorOutputFieldType.Number,
          semantic: TaxCalculatorOutputFieldSemantic.Currency,
        },
      ],
    },
  ],
  [
    'quarters',
    {
      key: 'quarters',
      type: TaxCalculatorOutputFieldType.Object,
      itemFields: [
        {
          key: 'firstHalf',
          type: TaxCalculatorOutputFieldType.Number,
          semantic: TaxCalculatorOutputFieldSemantic.Currency,
        },
        {
          key: 'share',
          type: TaxCalculatorOutputFieldType.Number,
          semantic: TaxCalculatorOutputFieldSemantic.Count,
        },
      ],
    },
  ],
])

const values = (...entries: OutputValue[]) =>
  new Map(entries.map((entry) => [entry.key, entry]))

const noTokens = { input: new Map(), output: new Map() }

const renderResults = (
  outputSections: CalculatorConfig['outputSections'],
  lookup: Map<string, OutputValue>,
  tokens: CalculatorTokenValues = noTokens,
) =>
  render(
    <CalculatorResults
      config={{
        inputSections: [],
        outputTotal: {
          uid: 'hero',
          key: 'total',
          label: { is: 'Samtals' },
        },
        outputSections,
      }}
      contract={contract}
      values={lookup}
      tokens={tokens}
      locale="is"
    />,
  )

describe('CalculatorResults', () => {
  it('renders scalar values in the authored order, formatted by semantic', () => {
    renderResults(
      [
        {
          key: 'result',
          title: { is: 'Niðurstaða' },
          fields: [
            {
              uid: 'o1',
              kind: 'value',
              key: 'total',
              label: { is: 'Samtals' },
            },
            {
              uid: 'o2',
              kind: 'value',
              key: 'rate',
              label: { is: 'Hlutfall' },
            },
          ],
        },
      ],
      values(
        {
          key: 'total',
          type: TaxCalculatorOutputFieldType.Number,
          numberValue: 120000,
        },
        {
          key: 'rate',
          type: TaxCalculatorOutputFieldType.Number,
          numberValue: 31.45,
        },
      ),
    )

    const text = document.body.textContent ?? ''

    expect(screen.getByText('120.000 kr.')).toBeTruthy()
    expect(screen.getByText('31,45%')).toBeTruthy()
    expect(text.indexOf('Samtals')).toBeLessThan(text.indexOf('Hlutfall'))
  })

  it('renders array rows using the configured item field order', () => {
    renderResults(
      [
        {
          key: 'result',
          fields: [
            {
              uid: 'o1',
              kind: 'value',
              key: 'months',
              label: { is: 'Mánuðir' },
              itemFields: [
                { uid: 'i1', key: 'amount', label: { is: 'Upphæð' } },
                { uid: 'i2', key: 'month', label: { is: 'Mánuður' } },
              ],
            },
          ],
        },
      ],
      values({
        key: 'months',
        type: TaxCalculatorOutputFieldType.Array,
        arrayValue: [
          {
            values: [
              {
                key: 'month',
                type: TaxCalculatorOutputFieldType.Number,
                numberValue: 1,
              },
              {
                key: 'amount',
                type: TaxCalculatorOutputFieldType.Number,
                numberValue: 5000,
              },
            ],
          },
        ],
      }),
    )

    const text = document.body.textContent ?? ''

    expect(text.indexOf('Upphæð')).toBeLessThan(text.indexOf('Mánuður'))
    expect(screen.getByText('5.000 kr.')).toBeTruthy()
  })

  /* An empty list is a result, not a missing value: RSK ran the calculation and
   * it produced no rows. */
  it('renders an array field with no rows as its label alone', () => {
    renderResults(
      [
        {
          key: 'result',
          fields: [
            {
              uid: 'o1',
              kind: 'value',
              key: 'months',
              label: { is: 'Mánuðir' },
              itemFields: [
                { uid: 'i1', key: 'amount', label: { is: 'Upphæð' } },
              ],
            },
          ],
        },
      ],
      values({
        key: 'months',
        type: TaxCalculatorOutputFieldType.Array,
        arrayValue: [],
      }),
    )

    expect(screen.getByText('Mánuðir')).toBeTruthy()
    expect(screen.queryByText('Upphæð')).toBeNull()
  })

  it('omits unlabelled and stale rows, and the section they leave empty', () => {
    const { container } = renderResults(
      [
        {
          key: 'result',
          title: { is: 'Niðurstaða' },
          fields: [
            /* Labelled, but keyed to a field the calculator no longer carries. */
            {
              uid: 'o1',
              kind: 'value',
              key: 'renamedAway',
              label: { is: 'Horfið' },
            },
            /* In the contract and returned, but never labelled. */
            { uid: 'o2', kind: 'value', key: 'total' },
          ],
        },
      ],
      values({
        key: 'total',
        type: TaxCalculatorOutputFieldType.Number,
        numberValue: 1,
      }),
    )

    expect(container.firstChild).toBeNull()
    expect(screen.queryByText('Horfið')).toBeNull()
  })

  /* A key RSK returned nothing for is absent from the response entirely. */
  it('omits a row the calculation returned no value for', () => {
    renderResults(
      [
        {
          key: 'result',
          title: { is: 'Niðurstaða' },
          fields: [
            {
              uid: 'o1',
              kind: 'value',
              key: 'total',
              label: { is: 'Samtals' },
            },
            {
              uid: 'o2',
              kind: 'value',
              key: 'rate',
              label: { is: 'Hlutfall' },
            },
          ],
        },
      ],
      values({
        key: 'total',
        type: TaxCalculatorOutputFieldType.Number,
        numberValue: 1,
      }),
    )

    expect(screen.getByText('Samtals')).toBeTruthy()
    expect(screen.queryByText('Hlutfall')).toBeNull()
  })

  it('renders a section authored as prose alone', () => {
    renderResults(
      [
        {
          key: 'note',
          fields: [
            {
              uid: 'oc1',
              kind: 'content',
              content: { is: 'Athugið að þetta er áætlun.' },
            },
          ],
        },
      ],
      values(),
    )

    expect(screen.getByText('Athugið að þetta er áætlun.')).toBeTruthy()
  })

  it('renders prose in the authored position between two values', () => {
    const { container } = renderResults(
      [
        {
          key: 'result',
          fields: [
            {
              uid: 'o1',
              kind: 'value',
              key: 'total',
              label: { is: 'Samtals' },
            },
            {
              uid: 'oc1',
              kind: 'content',
              content: { is: 'Skýring á milli.' },
            },
            {
              uid: 'o2',
              kind: 'value',
              key: 'rate',
              label: { is: 'Hlutfall' },
            },
          ],
        },
      ],
      values(
        {
          key: 'total',
          type: TaxCalculatorOutputFieldType.Number,
          numberValue: 1,
        },
        {
          key: 'rate',
          type: TaxCalculatorOutputFieldType.Number,
          numberValue: 2,
        },
      ),
    )

    const text = container.textContent ?? ''
    expect(text.indexOf('Samtals')).toBeLessThan(
      text.indexOf('Skýring á milli.'),
    )
    expect(text.indexOf('Skýring á milli.')).toBeLessThan(
      text.indexOf('Hlutfall'),
    )
  })

  it('renders an object field as one row of its configured item fields', () => {
    renderResults(
      [
        {
          key: 'result',
          fields: [
            {
              uid: 'o1',
              kind: 'value',
              key: 'quarters',
              label: { is: 'Ársfjórðungar' },
              itemFields: [
                {
                  uid: 'i1',
                  key: 'firstHalf',
                  label: { is: 'Fyrri helmingur' },
                },
                {
                  uid: 'i2',
                  key: 'share',
                  label: { is: 'Hlutdeild' },
                  numberType: 'percentage',
                },
              ],
            },
          ],
        },
      ],
      values({
        key: 'quarters',
        type: TaxCalculatorOutputFieldType.Object,
        objectValue: {
          values: [
            {
              key: 'firstHalf',
              type: TaxCalculatorOutputFieldType.Number,
              numberValue: 5000,
            },
            {
              key: 'share',
              type: TaxCalculatorOutputFieldType.Number,
              numberValue: 31.45,
            },
          ],
        },
      }),
    )

    const text = document.body.textContent ?? ''

    expect(screen.getByText('5.000 kr.')).toBeTruthy()
    expect(screen.getByText('31,45%')).toBeTruthy()
    expect(text.indexOf('Fyrri helmingur')).toBeLessThan(
      text.indexOf('Hlutdeild'),
    )
    expect(screen.getByRole('group', { name: 'Ársfjórðungar' })).toBeTruthy()
    expect(screen.getAllByRole('term').map((el) => el.textContent)).toEqual([
      'Fyrri helmingur',
      'Hlutdeild',
    ])
  })

  it('renders an object field with no values as its label alone', () => {
    renderResults(
      [
        {
          key: 'result',
          fields: [
            {
              uid: 'o1',
              kind: 'value',
              key: 'quarters',
              label: { is: 'Ársfjórðungar' },
              itemFields: [
                {
                  uid: 'i1',
                  key: 'firstHalf',
                  label: { is: 'Fyrri helmingur' },
                },
              ],
            },
          ],
        },
      ],
      values({
        key: 'quarters',
        type: TaxCalculatorOutputFieldType.Object,
        objectValue: { values: [] },
      }),
    )

    expect(screen.getByText('Ársfjórðungar')).toBeTruthy()
    expect(screen.queryByText('Fyrri helmingur')).toBeNull()
  })

  it('omits a content row with no text for the active locale', () => {
    const { container } = renderResults(
      [
        {
          key: 'note',
          fields: [{ uid: 'oc1', kind: 'content', content: { is: '' } }],
        },
      ],
      values(),
    )

    expect(container.firstChild).toBeNull()
  })

  it('fills value tokens into a label and a content row', () => {
    renderResults(
      [
        {
          key: 'result',
          fields: [
            {
              uid: 'o1',
              kind: 'value',
              key: 'total',
              label: { is: 'Skerðing ({{input.childCount}} börn)' },
            },
            {
              uid: 'oc1',
              kind: 'content',
              content: { is: 'Hlutfall er **{{output.rate}}**' },
            },
          ],
        },
      ],
      values({
        key: 'total',
        type: TaxCalculatorOutputFieldType.Number,
        numberValue: 120000,
      }),
      {
        input: new Map([['childCount', '2']]),
        output: new Map([['rate', '31,45%']]),
      },
    )

    expect(screen.getByText('Skerðing (2 börn)')).toBeTruthy()
    expect(screen.getByText('31,45%', { selector: 'strong' })).toBeTruthy()
  })

  it('hides a row whose token has no value', () => {
    renderResults(
      [
        {
          key: 'result',
          fields: [
            {
              uid: 'o1',
              kind: 'value',
              key: 'total',
              label: { is: 'Samtals fyrir {{input.childCount}} börn' },
            },
            {
              uid: 'oc1',
              kind: 'content',
              content: { is: 'Hlutfall er {{output.rate}}' },
            },
            {
              uid: 'o2',
              kind: 'value',
              key: 'rate',
              label: { is: 'Hlutfall' },
            },
          ],
        },
      ],
      values(
        {
          key: 'total',
          type: TaxCalculatorOutputFieldType.Number,
          numberValue: 120000,
        },
        {
          key: 'rate',
          type: TaxCalculatorOutputFieldType.Number,
          numberValue: 31.45,
        },
      ),
    )

    expect(screen.queryByText('120.000 kr.')).toBeNull()
    expect(screen.queryByText(/Hlutfall er/)).toBeNull()
    expect(screen.getByText('Hlutfall')).toBeTruthy()
  })

  it('shows a reduction with a minus sign', () => {
    renderResults(
      [
        {
          key: 'result',
          fields: [
            {
              uid: 'o1',
              kind: 'value',
              key: 'total',
              label: { is: 'Skerðing' },
              reduction: true,
            },
          ],
        },
      ],
      values({
        key: 'total',
        type: TaxCalculatorOutputFieldType.Number,
        numberValue: 45000,
      }),
    )

    expect(screen.getByText('−45.000 kr.')).toBeTruthy()
  })

  it('renders a typed token value as plain text, not markup', () => {
    const { container } = renderResults(
      [
        {
          key: 'note',
          fields: [
            {
              uid: 'oc1',
              kind: 'content',
              content: { is: 'Athugasemd: {{input.note}}' },
            },
          ],
        },
      ],
      values(),
      {
        input: new Map([['note', 'http://x.is <b>feitt</b> *ekki*']]),
        output: new Map(),
      },
    )

    expect(container.querySelector('a, b, em')).toBeNull()
    expect(
      screen.getByText('Athugasemd: http://x.is <b>feitt</b> *ekki*'),
    ).toBeTruthy()
  })
})
