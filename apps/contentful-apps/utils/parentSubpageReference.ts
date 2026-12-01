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
  const ids: string[] = []
  let total = Infinity

  while (ids.length < total) {
    const response = await cma.entry.getMany({
      query: {
        content_type: 'organizationSubpage',
        [`fields.${PARENT_REFERENCE_FIELD_ID}.sys.id`]: parentId,
        'sys.archivedVersion[exists]': false,
        select: 'sys.id',
        limit: 1000,
        skip: ids.length,
      },
    })
    if (response.items.length === 0) break
    ids.push(...response.items.map((item) => item.sys.id))
    total = response.total
  }

  return ids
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

  // Every update adds one version, so this counts the updates since the subpage was published
  const unpublishedUpdateCount =
    subpage.sys.version - subpage.sys.publishedVersion - 1

  // Snapshots are listed newest first, so the first one is the published version
  const publishedFields =
    unpublishedUpdateCount > 0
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

  // Snapshots don't include tags, so an unpublished tag change can't be ruled out
  // from the fields alone. A single unpublished update is only safe to publish when
  // it is the change to the reference itself, which only this app makes.
  if (unpublishedUpdateCount > 1) return { status: 'notLive', title }

  if (unpublishedUpdateCount === 1) {
    const unpublishedUpdateIsReference =
      getParentId(subpage.fields) !== getParentId(publishedFields) &&
      isEqual(
        omit(subpage.fields, PARENT_REFERENCE_FIELD_ID),
        omit(publishedFields, PARENT_REFERENCE_FIELD_ID),
      )
    if (!unpublishedUpdateIsReference) return { status: 'notLive', title }
  }

  try {
    await cma.entry.publish({ entryId: subpageId }, draft)
  } catch {
    return { status: 'publishFailed', title }
  }
  return { status: 'synced' }
}
