import { FormSystemField } from '@island.is/api/schema'
import { populatedItemField } from './populatedItemField'

const field: FormSystemField = {
  id: 'field',
  name: { is: 'Field label' },
  tooltip: { is: 'Field tooltip' },
  fieldSettings: { subLabel: { is: 'Field sublabel' } },
}

it.each([
  {},
  {
    label: { is: '', en: ' ' },
    subLabel: { is: '\n' },
    tooltip: { en: '' },
  },
])('uses the field text when item metadata has no display text', (metadata) => {
  const item = { ...field, values: [{ displayMetadata: metadata }] }
  expect(populatedItemField(item, 0)).toEqual(item)
})

it('uses only item metadata when any display text is supplied', () => {
  const item = {
    ...field,
    values: [{ displayMetadata: { label: { en: 'Item label' } } }],
  }
  expect(populatedItemField(item, 0)).toMatchObject({
    name: { is: '', en: 'Item label' },
    tooltip: null,
    fieldSettings: { subLabel: null },
  })
})
