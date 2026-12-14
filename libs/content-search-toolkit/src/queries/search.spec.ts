import { searchQuery } from './search'

const getFilters = (query: ReturnType<typeof searchQuery>) =>
  query.query.function_score.query.bool.must

describe('searchQuery', () => {
  const tags = [{ type: 'organization', key: 'landspitali' }]

  it('filters every type by the tags by default', () => {
    expect(getFilters(searchQuery({ queryString: 'test', tags }))).toEqual([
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

    const [filter] = getFilters(query) as Array<{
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
