import flatten from 'lodash/flatten'
import { BLOCKS, INLINES } from '@contentful/rich-text-types'
import type { CONTENT_TYPE } from '../../generated/contentfulTypes'
import type { SliceUnion } from '../../unions/slice.union'

export const createTerms = (termStrings: string[]): string[] => {
  const singleWords = termStrings.map((termString = '') => {
    const words = termString
      .toLowerCase()
      .replace(/[^a-záðéíóúýþæö]+/g, ' ') // remove all non characters
      .split(/\s+/)
    return words
  })
  return flatten(singleWords).filter((word) => word.length > 1) // filter out 1 letter words and empty string
}

export const extractStringsFromObject = (
  contentObject: object,
  maxDepth = 100,
  minimumWordCountToBeIncluded = 4,
): string => {
  // we have reached the max depth in the object
  if (maxDepth === 0) {
    return ''
  }
  return Object.values(contentObject).reduce((contentString, content) => {
    if (Array.isArray(content)) {
      // lets extract string from nested arrays
      return (
        contentString +
        extractStringsFromObject(
          { ...content },
          maxDepth - 1,
          minimumWordCountToBeIncluded,
        )
      )
    } else if (content && typeof content === 'object') {
      // lets extract string from nested objects
      return (
        contentString +
        extractStringsFromObject(
          content,
          maxDepth - 1,
          minimumWordCountToBeIncluded,
        )
      )
    } else if (typeof content === 'string') {
      try {
        const parsedContent = JSON.parse(content)
        return (
          contentString +
          extractStringsFromObject(
            parsedContent,
            maxDepth - 1,
            minimumWordCountToBeIncluded,
          )
        )
      } catch (e) {
        // only include strings that are at least of a minimum word count length
        if (content.split(/\s+/).length >= minimumWordCountToBeIncluded) {
          return `${contentString} ${content}`
        }
      }
    }
    return contentString
  }, '')
}

const getEntriesByTypeName = (contentList: any[], typename: string) =>
  contentList.filter((content) => content.typename === typename)

const getAssetsByContentType = (contentList: object[], contentType: string) => {
  const assets = getEntriesByTypeName(contentList, 'Asset')
  return assets.filter((asset) => asset.contentType === contentType)
}

const getProcessEntries = (contentList: object[]) =>
  getEntriesByTypeName(contentList, 'ProcessEntry')

export const numberOfLinks = (contentList: object[]) => {
  const processLinks = getProcessEntries(contentList).map(
    (entry) => new URL(entry.processLink, 'https://island.is'),
  )
  const fillAndSignProcessLinks = processLinks.filter((url) =>
    url.hostname.includes('dropandsign.is'),
  ).length
  const pdfProcessLinks = processLinks.filter((url) =>
    url.pathname.endsWith('.pdf'),
  ).length
  const wordProcessLinks = processLinks.filter((url) =>
    url.pathname.endsWith('.docx'),
  ).length
  const externalProcessLinks = processLinks.filter((url) => {
    if (url.hostname.includes('innskraning.island.is')) {
      return true
    }
    return !url.hostname.includes('island.is')
  }).length

  const pdfAssets = getAssetsByContentType(
    contentList,
    'application/pdf',
  ).length
  const wordAssets = getAssetsByContentType(
    contentList,
    'application/msword',
  ).length

  return {
    fillAndSignLinks: fillAndSignProcessLinks,
    pdfLinks: pdfAssets + pdfProcessLinks,
    wordLinks: wordAssets + wordProcessLinks,
    externalLinks:
      externalProcessLinks -
      pdfProcessLinks -
      wordProcessLinks -
      fillAndSignProcessLinks,
  }
}

export const numberOfProcessEntries = (contentList: any[]) =>
  getProcessEntries(contentList).length

const extractPrimitiveFields = (node: Record<string, unknown>) => {
  if (typeof node !== 'object') return node

  const map = new Map<string, unknown>()

  for (const key of Object.keys(node)) {
    if (typeof node[key] !== 'object') {
      map.set(key, node[key])
    }
  }

  return Object.fromEntries(map)
}

export const pruneEntryHyperlink = (node: any) => {
  const target = node?.data?.target
  const contentTypeId: CONTENT_TYPE = target?.sys?.contentType?.sys?.id

  // Keep specific non primitive fields since we'll need them when creating the urls
  if (contentTypeId === 'subArticle' && target.fields?.parent?.fields) {
    node.data.target = {
      ...target,
      fields: {
        ...extractPrimitiveFields(target.fields),
        parent: {
          ...target.fields.parent,
          fields: extractPrimitiveFields(target.fields.parent.fields),
        },
      },
    }
  } else if (
    contentTypeId === 'organizationSubpage' &&
    target.fields?.organizationPage?.fields
  ) {
    node.data.target = {
      ...target,
      fields: {
        ...extractPrimitiveFields(target.fields),
        organizationPage: {
          ...target.fields.organizationPage,
          fields: extractPrimitiveFields(target.fields.organizationPage.fields),
        },
        organizationParentSubpage: target.fields.organizationParentSubpage
          ? {
              ...target.fields.organizationParentSubpage,
              fields: extractPrimitiveFields(
                target.fields.organizationParentSubpage.fields,
              ),
            }
          : null,
      },
    }
  } else if (
    contentTypeId === 'organizationParentSubpage' &&
    target.fields?.organizationPage?.fields
  ) {
    node.data.target = {
      ...target,
      fields: {
        ...extractPrimitiveFields(target.fields),
        organizationPage: {
          ...target.fields.organizationPage,
          fields: extractPrimitiveFields(target.fields.organizationPage.fields),
        },
      },
    }
  } else if (
    (contentTypeId === 'projectSubpage' ||
      contentTypeId === 'projectParentSubpage') &&
    target.fields?.projectPage?.fields
  ) {
    node.data.target = {
      ...target,
      fields: {
        ...extractPrimitiveFields(target.fields),
        projectPage: {
          ...target.fields.projectPage,
          fields: extractPrimitiveFields(target.fields.projectPage.fields),
        },
      },
    }
  } else if (contentTypeId === 'price' && target.fields?.organization?.fields) {
    node.data.target = {
      ...target,
      fields: {
        ...extractPrimitiveFields(target.fields),
        parent: {
          ...target.fields.organization,
          fields: extractPrimitiveFields(target.fields.organization.fields),
        },
      },
    }
  }
  // In case there is no need to preserve non primitive fields we just remove them to prevent potential circularity
  else if (target?.fields) {
    node.data.target = {
      ...target,
      fields: extractPrimitiveFields(target.fields),
    }
  }
}

export const removeEntryHyperlinkFields = (node: any) => {
  if (
    node?.nodeType === 'entry-hyperlink' ||
    node?.nodeType === 'embedded-entry-inline'
  ) {
    pruneEntryHyperlink(node)
  } else if (node?.content && node.content.length > 0) {
    for (const contentNode of node.content) {
      removeEntryHyperlinkFields(contentNode)
    }
  }
}

export const pruneNonSearchableSliceUnionFields = (
  slice: typeof SliceUnion,
): typeof SliceUnion => {
  if ((slice as { typename?: string })?.typename === 'ConnectedComponent') {
    return {
      ...slice,
      json: {},
      configJson: {},
      translationStrings: {},
    }
  }
  if ((slice as { typename?: string })?.typename === 'Calculator') {
    return {
      ...slice,
      configJson: {},
    }
  }
  if ((slice as { typename?: string })?.typename === 'EmailSignup') {
    return {
      ...slice,
      configuration: {},
      translations: {},
    }
  }
  return slice
}

export const extractChildEntryIds = <T>(rootNode: {
  fields: T
  sys: { id: string }
}): string[] => {
  const childIds: string[] = []

  // Keys that don't lead to an entry id if traversed further down
  const skippedKeys = ['contentType', 'space', 'environment']

  const extractChildEntryIdsRecursive = (
    node: T,
    visited = new Set(),
    keyAbove = '',
  ) => {
    if (!node || visited.has(node)) return

    visited.add(node)

    for (const key in node) {
      const value = node[key]
      if (
        typeof value === 'string' &&
        keyAbove === 'sys' &&
        key === 'id' &&
        value !== rootNode.sys.id // The root node is not it's own child
      ) {
        childIds.push(value)
      } else if (
        typeof value === 'object' &&
        value !== null &&
        !skippedKeys.includes(key)
      ) {
        extractChildEntryIdsRecursive(value as T, visited, key)
      }
    }
  }

  extractChildEntryIdsRecursive(rootNode.fields)

  return childIds
}

interface EntryLike {
  sys?: { id?: string; contentType?: { sys?: { id?: string } } }
  fields?: {
    itemType?: string
    type?: string
    content?: RichTextNodeLike
    accordionItems?: EntryLike[]
  }
}

interface RichTextNodeLike {
  nodeType?: string
  data?: { target?: EntryLike }
  content?: RichTextNodeLike[]
}

// Accordion variants that render the content of their items as rich text,
// the others only show a line of text from each item
const ACCORDION_TYPES_SHOWING_CONTENT = ['accordion', 'accordion_minimal']

/**
 * Ids of the clickable generic lists shown by a page's rich text and slices,
 * either as a slice or embedded in the rich text, a one column text slice or
 * an accordion item. Links to other entries (e.g. other pages that show lists)
 * are not followed.
 */
const extractShownClickableGenericListIds = ({
  richText,
  slices,
  bottomSlices,
  onlyTextSlicesAreShown,
  bottomSlicesShowNestedContent,
}: {
  /** Rich text fields the page shows */
  richText: (RichTextNodeLike | undefined)[]
  slices?: unknown[]
  bottomSlices?: unknown[]
  /** Whether the page only shows the one column text slices in `slices` */
  onlyTextSlicesAreShown: boolean
  /**
   * Whether the page fetches the content of text slices and accordions in
   * `bottomSlices`, otherwise only lists that are bottom slices are shown
   */
  bottomSlicesShowNestedContent: boolean
}): string[] => {
  const entries: EntryLike[] = []

  const collectEmbeddedEntries = (node?: RichTextNodeLike) => {
    if (!node) return
    if (
      (node.nodeType === BLOCKS.EMBEDDED_ENTRY ||
        node.nodeType === INLINES.EMBEDDED_ENTRY) &&
      node.data?.target
    ) {
      // Embedded entries render like slices, e.g. an accordion shows the lists in its items
      collectSlice(node.data.target)
    }
    for (const child of node.content ?? []) {
      collectEmbeddedEntries(child)
    }
  }

  // Resolved entries can reference each other in a cycle
  const visitedSlices = new Set<EntryLike>()

  const collectSlice = (slice: EntryLike) => {
    if (visitedSlices.has(slice)) return
    visitedSlices.add(slice)
    switch (slice?.sys?.contentType?.sys?.id) {
      case 'oneColumnText':
        collectEmbeddedEntries(slice.fields?.content)
        break
      case 'accordionSlice':
        if (
          !ACCORDION_TYPES_SHOWING_CONTENT.includes(slice.fields?.type ?? '')
        ) {
          break
        }
        for (const item of slice.fields?.accordionItems ?? []) {
          collectEmbeddedEntries(item?.fields?.content)
        }
        break
      default:
        entries.push(slice)
    }
  }

  for (const slice of (bottomSlices ?? []) as EntryLike[]) {
    if (bottomSlicesShowNestedContent) collectSlice(slice)
    else entries.push(slice)
  }

  for (const slice of (slices ?? []) as EntryLike[]) {
    if (
      onlyTextSlicesAreShown &&
      slice?.sys?.contentType?.sys?.id !== 'oneColumnText'
    ) {
      continue
    }
    collectSlice(slice)
  }

  for (const document of richText) {
    collectEmbeddedEntries(document)
  }

  const ids = entries
    .filter(
      (entry) =>
        entry?.sys?.contentType?.sys?.id === 'genericList' &&
        entry.fields?.itemType === 'Clickable',
    )
    .map((entry) => entry.sys?.id)
    .filter((id): id is string => Boolean(id))

  return Array.from(new Set(ids))
}

/**
 * Ids of the clickable generic lists an organization subpage shows. Follows
 * what the page renders: the custom slice renderers only show one column text
 * slices, the table of contents renderer hides the description and the page
 * doesn't fetch the content of bottom slices.
 */
export const extractClickableGenericListIds = (fields: {
  description?: RichTextNodeLike
  slices?: unknown[]
  bottomSlices?: unknown[]
  sliceCustomRenderer?: string
}): string[] =>
  extractShownClickableGenericListIds({
    richText:
      fields.sliceCustomRenderer === 'SliceTableOfContents'
        ? []
        : [fields.description],
    slices: fields.slices,
    bottomSlices: fields.bottomSlices,
    onlyTextSlicesAreShown: Boolean(fields.sliceCustomRenderer),
    bottomSlicesShowNestedContent: false,
  })

/**
 * Ids of the clickable generic lists a project subpage shows. Slices shown as
 * tabs are one column text slices.
 */
export const extractProjectSubpageClickableGenericListIds = (fields: {
  content?: RichTextNodeLike
  slices?: unknown[]
  bottomSlices?: unknown[]
  renderSlicesAsTabs?: boolean
}): string[] =>
  extractShownClickableGenericListIds({
    richText: [fields.content],
    slices: fields.slices,
    bottomSlices: fields.bottomSlices,
    onlyTextSlicesAreShown: Boolean(fields.renderSlicesAsTabs),
    bottomSlicesShowNestedContent: true,
  })

/**
 * Tags a clickable generic list that a page shows, so the site search can find
 * the list's items and link them to the page they are shown on
 */
export const createShowsGenericListTag = (
  listId: string,
  page: { href: string; title: string },
) => ({
  key: listId,
  type: 'showsGenericList',
  value: JSON.stringify(page),
})
