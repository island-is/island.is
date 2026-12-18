import { ElasticService } from '@island.is/content-search-toolkit'
import { logger } from '@island.is/logging'
import { ContentSearchService } from './contentSearch.service'
import { ContentLanguage } from './enums/contentLanguage.enum'
import { SearchableContentTypes } from './enums/searchableContentTypes'
import { SearchableTags } from './enums/searchableTags'

const organizationTag = {
  type: SearchableTags.organization,
  key: 'landspitali',
}

const listBucket = (listId: string, pageValue: string) => ({
  key: listId,
  doc_count: 1,
  page: {
    sum_other_doc_count: 0,
    buckets: [{ key: pageValue, doc_count: 1 }],
  },
})

const pageValue = (href: string, title: string) =>
  JSON.stringify({ href, title })

const listBuckets = [
  listBucket(
    'list-a',
    pageValue('/s/landspitali/fraedsluefni', 'Fræðsluefni Landspítala'),
  ),
  listBucket(
    'list-b',
    pageValue('/s/landspitali/deildir/allar', 'Allar deildir'),
  ),
  listBucket('list-c', 'malformed'),
  listBucket('list-d', '123'),
  listBucket('list-e', JSON.stringify({ href: '/s/landspitali' })),
]

const pageAggregation = (buckets = listBuckets, sumOtherDocCount = 0) => ({
  body: {
    hits: { hits: [] },
    aggregations: {
      tags: {
        showsGenericList: {
          lists: { sum_other_doc_count: sumOtherDocCount, buckets },
        },
      },
    },
  },
})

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
    findByQuery: jest.fn().mockResolvedValue(pageAggregation()),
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
    bool: { filter: { nested: { query: { bool: { filter: unknown[] } } } }[] }
  }
}) =>
  pageQuery.query.bool.filter.map((clause) => clause.nested.query.bool.filter)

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

    // The lists are read from an aggregation in one request, without the pages
    expect(elasticService.findByQuery).toHaveBeenCalledTimes(1)
    const [, pageQuery] = elasticService.findByQuery.mock.calls[0]
    expect(pageQuery.size).toBe(0)
    expect(pageQuery.aggs.tags.aggs.showsGenericList).toEqual({
      filter: { term: { 'tags.type': 'showsGenericList' } },
      aggs: {
        lists: {
          terms: { field: 'tags.key', size: 1000 },
          aggs: {
            page: { terms: { field: 'tags.value.keyword', size: 1 } },
          },
        },
      },
    })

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

  it('searches the lists it got when the aggregation left some out', async () => {
    const { service, elasticService } = createService()
    elasticService.findByQuery.mockResolvedValue(
      pageAggregation([listBuckets[0]], 3),
    )
    const warn = jest.spyOn(logger, 'warn').mockImplementation(() => logger)

    const result = await service.find({
      queryString: 'botnlangi',
      types: [SearchableContentTypes.webGenericListItem],
      tags: [organizationTag],
    })

    const [, query] = elasticService.search.mock.calls[0]
    expect(query.typeTagOverrides[0].tags).toEqual([
      { type: 'referencedBy', key: 'list-a' },
    ])
    expect(result.items[0]).toMatchObject({
      href: '/s/landspitali/fraedsluefni/botnlangataka',
    })
    expect(warn).toHaveBeenCalledWith('Generic list search left lists out', {
      filterType: 'organization',
      maxLists: 1000,
    })
    warn.mockRestore()
  })

  it('leaves the items out when no page shows a list', async () => {
    const { service, elasticService } = createService()
    elasticService.findByQuery.mockResolvedValue({
      body: { hits: { hits: [] } },
    })

    await service.find({
      queryString: 'botnlangi',
      types: [
        SearchableContentTypes.webArticle,
        SearchableContentTypes.webGenericListItem,
      ],
      tags: [organizationTag],
    })

    const [, query] = elasticService.search.mock.calls[0]
    expect(query.types).toEqual([SearchableContentTypes.webArticle])
    expect(query.typeTagOverrides).toBeUndefined()
  })
})
