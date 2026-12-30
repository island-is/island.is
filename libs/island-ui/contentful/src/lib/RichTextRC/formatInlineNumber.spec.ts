import { formatInlineNumber } from './formatInlineNumber'

describe('formatInlineNumber', () => {
  it('uses Icelandic separators for the Icelandic locale', () => {
    expect(formatInlineNumber(37.94, 'is-IS')).toBe('37,94')
    expect(formatInlineNumber(1234567.5, 'is-IS')).toBe('1.234.567,5')
  })

  it('defaults to Icelandic separators when no locale is given', () => {
    expect(formatInlineNumber(1234.56)).toBe('1.234,56')
  })

  it('uses English separators for other locales', () => {
    expect(formatInlineNumber(37.94, 'en')).toBe('37.94')
    expect(formatInlineNumber(1234567.5, 'en')).toBe('1,234,567.5')
  })

  it('shows at most two decimals', () => {
    expect(formatInlineNumber(12.3456, 'is-IS')).toBe('12,35')
    expect(formatInlineNumber(12.3456, 'en')).toBe('12.35')
  })

  it('does not add trailing zeros', () => {
    expect(formatInlineNumber(20, 'is-IS')).toBe('20')
    expect(formatInlineNumber(20.5, 'is-IS')).toBe('20,5')
  })
})
