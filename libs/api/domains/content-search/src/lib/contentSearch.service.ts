import { Injectable } from '@nestjs/common'
import {
  ElasticService,
  TagAggregationResponse,
  TypeAggregationResponse,
  ProcessEntryAggregationResponse,
  SortDirection,
  sortRule,
  SortField,
} from '@island.is/content-search-toolkit'
import { logger } from '@island.is/logging'
import { SearchResult } from './models/searchResult.model'
import { WebSearchAutocomplete } from './models/webSearchAutocomplete.model'
import { TagCount } from './models/tagCount'
import { SearcherInput } from './dto/searcher.input'
import { WebSearchAutocompleteInput } from './dto/webSearchAutocomplete.input'
import { TypeCount } from './models/typeCount'
import {
  ElasticsearchIndexLocale,
  getElasticsearchIndex,
} from '@island.is/content-search-index-manager'
import type { SearchResponse } from '@island.is/shared/types'
import { SearchableContentTypes } from './enums/searchableContentTypes'

// Most generic lists the pages of one organization or project are expected
// to show, a warning is logged if they show more
const MAX_GENERIC_LISTS = 1000

// Pages that show generic lists are found by these filters
const GENERIC_LIST_PAGE_FILTERS = ['organization', 'project']

/** The page a generic list is shown on */
interface GenericListPage {
  href: string
  title: string
}

interface TermsAggregation<Bucket = unknown> {
  sum_other_doc_count: number
  buckets: ({ key: string; doc_count: number } & Bucket)[]
}

/** The `showsGenericList` tags of the pages, by list and then page */
interface GenericListPageAggregation {
  tags: {
    showsGenericList: {
      lists: TermsAggregation<{ page: TermsAggregation }>
    }
  }
}

/** Reads a `showsGenericList` tag value, a malformed one is skipped instead of breaking the search */
const parseGenericListPage = (value?: string): GenericListPage | null => {
  try {
    const page = JSON.parse(value ?? '')
    return typeof page?.href === 'string' && typeof page?.title === 'string'
      ? { href: page.href, title: page.title }
      : null
  } catch {
    return null
  }
}

const nestedTagQuery = (type: string, key?: string) => ({
  nested: {
    path: 'tags',
    query: {
      bool: {
        filter: [
          { term: { 'tags.type': type } },
          ...(key !== undefined ? [{ term: { 'tags.key': key } }] : []),
        ],
      },
    },
  },
})

@Injectable()
export class ContentSearchService {
  constructor(private elasticService: ElasticService) {}

  private getIndex(lang: ElasticsearchIndexLocale = 'is') {
    return getElasticsearchIndex(lang)
  }

  mapProcessEntryAggregations(
    aggregations: ProcessEntryAggregationResponse,
  ): number | undefined {
    if (!aggregations?.processEntryCount) {
      return
    }
    let total = 0
    for (const bucket of aggregations.processEntryCount.buckets) {
      total += bucket.doc_count * (bucket.key === 0 ? 0 : 1)
    }
    return total
  }

  mapTagAggregations(
    aggregations: TagAggregationResponse,
  ): TagCount[] | undefined {
    if (!aggregations?.group) {
      return
    }
    return aggregations.group.filtered.count.buckets.map<TagCount>(
      (tagObject) => {
        return {
          key: tagObject.key,
          count: tagObject.doc_count.toString(),
          value: tagObject.value.buckets?.[0]?.key ?? '', // value of tag is always the first value here we provide default value since value is optional
          type: tagObject.type.buckets?.[0]?.key ?? '',
        }
      },
    )
  }

  mapTypeAggregations(
    aggregations: TypeAggregationResponse,
  ): TypeCount[] | undefined {
    if (!aggregations?.typeCount) {
      return
    }
    return aggregations.typeCount.buckets.map<TypeCount>((tagObject) => ({
      key: tagObject.key,
      count: tagObject.doc_count.toString(),
    }))
  }

  async find(input: SearcherInput): Promise<SearchResult> {
    const {
      language,
      sort: sortBy,
      order = SortDirection.DESC,
      ...restInput
    } = input
    let sort: sortRule[] = []

    if (sortBy === SortField.TITLE) {
      sort = [{ 'title.sort': { order } }]
    }

    if (sortBy === SortField.POPULAR) {
      sort = [{ popularityScore: { order } }]
    }

    const index = this.getIndex(language)
    let types = restInput.types
    let genericListPages = new Map<string, GenericListPage>()

    // Generic list items are only searched when the search is filtered by
    // organization or project, and then only items of lists shown on its pages
    if (types?.includes(SearchableContentTypes.webGenericListItem)) {
      genericListPages = await this.getGenericListPages(
        index,
        restInput.tags ?? [],
      )
      if (genericListPages.size === 0) {
        types = types.filter(
          (type) => type !== SearchableContentTypes.webGenericListItem,
        )
        if (types.length === 0) {
          return { total: 0, items: [], tagCounts: [], typesCount: [] }
        }
      }
    }

    const query = {
      ...restInput,
      types,
      sort,
      ...(genericListPages.size > 0 && {
        typeTagOverrides: [
          {
            types: [SearchableContentTypes.webGenericListItem],
            tags: Array.from(genericListPages.keys()).map((key) => ({
              type: 'referencedBy',
              key,
            })),
          },
        ],
      }),
    }

    const { body } = await this.elasticService.search(index, query)

    // intercept highlights
    const items = body.hits.hits.map((item) =>
      JSON.parse(item._source.response ?? '[]'),
    )

    for (const item of items) {
      if (item?.typename !== 'GenericListItem') continue
      const page = genericListPages.get(item.genericList?.id)
      if (page) {
        item.pageTitle = page.title
        item.href = item.slug ? `${page.href}/${item.slug}` : null
      }
    }

    // mix and match highlights
    if (query.highlightResults) {
      for (let i = 0; i < body.hits.hits.length; i++) {
        if (body.hits.hits[i]?.highlight?.title) {
          items[i].title = body.hits.hits[i]?.highlight?.title[0]
        }
        if (body.hits.hits[i]?.highlight?.content) {
          items[i].intro = body.hits.hits[i]?.highlight?.content[0]
        }
      }
    }

    return {
      total: body.hits.total.value,
      // we map data when it goes into the index we can return it without mapping it here
      items: items,
      tagCounts: this.mapTagAggregations(
        body.aggregations as TagAggregationResponse,
      ),
      typesCount: this.mapTypeAggregations(
        body.aggregations as TypeAggregationResponse,
      ),
      processEntryCount: this.mapProcessEntryAggregations(
        body.aggregations as ProcessEntryAggregationResponse,
      ),
    }
  }

  /**
   * Finds the generic lists shown on the pages of the organization or project
   * in the tags, mapped to the page each list is shown on. Each page tags the
   * lists it shows with the page's link and title. Empty if the tags filter by
   * anything else, or by both organization and project, since list items have
   * no other tags.
   */
  private async getGenericListPages(
    index: string,
    tags: { type: string; key: string }[],
  ): Promise<Map<string, GenericListPage>> {
    const pages = new Map<string, GenericListPage>()
    const filterType = tags[0]?.type

    if (
      !GENERIC_LIST_PAGE_FILTERS.includes(filterType) ||
      tags.some((tag) => tag.type !== filterType)
    ) {
      return pages
    }

    // The lists are read from an aggregation over the pages' tags, so no pages
    // are returned
    const response = await this.elasticService.findByQuery<
      SearchResponse<unknown, GenericListPageAggregation>,
      Record<string, unknown>
    >(index, {
      size: 0,
      query: {
        bool: {
          filter: [
            // Each tag has to match, like the tags of the other types
            ...tags.map((tag) => nestedTagQuery(filterType, tag.key)),
            nestedTagQuery('showsGenericList'),
          ],
        },
      },
      aggs: {
        tags: {
          nested: { path: 'tags' },
          aggs: {
            showsGenericList: {
              filter: { term: { 'tags.type': 'showsGenericList' } },
              aggs: {
                lists: {
                  terms: { field: 'tags.key', size: MAX_GENERIC_LISTS },
                  aggs: {
                    // A list shown on more than one page links to one of them
                    page: { terms: { field: 'tags.value.keyword', size: 1 } },
                  },
                },
              },
            },
          },
        },
      },
    })

    const lists = response.body.aggregations?.tags.showsGenericList.lists
    if (lists?.sum_other_doc_count) {
      logger.warn('Generic list search left lists out', {
        filterType,
        maxLists: MAX_GENERIC_LISTS,
      })
    }

    for (const list of lists?.buckets ?? []) {
      const page = parseGenericListPage(list.page.buckets[0]?.key)
      if (page) pages.set(list.key, page)
    }

    return pages
  }

  async fetchAutocompleteTerm(
    input: WebSearchAutocompleteInput,
  ): Promise<WebSearchAutocomplete> {
    logger.info('search index', {
      lang: input.language,
      index: this.getIndex(input.language),
    })
    const {
      suggest: { searchSuggester },
    } = await this.elasticService.fetchAutocompleteTerm(
      this.getIndex(input.language),
      {
        ...input,
        singleTerm: input.singleTerm.trim(),
      },
    )

    // we always handle just one terms at a time so we return results for first term
    const firstWordSuggestions = searchSuggester[0].options

    return {
      total: firstWordSuggestions.length,
      completions: firstWordSuggestions.map(
        (suggestionObjects) => suggestionObjects.text,
      ),
    }
  }
}
