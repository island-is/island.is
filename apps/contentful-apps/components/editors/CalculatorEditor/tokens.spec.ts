import {
  hasUnknownTokens,
  inputTokenOptions,
  outputTokenOptions,
  unknownTokens,
} from './tokens'

jest.mock('../../../graphql/schema', () => ({
  TaxCalculatorInputFieldType: { Number: 'NUMBER', Select: 'SELECT' },
  TaxCalculatorOutputFieldType: {
    Number: 'NUMBER',
    Array: 'ARRAY',
    Object: 'OBJECT',
  },
}))

const inputContract = new Map([
  ['income', { key: 'income', type: 'NUMBER', required: false }],
  [
    'status',
    { key: 'status', type: 'SELECT', options: ['single'], required: false },
  ],
]) as never

const outputContract = new Map([
  ['total', { key: 'total', type: 'NUMBER' }],
  ['rate', { key: 'rate', type: 'NUMBER' }],
  ['rows', { key: 'rows', type: 'ARRAY', itemFields: [] }],
  ['details', { key: 'details', type: 'OBJECT', itemFields: [] }],
]) as never

describe('inputTokenOptions', () => {
  it('skips unplaced and unknown keys and falls back to the key without a label', () => {
    expect(
      inputTokenOptions(
        [
          {
            key: 's1',
            fields: [
              { uid: 'a', kind: 'field', key: 'income', size: 'medium' },
              { uid: 'b', kind: 'field', key: 'unknown', size: 'medium' },
              { uid: 'c', kind: 'field', key: '', size: 'medium' },
              { uid: 'd', kind: 'content', content: { is: 'Texti' } },
            ],
          },
        ],
        inputContract,
      ),
    ).toEqual([
      { source: 'input', key: 'income', label: 'income', placed: true },
    ])
  })
})

describe('outputTokenOptions', () => {
  it('excludes array and object outputs and prefers a placed label', () => {
    expect(
      outputTokenOptions(
        [
          {
            key: 's1',
            fields: [
              {
                uid: 'a',
                kind: 'value',
                key: 'total',
                label: { is: 'Samtals' },
              },
            ],
          },
        ],
        outputContract,
      ),
    ).toEqual([
      { source: 'output', key: 'total', label: 'Samtals', placed: true },
      { source: 'output', key: 'rate', label: 'rate', placed: false },
    ])
  })
})

describe('unknownTokens', () => {
  it('returns de-duplicated normalized tokens that have no matching option', () => {
    expect(
      unknownTokens(
        '{{ input.income }} {{output.total}} {{output.total}} {{input.nope}}',
        [{ source: 'input', key: 'income', label: 'Tekjur', placed: true }],
      ),
    ).toEqual(['{{output.total}}', '{{input.nope}}'])
  })

  it('does not report a scalar output that is not placed', () => {
    const options = outputTokenOptions(
      [
        {
          key: 's1',
          fields: [
            { uid: 'a', kind: 'value', key: 'total', label: { is: 'Samtals' } },
          ],
        },
      ],
      outputContract,
    )
    expect(unknownTokens('{{output.rate}} {{output.total}}', options)).toEqual(
      [],
    )
  })

  it('reports unknown tokens in either locale', () => {
    expect(
      hasUnknownTokens({ is: 'Ok', en: '{{output.total}}' }, [
        { source: 'input', key: 'income', label: 'Tekjur', placed: true },
      ]),
    ).toBe(true)
    expect(
      hasUnknownTokens({ is: '{{input.income}}' }, [
        { source: 'input', key: 'income', label: 'Tekjur', placed: true },
      ]),
    ).toBe(false)
  })
})
