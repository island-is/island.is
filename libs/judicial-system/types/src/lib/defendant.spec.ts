import { isDefenderOfRequestCaseDefendant } from './defendant'

describe('isDefenderOfRequestCaseDefendant', () => {
  const defendants = [
    { defenderNationalId: '1111111111' },
    { defenderNationalId: '2222222222' },
  ]

  it('is true for the defender of any defendant', () => {
    expect(isDefenderOfRequestCaseDefendant('2222222222', defendants)).toBe(
      true,
    )
  })

  it('is false for a user who defends no defendant', () => {
    expect(isDefenderOfRequestCaseDefendant('3333333333', defendants)).toBe(
      false,
    )
  })

  it('is false without a national id', () => {
    expect(isDefenderOfRequestCaseDefendant(undefined, [{}])).toBe(false)
    expect(
      isDefenderOfRequestCaseDefendant('', [{ defenderNationalId: '' }]),
    ).toBe(false)
  })

  it('is false without defendants', () => {
    expect(isDefenderOfRequestCaseDefendant('1111111111', undefined)).toBe(
      false,
    )
    expect(isDefenderOfRequestCaseDefendant('1111111111', [])).toBe(false)
  })
})
