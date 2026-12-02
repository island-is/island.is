interface EntryWithId {
  sys: { id: string; updatedAt?: string }
}

/**
 * A subpage belongs to the parent subpage its own parent reference points to
 * (organizationSubpage.organizationParentSubpage, projectSubpage.projectParentSubpage).
 * The parent's `pages` field only decides the order of its children:
 * - Children are ordered by their position in `pages`
 * - Entries in `pages` that aren't children are ignored
 * - Children missing from `pages` go last, ordered by when they were last
 *   updated. On published content that's when they were last published, and
 *   adding a subpage publishes its parent reference, so they show in the order
 *   they were added until the parent's new order is published
 */
export const orderParentSubpageChildren = <T extends EntryWithId>(
  pages: (EntryWithId | null | undefined)[] | null | undefined,
  children: T[],
): T[] => {
  const positionInPages = new Map<string, number>()
  for (const [index, page] of (pages ?? []).entries()) {
    const id = page?.sys?.id
    if (id && !positionInPages.has(id)) positionInPages.set(id, index)
  }

  const seenIds = new Set<string>()
  const uniqueChildren = children.filter((child) => {
    const id = child?.sys?.id
    if (!id || seenIds.has(id)) return false
    seenIds.add(id)
    return true
  })

  return uniqueChildren.sort((a, b) => {
    const positionA = positionInPages.get(a.sys.id)
    const positionB = positionInPages.get(b.sys.id)
    if (positionA !== undefined && positionB !== undefined)
      return positionA - positionB
    if (positionA !== undefined) return -1
    if (positionB !== undefined) return 1
    const updatedA = a.sys.updatedAt ?? ''
    const updatedB = b.sys.updatedAt ?? ''
    if (updatedA !== updatedB) return updatedA < updatedB ? -1 : 1
    return a.sys.id < b.sys.id ? -1 : 1
  })
}
