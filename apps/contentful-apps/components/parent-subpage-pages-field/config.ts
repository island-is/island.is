import type { EntryProps } from 'contentful-management'
import type { EntityStatus } from '@contentful/f36-components'

export interface ParentSubpageConfig {
  /** Content type of the child pages */
  childContentTypeId: string
  childContentTypeLabel: string
  /** Field on the child that points to its parent subpage, the source of truth for which parent a child belongs to */
  parentReferenceFieldId: string
  /** Field on both the parent and the child that points to the organization or project page they belong to */
  pageFieldId: string
}

export const PARENT_SUBPAGE_CONFIG: Record<string, ParentSubpageConfig> = {
  organizationParentSubpage: {
    childContentTypeId: 'organizationSubpage',
    childContentTypeLabel: 'Organization Subpage',
    parentReferenceFieldId: 'organizationParentSubpage',
    pageFieldId: 'organizationPage',
  },
  projectParentSubpage: {
    childContentTypeId: 'projectSubpage',
    childContentTypeLabel: 'Project Subpage',
    parentReferenceFieldId: 'projectParentSubpage',
    pageFieldId: 'projectPage',
  },
}

export interface EntryLink {
  sys: { type: 'Link'; linkType: 'Entry'; id: string }
}

export const toEntryLink = (id: string): EntryLink => ({
  sys: { type: 'Link', linkType: 'Entry', id },
})

export const getEntryStatus = (entry: EntryProps): EntityStatus => {
  if (entry.sys.archivedVersion) return 'archived'
  if (!entry.sys.publishedVersion) return 'draft'
  if (entry.sys.version > entry.sys.publishedVersion + 1) return 'changed'
  return 'published'
}

/** Whether a Contentful Management API error means the entry doesn't exist (e.g. it was deleted) */
export const isNotFoundError = (error: unknown) => {
  const { name, message } = (error ?? {}) as { name?: string; message?: string }
  if (name === 'NotFound') return true
  try {
    return JSON.parse(message ?? '')?.status === 404
  } catch {
    return false
  }
}
