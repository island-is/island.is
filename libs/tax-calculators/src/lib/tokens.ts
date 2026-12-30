export type CalculatorTokenSource = 'input' | 'output'

export interface CalculatorToken {
  source: CalculatorTokenSource
  key: string
  raw: string
}

const tokenPattern = /\{\{\s*(input|output)\.([A-Za-z0-9_]+)\s*\}\}/g

export const calculatorToken = (source: CalculatorTokenSource, key: string) =>
  `{{${source}.${key}}}`

export const findCalculatorTokens = (
  text: string | undefined,
): CalculatorToken[] =>
  [...(text ?? '').matchAll(tokenPattern)].map((match) => ({
    source: match[1] as CalculatorTokenSource,
    key: match[2],
    raw: match[0],
  }))

export const replaceCalculatorTokens = (
  text: string,
  resolve: (token: CalculatorToken) => string,
) =>
  text.replace(
    tokenPattern,
    (raw, source: CalculatorTokenSource, key: string) =>
      resolve({ source, key, raw }),
  )
