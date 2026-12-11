import { ElasticService } from '@island.is/content-search-toolkit'
import { ContentSearchService } from './contentSearch.service'
import { SearcherInput } from './dto/searcher.input'
import { SearchableContentTypes } from './enums/searchableContentTypes'
import { SearchableTags } from './enums/searchableTags'

describe('ContentSearchService.find', () => {
  const search = jest.fn()
  const service = new ContentSearchService({
    search,
  } as unknown as ElasticService)

  beforeEach(() => {
    search.mockReset()
    search.mockResolvedValue({
      body: { hits: { total: { value: 0 }, hits: [] }, aggregations: {} },
    })
  })

  const searchedTypes = () => search.mock.calls[0][1].types

  it('leaves project subpages out of searches that are not filtered by a project', async () => {
    await service.find({ queryString: 'test' } as SearcherInput)

    expect(searchedTypes()).toContain(SearchableContentTypes.webProjectPage)
    expect(searchedTypes()).not.toContain(
      SearchableContentTypes.webProjectSubpage,
    )
  })

  it('leaves project subpages out even when they are asked for without a project filter', async () => {
    await service.find({
      queryString: 'test',
      types: [
        SearchableContentTypes.webArticle,
        `${SearchableContentTypes.webProjectSubpage}^2`,
      ],
    } as unknown as SearcherInput)

    expect(searchedTypes()).toEqual([SearchableContentTypes.webArticle])
  })

  it('returns nothing when only project subpages are asked for without a project filter', async () => {
    const result = await service.find({
      queryString: 'test',
      types: [SearchableContentTypes.webProjectSubpage],
    } as SearcherInput)

    expect(result).toEqual({ total: 0, items: [] })
    expect(search).not.toHaveBeenCalled()
  })

  it('includes project subpages when the search is filtered by a project', async () => {
    const types = [
      SearchableContentTypes.webProjectPage,
      SearchableContentTypes.webProjectSubpage,
    ]
    await service.find({
      queryString: 'test',
      types,
      tags: [{ type: SearchableTags.project, key: 'project' }],
    } as SearcherInput)

    expect(searchedTypes()).toEqual(types)
  })
})
