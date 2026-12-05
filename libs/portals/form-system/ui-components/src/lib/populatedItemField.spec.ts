import type { FormSystemField } from '@island.is/api/schema'
import { populatedItemField } from './populatedItemField'

const field: FormSystemField = {
  id: 'field',
  name: { is: 'Field label' },
  tooltip: { is: 'Field tooltip' },
  fieldSettings: { subLabel: { is: 'Field sublabel' } },
}

it.each([
  [{}, {}],
  [
    {
      label: { is: '', en: ' ' },
      subLabel: { is: '\n' },
      tooltip: { en: '' },
    },
    {},
  ],
  [
    {
      label: { is: '', en: ' ' },
      tooltip: { is: 'Item tooltip' },
    },
    { tooltip: { is: 'Item tooltip' }, fieldSettings: { subLabel: null } },
  ],
])(
  'uses the field name when item metadata has no label text',
  (metadata, overrides) => {
    const item = { ...field, values: [{ displayMetadata: metadata }] }
    expect(populatedItemField(item, 0)).toEqual({ ...item, ...overrides })
  },
)

it.each([
  { en: 'Item label' },
  { is: 'Item label' },
  { is: ' ', en: 'Item label' },
])('uses a single-language item label and the field tooltip', (label) => {
  const item = {
    ...field,
    values: [{ displayMetadata: { label } }],
  }
  expect(populatedItemField(item, 0)).toMatchObject({
    name: { is: '', en: '', ...label },
    tooltip: field.tooltip,
    fieldSettings: { subLabel: null },
  })
})

it('prefers the item tooltip over the field tooltip', () => {
  const item = {
    ...field,
    values: [{ displayMetadata: { tooltip: { is: 'Item tooltip' } } }],
  }
  expect(populatedItemField(item, 0).tooltip).toEqual({ is: 'Item tooltip' })
  expect(populatedItemField(item, 0).name).toEqual(field.name)
})
