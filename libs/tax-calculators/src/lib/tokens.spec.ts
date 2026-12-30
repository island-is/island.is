import {
  calculatorToken,
  findCalculatorTokens,
  replaceCalculatorTokens,
} from './tokens'

describe('findCalculatorTokens', () => {
  it('finds input and output tokens, including whitespace inside braces', () => {
    const tokens = findCalculatorTokens('A {{input.a}} and {{ output.b }}.')
    expect(tokens).toEqual([
      { source: 'input', key: 'a', raw: '{{input.a}}' },
      { source: 'output', key: 'b', raw: '{{ output.b }}' },
    ])
  })

  it('ignores unknown sources and single braces', () => {
    expect(findCalculatorTokens('{{foo.a}} {output.a}')).toEqual([])
  })

  it('returns an empty list for undefined text', () => {
    expect(findCalculatorTokens(undefined)).toEqual([])
  })
})

describe('replaceCalculatorTokens', () => {
  it('replaces each occurrence and leaves other text untouched', () => {
    const result = replaceCalculatorTokens(
      'Pay {{input.a}} of {{output.b}}, not {{foo.c}}.',
      (token) => `[${token.source}:${token.key}]`,
    )
    expect(result).toBe('Pay [input:a] of [output:b], not {{foo.c}}.')
  })
})

describe('calculatorToken', () => {
  it('builds the canonical token string', () => {
    expect(calculatorToken('output', 'skerdingarhlutfall')).toBe(
      '{{output.skerdingarhlutfall}}',
    )
  })
})
