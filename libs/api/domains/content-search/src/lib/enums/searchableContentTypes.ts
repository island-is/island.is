import { SearchableContentTypes } from '@island.is/shared/types'
export { SearchableContentTypes } from '@island.is/shared/types'
import { registerEnumType } from '@nestjs/graphql'

registerEnumType(SearchableContentTypes, { name: 'SearchableContentTypes' })

/**
 * Types searched when a client doesn't ask for specific ones.
 * Generic list items are left out since most of them are only meant to be
 * found through the list they belong to.
 */
export const DEFAULT_SEARCHABLE_CONTENT_TYPES = Object.values(
  SearchableContentTypes,
).filter((type) => type !== SearchableContentTypes.webGenericListItem)
