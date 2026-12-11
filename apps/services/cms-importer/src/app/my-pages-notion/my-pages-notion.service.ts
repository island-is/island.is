import { Inject, Injectable } from '@nestjs/common'
import { ConfigType } from '@nestjs/config'

import { Logger, LOGGER_PROVIDER } from '@island.is/logging'

import { NotionClient } from '../repositories/notion/notion.client'
import { NotionPage } from '../repositories/notion/notion.types'
import { MyPagesNotionConfig } from './my-pages-notion.config'
import {
  ChangeEvent,
  DesiredPage,
  NavigationName,
  NavigationNode,
  PageListRow,
} from './my-pages-notion.types'
import {
  diffPages,
  exceedsRemovalLimit,
  flattenNavigation,
  namespaceOf,
  resolveText,
  toAudienceLabels,
  toPageListRow,
  translationKeyOf,
} from './utils'

const GET_TRANSLATIONS_QUERY = `query GetTranslations($input: GetTranslationsInput!) {
  getTranslations(input: $input)
}`

const richText = (content: string) =>
  content === '' ? [] : [{ text: { content } }]

const pageListProperties = (
  page: DesiredPage,
  myPagesPublicUrl: string,
  status: 'Virk' | 'Fjarlægt',
) => ({
  Heiti: { title: richText(page.label) },
  Slóð: { rich_text: richText(page.path) },
  Hlekkur: { url: `${myPagesPublicUrl}${page.path}` },
  Flokkur: { select: page.category === '' ? null : { name: page.category } },
  Staða: { select: { name: status } },
  Þýðingarlykill: { rich_text: richText(page.translationKey ?? '') },
  'Feature flags': {
    multi_select: page.featureFlags.map((name) => ({ name })),
  },
  Aðgengi: {
    multi_select: page.audience.map((name) => ({ name })),
  },
})

const changeEventProperties = (event: ChangeEvent, runDate: string) => ({
  Lýsing: { title: richText(event.summary) },
  Dagsetning: { date: { start: runDate } },
  Slóð: { rich_text: richText(event.path) },
  Tegund: { select: { name: event.type } },
  'Gamalt gildi': { rich_text: richText(event.oldValue) },
  'Nýtt gildi': { rich_text: richText(event.newValue) },
  Auðkenni: { rich_text: richText(event.id) },
})

const readAuðkenni = (page: NotionPage) =>
  (page.properties['Auðkenni']?.rich_text ?? [])
    .map((text) => text.plain_text)
    .join('')

const descriptorIdsOf = (names: (NavigationName | undefined)[]): string[] =>
  names.flatMap((name) =>
    name === undefined || typeof name === 'string' ? [] : [name.id],
  )

@Injectable()
export class MyPagesNotionService {
  constructor(
    @Inject(MyPagesNotionConfig.KEY)
    private readonly config: ConfigType<typeof MyPagesNotionConfig>,
    @Inject(LOGGER_PROVIDER)
    private readonly logger: Logger,
    private readonly notion: NotionClient,
  ) {}

  private async fetchNavigation(): Promise<NavigationNode> {
    const response = await fetch(this.config.myPagesNavigationUrl)
    if (
      !response.ok ||
      !response.headers.get('content-type')?.includes('application/json')
    )
      throw new Error(
        `navigation.json unavailable (${response.status}); the My Pages build skipped it, see its build log`,
      )
    const navigation: NavigationNode = await response.json()
    return navigation
  }

  private async fetchTranslations(
    namespaces: string[],
  ): Promise<Record<string, string>> {
    const response = await fetch(this.config.graphqlUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: GET_TRANSLATIONS_QUERY,
        variables: { input: { namespaces, lang: 'is' } },
      }),
    })
    if (!response.ok)
      throw new Error(`getTranslations request failed: ${response.status}`)
    const body: {
      data?: { getTranslations?: Record<string, string> | null }
      errors?: unknown[]
    } = await response.json()
    if (body.errors) throw new Error('getTranslations returned errors')
    return body.data?.getTranslations ?? {}
  }

  public async run() {
    const runDate = new Date().toISOString().slice(0, 10)

    const navigation = await this.fetchNavigation()
    const flat = flattenNavigation(navigation)

    const namespaces = [
      ...new Set(
        descriptorIdsOf(
          flat.flatMap((item) => [item.name, item.categoryName]),
        ).map(namespaceOf),
      ),
    ]
    const translations = await this.fetchTranslations(namespaces)

    const desired: DesiredPage[] = flat.map((item) => ({
      path: item.path,
      label: resolveText(item.name, translations),
      category: resolveText(item.categoryName, translations),
      translationKey: translationKeyOf(item.name),
      featureFlags: item.featureFlags,
      audience: toAudienceLabels(item.audience),
    }))

    const rows: PageListRow[] = (
      await this.notion.queryAll(this.config.pageListDataSourceId, undefined, [
        { timestamp: 'created_time', direction: 'ascending' },
      ])
    ).map(toPageListRow)

    const plan = diffPages(desired, rows, runDate)
    if (exceedsRemovalLimit(plan)) {
      this.logger.error('Removal limit exceeded, nothing written', {
        removedCount: plan.removedCount,
        activeCount: plan.activeCount,
      })
      throw new Error('Removal limit exceeded, nothing written')
    }

    const historyPages = await this.notion.queryAll(
      this.config.changeHistoryDataSourceId,
      { property: 'Dagsetning', date: { equals: runDate } },
    )
    const writtenEventIds = new Set(historyPages.map(readAuðkenni))

    const counts = {
      created: 0,
      updated: 0,
      moved: 0,
      removed: 0,
      restored: 0,
      eventsWritten: 0,
      eventsSkipped: 0,
    }

    for (const { events, row } of plan.writes) {
      for (const event of events) {
        if (writtenEventIds.has(event.id)) {
          counts.eventsSkipped += 1
          continue
        }
        await this.notion.createPage(
          this.config.changeHistoryDataSourceId,
          changeEventProperties(event, runDate),
        )
        writtenEventIds.add(event.id)
        counts.eventsWritten += 1
      }

      if (row.kind === 'create') {
        await this.notion.createPage(
          this.config.pageListDataSourceId,
          pageListProperties(row.page, this.config.myPagesPublicUrl, 'Virk'),
        )
        counts.created += 1
      } else if (row.kind === 'update') {
        await this.notion.updatePage(
          row.pageId,
          pageListProperties(
            row.page,
            this.config.myPagesPublicUrl,
            row.status,
          ),
        )
        if (events.some((event) => event.type === 'Fært')) counts.moved += 1
        else if (events.some((event) => event.type === 'Endurvakið'))
          counts.restored += 1
        else counts.updated += 1
      } else {
        await this.notion.updatePage(row.pageId, {
          Staða: { select: { name: 'Fjarlægt' } },
        })
        counts.removed += 1
      }
    }

    this.logger.info('My Pages Notion sync finished', counts)
  }
}
