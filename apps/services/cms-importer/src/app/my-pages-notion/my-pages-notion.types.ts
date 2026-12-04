export type NavigationName = { id: string; defaultMessage: string } | string

export interface NavigationNode {
  name: NavigationName
  path?: string
  navHide?: boolean
  external?: boolean
  featureFlags?: string[]
  children?: NavigationNode[]
}

export interface FlatNavigationItem {
  path: string
  name: NavigationName
  categoryName: NavigationName
  depth: number
  featureFlags: string[]
}

export interface DesiredPage {
  path: string
  label: string
  category: string
  translationKey: string | null
  featureFlags: string[]
}

export interface PageListRow {
  pageId: string
  path: string
  label: string
  category: string
  status: 'Virk' | 'Fjarlægt'
  translationKey: string | null
  featureFlags: string[]
}

export type ChangeType =
  | 'Bætt við'
  | 'Breytt'
  | 'Fært'
  | 'Fjarlægt'
  | 'Endurvakið'

export interface ChangeEvent {
  id: string
  type: ChangeType
  path: string
  summary: string
  oldValue: string
  newValue: string
}

export type RowWrite =
  | { kind: 'create'; page: DesiredPage }
  | { kind: 'update'; pageId: string; page: DesiredPage; status: 'Virk' }
  | { kind: 'remove'; pageId: string }

export interface SyncPlan {
  writes: { events: ChangeEvent[]; row: RowWrite }[]
  removedCount: number
  activeCount: number
}
