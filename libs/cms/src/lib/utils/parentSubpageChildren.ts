import { orderParentSubpageChildren } from '@island.is/shared/utils'

interface EntryWithId {
  sys: { id: string; createdAt?: string }
}

/**
 * For code that only has the parent entry at hand (search indexer, slices):
 * the entries in `pages` whose parent reference points back to the parent, in
 * `pages` order. Children that point to the parent but aren't in `pages` can't
 * be found this way, the Contentful app adds every new child to `pages`.
 */
export const getChildrenListedInPages = <T extends EntryWithId>(
  parentId: string,
  pages: (T | null | undefined)[] | null | undefined,
  getParentReferenceId: (page: T) => string | null | undefined,
): T[] =>
  orderParentSubpageChildren(
    pages,
    (pages ?? []).filter(
      (page): page is T =>
        Boolean(page?.sys?.id) && getParentReferenceId(page as T) === parentId,
    ),
  )
