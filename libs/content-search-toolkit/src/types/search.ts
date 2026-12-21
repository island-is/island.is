import { elasticTagField, sortRule } from './shared'

export interface SearchInput {
  queryString: string
  size?: number
  page?: number
  sort?: sortRule[]
  types?: string[]
  tags?: Omit<elasticTagField, 'value'>[]
  excludedTags?: Omit<elasticTagField, 'value'>[]
  contentfulTags?: string[]
  countTag?: string[]
  countTypes?: boolean
  countProcessEntry?: boolean
  useQuery?: string
  /**
   * Documents of these types are not filtered by `tags`. They have to match at
   * least one of the override's tags instead.
   */
  typeTagOverrides?: {
    types: string[]
    tags: Omit<elasticTagField, 'value'>[]
  }[]
}
