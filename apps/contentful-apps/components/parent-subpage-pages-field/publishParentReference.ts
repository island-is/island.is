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
}: {
  cma: CMAClient
  entryId: string
  parentReferenceFieldId: string
  parentId: string | null
  locale: string
}): Promise<PublishParentReferenceResult> => {
  const draft = await cma.entry.get({ entryId })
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

  const referenceOf = (fields: Fields) =>
    fields[parentReferenceFieldId]?.[locale]?.sys?.id ?? null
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

  if (
    getOtherChangedFields(draftFields, published.fields, parentReferenceFieldId)
      .length === 0
  ) {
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
    published.metadata ?? draft.metadata,
  )
  let publishedEntry: EntryProps
  try {
    publishedEntry = await cma.entry.publish(
      { entryId },
      publishedWithReference,
    )
  } catch (error) {
    await updateDraft(publishedWithReference, draftFields)
    throw error
  }
  await updateDraft(publishedEntry, draftFields)
  return 'published-reference-only'
}
