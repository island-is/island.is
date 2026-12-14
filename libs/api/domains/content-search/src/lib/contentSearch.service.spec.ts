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

    // The pages are read in one request, within Elasticsearch's result window
    expect(elasticService.findByQuery).toHaveBeenCalledTimes(1)
    expect(elasticService.findByQuery.mock.calls[0][1].size).toBe(10000)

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

  it('searches the items of lists shown on the project subpages', async () => {
    const { service, elasticService } = createService([
      itemHit('list-c', 'umsokn'),
    ])
    elasticService.findByQuery.mockResolvedValue({
      body: {
        hits: {
          hits: [
            {
              _source: {
                type: 'webProjectSubpage',
                response: JSON.stringify({
                  title: 'Umsóknir',
                  slug: 'umsoknir',
                  projectSlug: 'verkefni',
                }),
                tags: [
                  { type: 'project', key: 'verkefni' },
                  { type: 'showsGenericList', key: 'list-c', value: 'subpage' },
                ],
              },
            },
          ],
        },
      },
    })

    const result = await service.find({
      queryString: 'umsokn',
      types: [SearchableContentTypes.webGenericListItem],
      tags: [{ type: SearchableTags.project, key: 'verkefni' }],
    })

    const [, pageQuery] = elasticService.findByQuery.mock.calls[0]
    expect(pageQuery.query.bool.must[0]).toEqual({
      terms: { type: [SearchableContentTypes.webProjectSubpage] },
    })
    expect(result.items[0]).toMatchObject({
      href: '/v/verkefni/umsoknir/umsokn',
      pageTitle: 'Umsóknir',
    })
  })

  it('links items to the English pages and requires every organization tag', async () => {
    const { service, elasticService } = createService()

    const result = await service.find({
      queryString: 'appendectomy',
      language: ContentLanguage.en,
      types: [SearchableContentTypes.webGenericListItem],
      tags: [organizationTag, { ...organizationTag, key: 'other' }],
    })

    const [, pageQuery] = elasticService.findByQuery.mock.calls[0]
    const organizationKeys = pageQuery.query.bool.must
      .map(
        (clause: { nested?: { query: { bool: { must: unknown[] } } } }) =>
          clause.nested?.query.bool.must[1],
      )
      .filter(Boolean)
    expect(organizationKeys).toEqual([
      { terms: { 'tags.key': ['landspitali'] } },
      { terms: { 'tags.key': ['other'] } },
    ])
    expect(result.items[0]).toMatchObject({
      href: '/en/o/landspitali/fraedsluefni/botnlangataka',
    })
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
