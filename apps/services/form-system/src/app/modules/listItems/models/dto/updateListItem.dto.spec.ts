import { validateSync } from 'class-validator'
import { UpdateListItemDto } from './updateListItem.dto'

it('allows omitted or boolean checkbox requirements but rejects explicit null', () => {
  for (const input of [{}, { isRequired: true }, { isRequired: false }]) {
    expect(validateSync(Object.assign(new UpdateListItemDto(), input))).toEqual(
      [],
    )
  }
  const invalid = Object.assign(new UpdateListItemDto(), { isRequired: null })
  expect(validateSync(invalid)).toMatchObject([
    { property: 'isRequired', constraints: { isBoolean: expect.any(String) } },
  ])
})
