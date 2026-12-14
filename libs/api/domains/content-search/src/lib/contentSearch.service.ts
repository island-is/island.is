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
import {
  getOrganizationPageUrlPrefix,
  getProjectPageUrlPrefix,
} from '@island.is/shared/utils'
import { SearchableContentTypes } from './enums/searchableContentTypes'

interface PageDocument {
  type: string
  response?: string
  tags?: { key: string; type: string; value?: string }[]
}

// Elasticsearch's default max result window, far more pages than an
// organization or project has
const PAGE_LOOKUP_SIZE = 10000

// The page types that tag the generic lists they show, by the tag type of the
// search filter they are found with
const GENERIC_LIST_PAGE_TYPES: Record<string, SearchableContentTypes[]> = {
  organization: [
    SearchableContentTypes.webOrganizationSubpage,
    SearchableContentTypes.webOrganizationParentSubpage,
  ],
  project: [SearchableContentTypes.webProjectSubpage],
}

/** The page a generic list is shown on */
interface GenericListPage {
  href: string
  title: string
}

const nestedTagQuery = (type: string, keys?: string[]) => ({
  nested: {
    path: 'tags',
    query: {
      bool: {
        must: [
          { term: { 'tags.type': type } },
          ...(keys ? [{ terms: { 'tags.key': keys } }] : []),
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
        language,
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
   * Finds the generic lists shown on the pages of the organizations or
   * projects in the tags, mapped to the page each list is shown on. Empty if
   * the tags filter by anything else, or by both organization and project,
   * since list items have no other tags.
   */
  private async getGenericListPages(
    index: string,
    tags: { type: string; key: string }[],
    language?: string,
  ): Promise<Map<string, GenericListPage>> {
    const pages = new Map<string, GenericListPage>()
    const filterType = tags[0]?.type
    const pageTypes = GENERIC_LIST_PAGE_TYPES[filterType]

    if (!pageTypes || tags.some((tag) => tag.type !== filterType)) {
      return pages
    }

    const query = {
      bool: {
        must: [
          { terms: { type: pageTypes } },
          // Each tag has to match, like the tags of the other types
          ...tags.map((tag) => nestedTagQuery(filterType, [tag.key])),
          nestedTagQuery('showsGenericList'),
        ],
      },
    }

    // A single request gives a consistent view of the pages. A missing page
    // would leave its list's items out of the results.
    const response = await this.elasticService.findByQuery<
      SearchResponse<PageDocument>,
      Record<string, unknown>
    >(index, {
      size: PAGE_LOOKUP_SIZE,
      _source: ['type', 'response', 'tags'],
      query,
    })
    const hits = response.body.hits.hits

    const organizationUrlPrefix = getOrganizationPageUrlPrefix(language ?? 'is')
    const projectUrlPrefix = getProjectPageUrlPrefix(language ?? 'is')

    for (const hit of hits) {
      const { type, response: pageResponse, tags: pageTags } = hit._source
      const page = JSON.parse(pageResponse ?? '{}')

      for (const tag of pageTags ?? []) {
        if (tag.type !== 'showsGenericList' || pages.has(tag.key)) continue

        switch (type) {
          case SearchableContentTypes.webOrganizationSubpage:
            pages.set(tag.key, {
              href: `/${organizationUrlPrefix}/${(page.url ?? []).join('/')}`,
              title: page.title,
            })
            break
          case SearchableContentTypes.webOrganizationParentSubpage: {
            // Parent subpages tag the lists shown on their child pages
            const childLink = (
              page.childLinks as { id: string; label: string; href: string }[]
            )?.find((link) => link.id === tag.value)
            if (childLink) {
              pages.set(tag.key, {
                href: childLink.href,
                title: childLink.label,
              })
            }
            break
          }
          case SearchableContentTypes.webProjectSubpage:
            // A chapter of a parent subpage redirects to its url under the parent subpage
            pages.set(tag.key, {
              href: `/${projectUrlPrefix}/${page.projectSlug}/${page.slug}`,
              title: page.title,
            })
            break
        }
      }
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
