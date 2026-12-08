import { ValueTypeToJSON } from '@island.is/clients/form-system'

it('serializes saved screen values with null, absent, or populated months', () => {
  const values = [
    { checkboxValue: false, months: null },
    { checkboxValue: true },
    { months: [{ month: 1, amount: 100, days: [1] }] },
  ]

  expect(JSON.parse(JSON.stringify(values.map(ValueTypeToJSON)))).toEqual(
    values,
  )
})
