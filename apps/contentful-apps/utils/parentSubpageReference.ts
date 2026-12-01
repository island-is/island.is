import type { KeyValueMap } from 'contentful-management'
import isEqual from 'lodash/isEqual'
import omit from 'lodash/omit'
import type { CMAClient } from '@contentful/app-sdk'

import { DEFAULT_LOCALE } from '../constants'

export const PARENT_REFERENCE_FIELD_ID = 'organizationParentSubpage'

export const getParentId = (fields?: KeyValueMap): string | null =>
  fields?.[PARENT_REFERENCE_FIELD_ID]?.[DEFAULT_LOCALE]?.sys?.id ?? null

const withParentReference = (
  fields: KeyValueMap,
  parentId: string | null,
): KeyValueMap => {
  if (!parentId) return omit(fields, PARENT_REFERENCE_FIELD_ID)
  return {
    ...fields,
    [PARENT_REFERENCE_FIELD_ID]: {
      [DEFAULT_LOCALE]: {
        sys: { id: parentId, linkType: 'Entry', type: 'Link' },
      },
    },
  }
}

/**
 * Ids of the organization subpages whose draft points to the given parent
 * subpage, including ones that have since been removed from its pages
 */
export const getSubpageIdsReferencingParent = async (
  cma: CMAClient,
  parentId: string,
): Promise<string[]> => {
  const response = await cma.entry.getMany({
    query: {
      content_type: 'organizationSubpage',
      [`fields.${PARENT_REFERENCE_FIELD_ID}.sys.id`]: parentId,
      'sys.archivedVersion[exists]': false,
      select: 'sys.id',
      limit: 1000,
    },
  })
  return response.items.map((item) => item.sys.id)
}

export type SyncParentReferenceResult =
  | { status: 'synced' }
  // The reference can't go live without also publishing other unpublished changes
  | { status: 'notLive'; title: string }
  | { status: 'publishFailed'; title: string }

/**
 * Makes the published version of an organization subpage point to the parent
 * subpage it's listed under, or to no parent subpage when it has been removed
 * from the parent's pages. The subpage gets published if the reference is its
 * only unpublished change.
 */
export const syncPublishedParentReference = async (
  cma: CMAClient,
  subpageId: string,
  parentId: string,
  targetParentId: string | null,
): Promise<SyncParentReferenceResult> => {
  const subpage = await cma.entry.get({ entryId: subpageId })
  const draftParentId = getParentId(subpage.fields)
  const title: string = subpage.fields.title?.[DEFAULT_LOCALE] ?? subpageId

  // Subpages that belong to another parent subpage get synced when that one is published
  if (draftParentId && draftParentId !== parentId) return { status: 'synced' }
  if (subpage.sys.archivedVersion) return { status: 'synced' }

  const draft =
    draftParentId === targetParentId
      ? subpage
      : await cma.entry.update(
          { entryId: subpageId },
          {
            ...subpage,
            fields: withParentReference(subpage.fields, targetParentId),
          },
        )

  // Subpages that have never been published get the reference when they are
  if (!subpage.sys.publishedVersion) return { status: 'synced' }

  const hasUnpublishedChanges =
    subpage.sys.version > subpage.sys.publishedVersion + 1

  // Snapshots are listed newest first, so the first one is the published version
  const publishedFields = hasUnpublishedChanges
    ? (
        await cma.snapshot.getManyForEntry({
          entryId: subpageId,
          query: { limit: 1 },
        })
      ).items[0]?.snapshot.fields
    : subpage.fields

  // Without the published version there's no telling what publishing would change
  if (!publishedFields) return { status: 'notLive', title }

  if (getParentId(publishedFields) === targetParentId) {
    return { status: 'synced' }
  }

  const onlyReferenceIsUnpublished = isEqual(
    omit(draft.fields, PARENT_REFERENCE_FIELD_ID),
    omit(publishedFields, PARENT_REFERENCE_FIELD_ID),
  )

  if (!onlyReferenceIsUnpublished) return { status: 'notLive', title }

  try {
    await cma.entry.publish({ entryId: subpageId }, draft)
  } catch {
    return { status: 'publishFailed', title }
  }
  return { status: 'synced' }
}
