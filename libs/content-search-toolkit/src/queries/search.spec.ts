import { searchQuery } from './search'

const getBool = (query: ReturnType<typeof searchQuery>) =>
  query.query.function_score.query.bool as {
    must: unknown[]
    filter?: unknown[]
  }

describe('searchQuery', () => {
  const tags = [{ type: 'organization', key: 'landspitali' }]

  it('filters every type by the tags by default', () => {
    const bool = getBool(searchQuery({ queryString: 'test', tags }))
    expect(bool.filter).toBeUndefined()
    expect(bool.must).toEqual([
      {
        nested: {
          path: 'tags',
          query: {
            bool: {
              must: [
                { term: { 'tags.key': 'landspitali' } },
                { term: { 'tags.type': 'organization' } },
              ],
            },
          },
        },
      },
    ])
  })

  it('filters overridden types by the override tags instead', () => {
    const query = searchQuery({
      queryString: 'test',
      tags,
      typeTagOverrides: [
        {
          types: ['webGenericListItem'],
          tags: [
            { type: 'referencedBy', key: 'list-a' },
            { type: 'referencedBy', key: 'list-b' },
          ],
        },
      ],
    })

    // In filter context, so the rarer override tags don't change the scores
    const { must, filter: filters } = getBool(query)
    expect(must).toEqual([])
    const [filter] = filters as Array<{
      bool: { should: Array<{ bool: Record<string, unknown> }> }
    }>
    const [otherTypes, overriddenTypes] = filter.bool.should

    expect(otherTypes.bool.must_not).toEqual([
      { terms: { type: ['webGenericListItem'] } },
    ])
    expect(otherTypes.bool.must).toHaveLength(1)
    expect(overriddenTypes.bool.must).toEqual([
      { terms: { type: ['webGenericListItem'] } },
    ])
    expect(overriddenTypes.bool.should).toHaveLength(2)
    expect(overriddenTypes.bool.minimum_should_match).toBe(1)
  })
})
