import { ElasticService } from '@island.is/content-search-toolkit'
import { ContentSearchService } from './contentSearch.service'
import { ContentLanguage } from './enums/contentLanguage.enum'
import { SearchableContentTypes } from './enums/searchableContentTypes'
import { SearchableTags } from './enums/searchableTags'

const organizationTag = {
  type: SearchableTags.organization,
  key: 'landspitali',
}

const pageHits = [
  {
    _source: {
      type: 'webOrganizationSubpage',
      response: JSON.stringify({
        title: 'Fræðsluefni Landspítala',
        url: ['landspitali', 'fraedsluefni'],
      }),
      tags: [
        { type: 'organization', key: 'landspitali' },
        { type: 'showsGenericList', key: 'list-a', value: 'subpage' },
      ],
    },
  },
  {
    _source: {
      type: 'webOrganizationParentSubpage',
      response: JSON.stringify({
        title: 'Deildir',
        childLinks: [
          {
            id: 'child',
            label: 'Allar deildir',
            href: '/s/landspitali/deildir/allar',
          },
        ],
      }),
      tags: [{ type: 'showsGenericList', key: 'list-b', value: 'child' }],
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

    const [, query] = elasticService.search.mock.calls[0]
    expect(query.types).toEqual([
      SearchableContentTypes.webArticle,
      SearchableContentTypes.webGenericListItem,
    ])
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

  it('links items of lists on child pages of parent subpages', async () => {
    const { service } = createService([itemHit('list-b', 'hjartadeild')])

    const result = await service.find({
      queryString: 'hjarta',
      types: [SearchableContentTypes.webGenericListItem],
      tags: [organizationTag],
    })

    expect(result.items[0]).toMatchObject({
      href: '/s/landspitali/deildir/allar/hjartadeild',
      pageTitle: 'Allar deildir',
    })
  })

  it('reads every organization page before searching', async () => {
    const { service, elasticService } = createService()
    const fullPage = Array.from({ length: 1000 }, () => pageHits[0])
    elasticService.findByQuery
      .mockResolvedValueOnce({ body: { hits: { hits: fullPage } } })
      .mockResolvedValueOnce({ body: { hits: { hits: [pageHits[1]] } } })

    await service.find({
      queryString: 'hjarta',
      types: [SearchableContentTypes.webGenericListItem],
      tags: [organizationTag],
    })

    expect(
      elasticService.findByQuery.mock.calls.map(([, query]) => query.from),
    ).toEqual([0, 1000])
    const [, query] = elasticService.search.mock.calls[0]
    expect(query.typeTagOverrides[0].tags).toEqual([
      { type: 'referencedBy', key: 'list-a' },
      { type: 'referencedBy', key: 'list-b' },
    ])
  })

  it('leaves the items out when the search is not filtered by organization', async () => {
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

  it('returns nothing when only items are searched without an organization filter', async () => {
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
