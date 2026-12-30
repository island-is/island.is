import { FormSystemScreen } from '@island.is/api/schema'

export const toScreenInput = (
  screen: FormSystemScreen,
  stripLists = false,
): FormSystemScreen => ({
  ...screen,
  fields: screen.fields?.map((field) => {
    if (!field) return field
    // Registration slots are read-only form configuration and not part of the
    // field input type.
    const { registrationSlots: _registrationSlots, ...input } = field
    return {
      ...input,
      ...(stripLists && { list: undefined }),
      values: field.values?.map((value) => {
        if (!value) return null
        const { displayMetadata, ...valueInput } = value
        return valueInput
      }),
    }
  }),
})
