import { createHash } from 'node:crypto'

import { NotionPage, NotionProperty } from '../repositories/notion/notion.types'
import {
  ChangeEvent,
  ChangeField,
  ChangeType,
  DesiredPage,
  FlatNavigationItem,
  NavigationAudience,
  NavigationName,
  NavigationNode,
  PageListRow,
  SyncPlan,
} from './my-pages-notion.types'

const collectNavigationItems = (
  nodes: NavigationNode[],
  depth: number,
  categoryName: NavigationName | undefined,
  items: FlatNavigationItem[],
) => {
  for (const node of nodes) {
    const category = categoryName ?? node.name
    if (
      node.path &&
      !node.navHide &&
      !node.external &&
      !node.path.includes(':')
    ) {
      items.push({
        path: node.path,
        name: node.name,
        categoryName: category,
        depth,
        featureFlags: node.featureFlags ?? [],
        audience: node.audience ?? [],
      })
    }
    collectNavigationItems(node.children ?? [], depth + 1, category, items)
  }
}

export const flattenNavigation = (
  root: NavigationNode,
): FlatNavigationItem[] => {
  const items: FlatNavigationItem[] = []
  collectNavigationItems(root.children ?? [], 0, undefined, items)

  const winners = new Map<string, FlatNavigationItem>()
  for (const item of items) {
    const current = winners.get(item.path)
    if (!current || item.depth < current.depth) winners.set(item.path, item)
  }
  return items.filter((item) => winners.get(item.path) === item)
}

export const resolveText = (
  name: NavigationName | undefined,
  translations: Record<string, string>,
): string => {
  if (name === undefined) return ''
  if (typeof name === 'string') return name
  return translations[name.id] || name.defaultMessage
}

export const translationKeyOf = (name: NavigationName): string | null =>
  typeof name === 'string' ? null : name.id

export const namespaceOf = (id: string): string => {
  const separator = id.indexOf(':')
  return separator === -1 ? id : id.slice(0, separator)
}

const audienceLabels: Record<NavigationAudience, string> = {
  person: 'Einstaklingur',
  company: 'Fyrirtæki',
}

export const toAudienceLabels = (audience: NavigationAudience[]): string[] =>
  audience.map((value) => audienceLabels[value]).sort()

export const eventId = (
  runDate: string,
  type: ChangeType,
  path: string,
  oldValue: string,
  newValue: string,
  field?: ChangeField,
): string =>
  createHash('sha256')
    .update(
      JSON.stringify([
        runDate,
        type,
        path,
        oldValue,
        newValue,
        ...(field ? [field] : []),
      ]),
    )
    .digest('hex')
    .slice(0, 32)

const readText = (property: NotionProperty | undefined): string =>
  (property?.title ?? property?.rich_text ?? [])
    .map((text) => text.plain_text)
    .join('')

const readSelect = (property: NotionProperty | undefined): string =>
  property?.select?.name ?? ''

const readMultiSelect = (property: NotionProperty | undefined): string[] =>
  (property?.multi_select ?? []).map((option) => option.name).sort()

const listText = (values: string[]): string => values.join(', ')

export const toPageListRow = (page: NotionPage): PageListRow => {
  const { properties } = page
  const translationKey = readText(properties['Þýðingarlykill'])
  return {
    pageId: page.id,
    path: readText(properties['Slóð']),
    label: readText(properties['Heiti']),
    category: readSelect(properties['Flokkur']),
    status:
      readSelect(properties['Staða']) === 'Fjarlægt' ? 'Fjarlægt' : 'Virk',
    translationKey: translationKey === '' ? null : translationKey,
    featureFlags: readMultiSelect(properties['Feature flags']),
    audience: readMultiSelect(properties['Aðgengi']),
  }
}

export const diffPages = (
  desired: DesiredPage[],
  rows: PageListRow[],
  runDate: string,
): SyncPlan => {
  const pathRows = rows.filter((row) => row.path !== '')
  const rowsByPath = new Map<string, PageListRow>()
  for (const row of pathRows) {
    if (!rowsByPath.has(row.path)) rowsByPath.set(row.path, row)
  }
  const keptRows = [...rowsByPath.values()]

  const desiredPaths = new Set(desired.map((page) => page.path))
  const vanished = keptRows.filter(
    (row) => row.status === 'Virk' && !desiredPaths.has(row.path),
  )
  const newPages = desired.filter((page) => !rowsByPath.has(page.path))

  const movedFrom = new Map<string, PageListRow>()
  const consumedRowIds = new Set<string>()
  const translationKeys = new Set(
    vanished.flatMap((row) => (row.translationKey ? [row.translationKey] : [])),
  )
  for (const key of translationKeys) {
    const vanishedWithKey = vanished.filter((row) => row.translationKey === key)
    const newWithKey = newPages.filter((page) => page.translationKey === key)
    if (vanishedWithKey.length !== 1 || newWithKey.length !== 1) continue
    movedFrom.set(newWithKey[0].path, vanishedWithKey[0])
    consumedRowIds.add(vanishedWithKey[0].pageId)
  }

  const event = (
    type: ChangeType,
    path: string,
    summary: string,
    oldValue: string,
    newValue: string,
    field?: ChangeField,
  ): ChangeEvent => ({
    id: eventId(runDate, type, path, oldValue, newValue, field),
    type,
    path,
    summary,
    oldValue,
    newValue,
  })

  const writes: SyncPlan['writes'] = []

  for (const page of desired) {
    const moved = movedFrom.get(page.path)
    const existing = rowsByPath.get(page.path)

    if (existing) {
      const events: ChangeEvent[] = []
      if (existing.status === 'Fjarlægt')
        events.push(
          event(
            'Endurvakið',
            page.path,
            `Endurvakið: ${page.label}`,
            'Fjarlægt',
            'Virk',
          ),
        )
      if (existing.label !== page.label)
        events.push(
          event(
            'Breytt',
            page.path,
            `Heiti breytt: ${page.label}`,
            existing.label,
            page.label,
            'label',
          ),
        )
      if (listText(existing.featureFlags) !== listText(page.featureFlags))
        events.push(
          event(
            'Breytt',
            page.path,
            `Feature flags breytt: ${page.label}`,
            listText(existing.featureFlags),
            listText(page.featureFlags),
            'featureFlags',
          ),
        )
      if (listText(existing.audience) !== listText(page.audience))
        events.push(
          event(
            'Breytt',
            page.path,
            `Aðgengi breytt: ${page.label}`,
            listText(existing.audience),
            listText(page.audience),
            'audience',
          ),
        )
      const changed =
        events.length > 0 ||
        existing.category !== page.category ||
        existing.translationKey !== page.translationKey
      if (changed)
        writes.push({
          events,
          row: {
            kind: 'update',
            pageId: existing.pageId,
            page,
            status: 'Virk',
          },
        })
      continue
    }

    if (moved) {
      const events: ChangeEvent[] = [
        event('Fært', page.path, `Fært: ${page.label}`, moved.path, page.path),
      ]
      if (moved.label !== page.label)
        events.push(
          event(
            'Breytt',
            page.path,
            `Heiti breytt: ${page.label}`,
            moved.label,
            page.label,
            'label',
          ),
        )
      if (listText(moved.featureFlags) !== listText(page.featureFlags))
        events.push(
          event(
            'Breytt',
            page.path,
            `Feature flags breytt: ${page.label}`,
            listText(moved.featureFlags),
            listText(page.featureFlags),
            'featureFlags',
          ),
        )
      if (listText(moved.audience) !== listText(page.audience))
        events.push(
          event(
            'Breytt',
            page.path,
            `Aðgengi breytt: ${page.label}`,
            listText(moved.audience),
            listText(page.audience),
            'audience',
          ),
        )
      writes.push({
        events,
        row: { kind: 'update', pageId: moved.pageId, page, status: 'Virk' },
      })
      continue
    }

    writes.push({
      events: [
        event('Bætt við', page.path, `Bætt við: ${page.label}`, '', page.path),
      ],
      row: { kind: 'create', page },
    })
  }

  for (const row of pathRows) {
    if (row.status !== 'Virk' || desiredPaths.has(row.path)) continue
    if (consumedRowIds.has(row.pageId)) continue
    writes.push({
      events: [
        event('Fjarlægt', row.path, `Fjarlægt: ${row.label}`, row.path, ''),
      ],
      row: { kind: 'remove', pageId: row.pageId },
    })
  }

  const removedCount = writes.filter(({ row }) => row.kind === 'remove').length
  const activeCount = pathRows.filter((row) => row.status === 'Virk').length

  return { writes, removedCount, activeCount }
}

export const exceedsRemovalLimit = (plan: SyncPlan): boolean =>
  plan.activeCount > 0 && plan.removedCount / plan.activeCount > 0.25
