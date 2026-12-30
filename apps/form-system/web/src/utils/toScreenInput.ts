import { FormSystemScreen } from '@island.is/api/schema'

export const toScreenInput = (
  screen: FormSystemScreen,
  stripLists = false,
): FormSystemScreen => ({
  ...screen,
  fields: screen.fields?.map(
    (field) =>
      field && {
        ...field,
        ...(stripLists && { list: undefined }),
        values: field.values?.map((value) => {
          if (!value) return null
          const { displayMetadata, ...input } = value
          return input
        }),
      },
  ),
})
