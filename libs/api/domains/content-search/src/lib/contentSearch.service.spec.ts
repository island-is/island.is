import { ElasticService } from '@island.is/content-search-toolkit'
import { ContentSearchService } from './contentSearch.service'
import { ContentLanguage } from './enums/contentLanguage.enum'
import { SearchableContentTypes } from './enums/searchableContentTypes'
import { SearchableTags } from './enums/searchableTags'

const organizationTag = {
  type: SearchableTags.organization,
  key: 'landspitali',
}

const listTag = (listId: string, href: string, title: string) => ({
  type: 'showsGenericList',
  key: listId,
  value: JSON.stringify({ href, title }),
})

const pageHits = [
  {
    _source: {
      tags: [
        { type: 'organization', key: 'landspitali' },
        listTag(
          'list-a',
          '/s/landspitali/fraedsluefni',
          'Fræðsluefni Landspítala',
        ),
      ],
    },
  },
  {
    _source: {
      tags: [
        listTag('list-b', '/s/landspitali/deildir/allar', 'Allar deildir'),
        { type: 'showsGenericList', key: 'list-c', value: 'malformed' },
        { type: 'showsGenericList', key: 'list-d', value: '123' },
        {
          type: 'showsGenericList',
          key: 'list-e',
          value: JSON.stringify({ href: '/s/landspitali' }),
        },
      ],
    },
  },
]

const itemHit = (listId: string, slug?: string) => ({
  _source: {
    response: JSON.stringify({
      typename: 'GenericListItem',
      title: 'Botnlangataka',
      slug,
      genericList: { id: listId },
    }),
  },
})

const createService = (searchHits = [itemHit('list-a', 'botnlangataka')]) => {
  const elasticService = {
    findByQuery: jest
      .fn()
      .mockResolvedValue({ body: { hits: { hits: pageHits } } }),
    search: jest.fn().mockResolvedValue({
      body: { hits: { total: { value: searchHits.length }, hits: searchHits } },
    }),
  }
  return {
    service: new ContentSearchService(
      elasticService as unknown as ElasticService,
    ),
    elasticService,
  }
}

const tagKeyFilters = (pageQuery: {
  query: {
    bool: { must: { nested: { query: { bool: { must: unknown[] } } } }[] }
  }
}) => pageQuery.query.bool.must.map((clause) => clause.nested.query.bool.must)

describe('ContentSearchService generic list items', () => {
  it('searches the items of lists shown on the organization pages', async () => {
    const { service, elasticService } = createService()

    const result = await service.find({
      queryString: 'botnlangi',
      language: ContentLanguage.is,
      types: [
        SearchableContentTypes.webArticle,
        SearchableContentTypes.webGenericListItem,
      ],
      tags: [organizationTag],
    })

    // The pages are read in one request, within Elasticsearch's result window,
    // and only their tags are needed
    expect(elasticService.findByQuery).toHaveBeenCalledTimes(1)
    const [, pageQuery] = elasticService.findByQuery.mock.calls[0]
    expect(pageQuery.size).toBe(10000)
    expect(pageQuery._source).toEqual(['tags'])

    const [, query] = elasticService.search.mock.calls[0]
    expect(query.types).toEqual([
      SearchableContentTypes.webArticle,
      SearchableContentTypes.webGenericListItem,
    ])
    // Malformed tags are skipped
    expect(query.typeTagOverrides).toEqual([
      {
        types: [SearchableContentTypes.webGenericListItem],
        tags: [
          { type: 'referencedBy', key: 'list-a' },
          { type: 'referencedBy', key: 'list-b' },
        ],
      },
    ])
    expect(result.items[0]).toMatchObject({
      href: '/s/landspitali/fraedsluefni/botnlangataka',
      pageTitle: 'Fræðsluefni Landspítala',
    })
  })

  it('finds the pages by the project filter', async () => {
    const { service, elasticService } = createService([
      itemHit('list-b', 'hjartadeild'),
    ])

    const result = await service.find({
      queryString: 'hjarta',
      types: [SearchableContentTypes.webGenericListItem],
      tags: [{ type: SearchableTags.project, key: 'verkefni' }],
    })

    const [, pageQuery] = elasticService.findByQuery.mock.calls[0]
    expect(tagKeyFilters(pageQuery)).toEqual([
      [
        { term: { 'tags.type': 'project' } },
        { term: { 'tags.key': 'verkefni' } },
      ],
      [{ term: { 'tags.type': 'showsGenericList' } }],
    ])
    expect(result.items[0]).toMatchObject({
      href: '/s/landspitali/deildir/allar/hjartadeild',
      pageTitle: 'Allar deildir',
    })
  })

  it('requires every organization tag, like the other types', async () => {
    const { service, elasticService } = createService()

    await service.find({
      queryString: 'botnlangi',
      types: [SearchableContentTypes.webGenericListItem],
      tags: [organizationTag, { ...organizationTag, key: 'other' }],
    })

    const [, pageQuery] = elasticService.findByQuery.mock.calls[0]
    expect(tagKeyFilters(pageQuery).slice(0, 2)).toEqual([
      [
        { term: { 'tags.type': 'organization' } },
        { term: { 'tags.key': 'landspitali' } },
      ],
      [
        { term: { 'tags.type': 'organization' } },
        { term: { 'tags.key': 'other' } },
      ],
    ])
  })

  it('keeps an empty tag key in the page lookup', async () => {
    const { service, elasticService } = createService()

    await service.find({
      queryString: 'botnlangi',
      types: [SearchableContentTypes.webGenericListItem],
      tags: [{ ...organizationTag, key: '' }],
    })

    const [, pageQuery] = elasticService.findByQuery.mock.calls[0]
    expect(tagKeyFilters(pageQuery)[0]).toEqual([
      { term: { 'tags.type': 'organization' } },
      { term: { 'tags.key': '' } },
    ])
  })

  it('leaves the items out when the search is not filtered by organization or project', async () => {
    const { service, elasticService } = createService()

    await service.find({
      queryString: 'botnlangi',
      types: [
        SearchableContentTypes.webArticle,
        SearchableContentTypes.webGenericListItem,
      ],
    })

    expect(elasticService.findByQuery).not.toHaveBeenCalled()
    const [, query] = elasticService.search.mock.calls[0]
    expect(query.types).toEqual([SearchableContentTypes.webArticle])
    expect(query.typeTagOverrides).toBeUndefined()
  })

  it('returns nothing when only items are searched with other filters', async () => {
    const { service, elasticService } = createService()

    const result = await service.find({
      queryString: 'botnlangi',
      types: [SearchableContentTypes.webGenericListItem],
      tags: [organizationTag, { type: SearchableTags.category, key: 'x' }],
    })

    expect(elasticService.search).not.toHaveBeenCalled()
    expect(result.total).toBe(0)
  })
})
