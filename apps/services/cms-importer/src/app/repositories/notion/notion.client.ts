import { NotionPage, NotionQueryResponse } from './notion.types'

export interface NotionClientOptions {
  apiKey: string
}

export class NotionClient {
  private static readonly BASE_URL = 'https://api.notion.com/v1'
  private static readonly NOTION_VERSION = '2025-09-03'
  private static readonly MIN_INTERVAL_MS = 350
  private static readonly MAX_RETRIES = 3
  private static readonly DEFAULT_RETRY_AFTER_SECONDS = 1
  private lastRequestAt = 0

  constructor(private readonly options: NotionClientOptions) {}

  private wait = (ms: number) =>
    new Promise((resolve) => setTimeout(resolve, ms))

  private async request<T>(
    method: string,
    path: string,
    body?: unknown,
  ): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      const sinceLastRequest = Date.now() - this.lastRequestAt
      if (sinceLastRequest < NotionClient.MIN_INTERVAL_MS)
        await this.wait(NotionClient.MIN_INTERVAL_MS - sinceLastRequest)
      this.lastRequestAt = Date.now()

      const response = await fetch(`${NotionClient.BASE_URL}${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${this.options.apiKey}`,
          'Notion-Version': NotionClient.NOTION_VERSION,
          'Content-Type': 'application/json',
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      })

      if (response.ok) return response.json()

      if (response.status === 429 && attempt < NotionClient.MAX_RETRIES) {
        const header = response.headers.get('Retry-After')
        const parsed = header === null ? NaN : Number(header)
        const retryAfterSeconds = Number.isFinite(parsed)
          ? parsed
          : NotionClient.DEFAULT_RETRY_AFTER_SECONDS
        await this.wait(retryAfterSeconds * 1000)
        continue
      }

      const failure: { code?: string } = await response.json().catch(() => ({}))
      throw new Error(
        `Notion ${method} ${path} failed: ${response.status} ${
          failure.code ?? 'unknown'
        }`,
      )
    }
  }

  async queryAll(
    dataSourceId: string,
    filter?: Record<string, unknown>,
    sorts?: Record<string, unknown>[],
  ): Promise<NotionPage[]> {
    const pages: NotionPage[] = []
    let payload = await this.request<NotionQueryResponse>(
      'POST',
      `/data_sources/${dataSourceId}/query`,
      { page_size: 100, filter, sorts },
    )
    pages.push(...payload.results)
    while (payload.has_more) {
      payload = await this.request<NotionQueryResponse>(
        'POST',
        `/data_sources/${dataSourceId}/query`,
        { page_size: 100, filter, sorts, start_cursor: payload.next_cursor },
      )
      pages.push(...payload.results)
    }
    return pages
  }

  async createPage(
    dataSourceId: string,
    properties: Record<string, unknown>,
  ): Promise<void> {
    await this.request<unknown>('POST', '/pages', {
      parent: { data_source_id: dataSourceId },
      properties,
    })
  }

  async updatePage(
    pageId: string,
    properties: Record<string, unknown>,
  ): Promise<void> {
    await this.request<unknown>('PATCH', `/pages/${pageId}`, { properties })
  }
}
