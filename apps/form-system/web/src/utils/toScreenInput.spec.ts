import { FormSystemScreen } from '@island.is/api/schema'
import { toScreenInput } from './toScreenInput'

it('leaves out registration slots and display metadata from the screen input', () => {
  const screen: FormSystemScreen = {
    id: 'screen',
    fields: [
      {
        id: 'registration',
        name: { is: 'Námskeið' },
        isRequired: false,
        isPartOfMultiset: false,
        fieldType: 'REGISTRATION',
        registrationSlots: null,
        values: [{ json: {}, displayMetadata: { label: { is: 'x' } } }],
      },
    ],
  }

  const [field] = toScreenInput(screen).fields ?? []

  expect(field).not.toHaveProperty('registrationSlots')
  expect(field?.values).toEqual([{ json: {} }])
})
