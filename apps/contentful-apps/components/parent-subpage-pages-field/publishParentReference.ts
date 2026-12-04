import type {
  CollectionProp,
  EntryProps,
  KeyValueMap,
} from 'contentful-management'
import type { useCMA } from '@contentful/react-apps-toolkit'

import { toEntryLink } from './config'

type Fields = KeyValueMap
type CMAClient = ReturnType<typeof useCMA>

// The app SDK types come from an older contentful-management version, the
// client useCMA creates at runtime has entry.getPublished
interface EntryClientWithGetPublished {
  getPublished: (params: {
    query: Record<string, string | number>
  }) => Promise<CollectionProp<EntryProps>>
}

const getPublishedEntry = async (cma: CMAClient, entryId: string) =>
  (
    await (cma.entry as unknown as EntryClientWithGetPublished).getPublished({
      query: { 'sys.id': entryId, include: 0 },
    })
  ).items[0] as EntryProps | undefined

const sortKeys = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(sortKeys)
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, sortKeys((value as KeyValueMap)[key])]),
    )
  }
  return value
}

const isEqual = (a: unknown, b: unknown) =>
  JSON.stringify(sortKeys(a)) === JSON.stringify(sortKeys(b))

/** Fields where the draft differs from the published version, apart from the given field */
export const getOtherChangedFields = (
  draftFields: Fields,
  publishedFields: Fields,
  ignoredFieldId: string,
) =>
  [
    ...new Set([...Object.keys(draftFields), ...Object.keys(publishedFields)]),
  ].filter(
    (fieldId) =>
      fieldId !== ignoredFieldId &&
      !isEqual(draftFields[fieldId], publishedFields[fieldId]),
  )

export const withParentReference = (
  fields: Fields,
  parentReferenceFieldId: string,
  parentId: string | null,
  locale: string,
): Fields => {
  const next = { ...fields }
  if (parentId)
    next[parentReferenceFieldId] = { [locale]: toEntryLink(parentId) }
  else delete next[parentReferenceFieldId]
  return next
}

export type PublishParentReferenceResult =
  /** Both the draft and the published version already had this reference */
  | 'unchanged'
  /** The subpage has never been published, the change goes live with its first publish */
  | 'not-published'
  /** The published version was updated */
  | 'published'
  /** Only the reference was published, the editor's other unpublished changes are kept as a draft */
  | 'published-reference-only'
  /** The subpage's reference no longer matched `expectedParentId`, nothing was changed */
  | 'conflict'

export class PublishParentReferenceError extends Error {
  constructor(
    message: string,
    /** Whether the new reference is live on the website despite the error */
    readonly referencePublished = false,
  ) {
    super(message)
  }
}

const tagIds = (metadata?: EntryProps['metadata']) =>
  (metadata?.tags ?? []).map((tag) => tag.sys.id).sort()

const RESTORE_ATTEMPTS = 3

/**
 * Sets the parent reference of a subpage and publishes that change right away,
 * since the reference decides which parent subpage the subpage belongs to on
 * the website. Other unpublished changes on the subpage are not published: in
 * that case the published version gets the new reference and the draft is put
 * back on top of it.
 */
export const publishParentReference = async ({
  cma,
  entryId,
  parentReferenceFieldId,
  parentId,
  locale,
  expectedParentId,
  pageFieldId,
}: {
  cma: CMAClient
  entryId: string
  parentReferenceFieldId: string
  parentId: string | null
  locale: string
  /** Only change the reference if the subpage's draft still points to this parent subpage (null for a standalone subpage) */
  expectedParentId?: string | null
  /** The organization/project page field, which must match between the draft and the published version when setting a parent */
  pageFieldId?: string
}): Promise<PublishParentReferenceResult> => {
  const draft = await cma.entry.get({ entryId })

  const referenceOf = (fields: Fields) =>
    fields[parentReferenceFieldId]?.[locale]?.sys?.id ?? null

  if (
    expectedParentId !== undefined &&
    referenceOf(draft.fields) !== expectedParentId
  ) {
    return 'conflict'
  }

  const draftFields = withParentReference(
    draft.fields,
    parentReferenceFieldId,
    parentId,
    locale,
  )

  const updateDraft = (
    entry: EntryProps,
    fields: Fields,
    metadata = draft.metadata,
  ) => cma.entry.update({ entryId }, { ...entry, fields, metadata })

  const published = draft.sys.publishedVersion
    ? await getPublishedEntry(cma, entryId)
    : undefined

  if (
    referenceOf(draft.fields) === parentId &&
    (!published || referenceOf(published.fields) === parentId)
  ) {
    return published ? 'unchanged' : 'not-published'
  }

  if (!published) {
    if (!isEqual(draftFields, draft.fields))
      await updateDraft(draft, draftFields)
    return 'not-published'
  }

  // The website leaves out a subpage whose page doesn't match its parent's page,
  // so a move can't go live while the subpage's own page change is unpublished
  if (
    parentId &&
    pageFieldId &&
    !isEqual(draft.fields[pageFieldId], published.fields[pageFieldId])
  ) {
    throw new PublishParentReferenceError(
      'The subpage has an unpublished change to its organization or project page. Publish the subpage first and then add it again.',
    )
  }

  // Without the published tags, unpublished tag changes can't be kept out of the publish
  if (!published.metadata) {
    throw new PublishParentReferenceError(
      "The subpage's published tags could not be read. Publish the subpage for the change to take effect.",
    )
  }

  const hasOtherChanges =
    getOtherChangedFields(draftFields, published.fields, parentReferenceFieldId)
      .length > 0 ||
    // Unpublished tag changes must not be published along with the reference
    !isEqual(tagIds(draft.metadata), tagIds(published.metadata))

  if (!hasOtherChanges) {
    const updated = isEqual(draftFields, draft.fields)
      ? draft
      : await updateDraft(draft, draftFields)
    await cma.entry.publish({ entryId }, updated)
    return 'published'
  }

  // Publish the published version with the new reference, then put the draft back
  const publishedWithReference = await updateDraft(
    draft,
    withParentReference(
      published.fields,
      parentReferenceFieldId,
      parentId,
      locale,
    ),
    published.metadata,
  )

  // Put the editor's draft (with the new reference) back on top. Retry while no
  // one else has changed the entry, so the draft isn't lost to a failed request
  // Keep a copy of the draft where it can still be recovered from
  const logDraftCopy = (error?: unknown) =>
    console.error(
      `Unpublished changes of subpage ${entryId} that could not be put back`,
      JSON.stringify({ fields: draftFields, metadata: draft.metadata }),
      error,
    )

  const restoreDraft = async (
    expectedVersion: number,
    referencePublished: boolean,
  ) => {
    const outcome = referencePublished
      ? 'The change of parent is live on the website'
      : 'The change of parent could not be published'
    let lastError: unknown
    for (let attempt = 0; attempt < RESTORE_ATTEMPTS; attempt += 1) {
      const current = await cma.entry.get({ entryId }).catch(() => null)
      if (current && current.sys.version !== expectedVersion) {
        logDraftCopy()
        throw new PublishParentReferenceError(
          `${outcome}, but the subpage was changed by someone else in the meantime, so its earlier unpublished changes were not put back. A copy is in the browser console, check the subpage before publishing it.`,
          referencePublished,
        )
      }
      try {
        return await updateDraft(current ?? publishedWithReference, draftFields)
      } catch (error) {
        lastError = error
      }
    }
    logDraftCopy(lastError)
    throw new PublishParentReferenceError(
      `${outcome}, but the subpage's other unpublished changes could not be put back. A copy is in the browser console, contact the web team before editing the subpage.`,
      referencePublished,
    )
  }

  let publishedEntry: EntryProps
  try {
    publishedEntry = await cma.entry.publish(
      { entryId },
      publishedWithReference,
    )
  } catch (error) {
    await restoreDraft(publishedWithReference.sys.version, false)
    throw error
  }
  await restoreDraft(publishedEntry.sys.version, true)
  return 'published-reference-only'
}
