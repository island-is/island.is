import type { FormSystemField } from '@island.is/api/schema'
import { FieldTypesEnum } from '@island.is/form-system/shared'
import { populatedItemField } from './populatedItemField'

const field: FormSystemField = {
  id: 'field',
  isRequired: false,
  isPartOfMultiset: false,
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

it.each([FieldTypesEnum.FILE, FieldTypesEnum.CHECKBOX])(
  'uses each %s metadata label independently',
  (fieldType) => {
    const item = {
      ...field,
      fieldType,
      values: [
        {
          displayMetadata: {
            label: { is: 'Skilríki', en: 'Proof of identity' },
          },
        },
        {
          displayMetadata: {
            label: { is: 'Fylgiskjal', en: 'Supporting document' },
          },
        },
      ],
    }
    expect(populatedItemField(item, 0).name).toEqual(
      item.values[0].displayMetadata.label,
    )
    expect(populatedItemField(item, 1).name).toEqual(
      item.values[1].displayMetadata.label,
    )
    expect(populatedItemField(item, 2)).toBe(item)
  },
)

it.each([
  [{ is: 'Item label' }, 'Item label'],
  [{ is: ' ', en: '' }, 'Field label'],
  [undefined, 'Field label'],
] as const)(
  'uses the FILE metadata label or configured field name, never a JSON label',
  (label, expectedLabel) => {
    const item = {
      ...field,
      fieldType: FieldTypesEnum.FILE,
      values: [
        {
          json: { label: { is: 'Ignored value label' } },
          displayMetadata: { label },
        },
      ],
    }
    expect(populatedItemField(item, 0).name?.is).toBe(expectedLabel)
  },
)

it('prefers the item tooltip over the field tooltip', () => {
  const item = {
    ...field,
    values: [{ displayMetadata: { tooltip: { is: 'Item tooltip' } } }],
  }
  expect(populatedItemField(item, 0).tooltip).toEqual({ is: 'Item tooltip' })
  expect(populatedItemField(item, 0).name).toEqual(field.name)
})
