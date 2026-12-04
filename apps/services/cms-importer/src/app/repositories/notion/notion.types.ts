export interface NotionProperty {
  type: string
  title?: { plain_text: string }[]
  rich_text?: { plain_text: string }[]
  select?: { name: string } | null
  multi_select?: { name: string }[]
  url?: string | null
}

export interface NotionPage {
  id: string
  properties: Record<string, NotionProperty>
}

export interface NotionQueryResponse {
  results: NotionPage[]
  has_more: boolean
  next_cursor: string | null
}
