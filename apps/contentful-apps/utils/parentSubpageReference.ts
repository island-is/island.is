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
 * Makes the published version of an organization subpage point to the parent
 * subpage it's listed under, or to no parent subpage when it has been removed
 * from the parent's pages. The subpage gets published if the reference is its
 * only unpublished change.
 *
 * Returns the subpage title when the reference can't go live without also
 * publishing other unpublished changes, otherwise null.
 */
export const syncPublishedParentReference = async (
  cma: CMAClient,
  subpageId: string,
  parentId: string,
  targetParentId: string | null,
): Promise<string | null> => {
  const subpage = await cma.entry.get({ entryId: subpageId })
  const draftParentId = getParentId(subpage.fields)

  // Subpages that belong to another parent subpage get synced when that one is published
  if (draftParentId && draftParentId !== parentId) return null
  if (subpage.sys.archivedVersion) return null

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
  if (!subpage.sys.publishedVersion) return null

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

  if (getParentId(publishedFields) === targetParentId) return null

  const onlyReferenceIsUnpublished =
    Boolean(publishedFields) &&
    isEqual(
      omit(draft.fields, PARENT_REFERENCE_FIELD_ID),
      omit(publishedFields, PARENT_REFERENCE_FIELD_ID),
    )

  if (!onlyReferenceIsUnpublished) {
    return subpage.fields.title?.[DEFAULT_LOCALE] ?? subpageId
  }

  await cma.entry.publish({ entryId: subpageId }, draft)
  return null
}
