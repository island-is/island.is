import { CollectionProp, EntryProps, KeyValueMap } from 'contentful-management'
import { CMAClient } from '@contentful/app-sdk'
import sindresorhusSlugify from '@sindresorhus/slugify'

import {
  CONTENTFUL_ENVIRONMENT,
  CONTENTFUL_SPACE,
  CUSTOM_SLUGIFY_REPLACEMENTS,
  DEFAULT_LOCALE,
  DEV_WEB_BASE_URL,
} from '../constants'

export const getContentfulEntries = async (
  cma: CMAClient,
  contentType: string,
  query?: Record<string, string>,
) => {
  const items: EntryProps<KeyValueMap>[] = []
  let response: CollectionProp<EntryProps<KeyValueMap>> | null = null

  let chunkSize = 1000

  while (
    chunkSize > 0 &&
    (response === null || items.length < response.total)
  ) {
    try {
      response = await cma.entry.getMany({
        environmentId: CONTENTFUL_ENVIRONMENT,
        spaceId: CONTENTFUL_SPACE,
        query: {
          content_type: contentType,
          limit: chunkSize,
          skip: items.length,
          ...query,
        },
      })
      for (const item of response.items) {
        items.push(item)
      }
    } catch (error: unknown) {
      if (
        ((error as { message?: string })?.message as string)
          ?.toLowerCase()
          ?.includes('response size too big')
      ) {
        chunkSize = Math.floor(chunkSize / 2)
      } else {
        return items
      }
    }
  }

  return items
}

export const parseContentfulErrorMessage = (error: unknown) => {
  let errorMessage = ''
  try {
    const errorObject = JSON.parse((error as { message: string })?.message)
      ?.details?.errors?.[0]
    errorMessage = `${errorObject?.details ?? ''}${
      errorObject?.value ? ' - value: ' + errorObject.value : ''
    }`
  } catch (_) {
    // Do nothing in case an error occurs during JSON.parse()
  }
  return errorMessage
}

export const slugifyDate = (value: string) => {
  if (!value) return ''
  try {
    const date = new Date(value)
    return `${date.getDate()}-${date.getMonth() + 1}-${date.getFullYear()}`
  } catch {
    return ''
  }
}

/**
 * The parent subpage a subpage belongs to, read from the subpage's own parent
 * reference. The preview (dev) web shows drafts, so a deleted or archived parent
 * means the subpage is standalone but an unpublished one doesn't.
 */
const getParentSubpage = async (
  entry: EntryProps<KeyValueMap>,
  parentReferenceFieldId: string,
  cma: CMAClient,
) => {
  const parentId =
    entry.fields[parentReferenceFieldId]?.[DEFAULT_LOCALE]?.sys?.id
  if (!parentId) return null
  const parent = await cma.entry.get({ entryId: parentId }).catch(() => null)
  return parent && !parent.sys.archivedVersion ? parent : null
}

export const previewLinkHandler = {
  vacancy: (entry: EntryProps<KeyValueMap>) => {
    return `${DEV_WEB_BASE_URL}/starfatorg/c-${entry.sys.id}`
  },
  article: (entry: EntryProps<KeyValueMap>) => {
    return `${DEV_WEB_BASE_URL}/${entry.fields.slug[DEFAULT_LOCALE]}`
  },
  subArticle: async (entry: EntryProps<KeyValueMap>, cma: CMAClient) => {
    const parentArticleId = entry.fields.parent?.[DEFAULT_LOCALE]?.sys?.id
    const parentArticle = await cma.entry.get({
      entryId: parentArticleId,
    })
    return `${DEV_WEB_BASE_URL}/${
      parentArticle?.fields?.slug[DEFAULT_LOCALE]
    }/${entry.fields.url[DEFAULT_LOCALE]?.split('/')?.pop() ?? ''}`
  },
  organizationPage: (entry: EntryProps<KeyValueMap>) => {
    return `${DEV_WEB_BASE_URL}/s/${entry.fields.slug[DEFAULT_LOCALE]}`
  },
  projectPage: (entry: EntryProps<KeyValueMap>) => {
    return `${DEV_WEB_BASE_URL}/v/${entry.fields.slug[DEFAULT_LOCALE]}`
  },
  projectSubpage: async (entry: EntryProps<KeyValueMap>, cma: CMAClient) => {
    const projectPageId = entry.fields.projectPage?.[DEFAULT_LOCALE]?.sys?.id
    const slug = entry.fields.slug?.[DEFAULT_LOCALE]
    if (!projectPageId || !slug) return ''
    const [projectPage, parentSubpage] = await Promise.all([
      cma.entry.get({ entryId: projectPageId }),
      getParentSubpage(entry, 'projectParentSubpage', cma),
    ])
    const projectPageSlug = projectPage?.fields?.slug?.[DEFAULT_LOCALE]
    if (!projectPageSlug) return ''
    // A chapter of a parent subpage lives under the parent's slug
    if (parentSubpage) {
      const parentSubpageSlug = parentSubpage.fields?.slug?.[DEFAULT_LOCALE]
      if (!parentSubpageSlug) return ''
      return `${DEV_WEB_BASE_URL}/v/${projectPageSlug}/${parentSubpageSlug}/${slug}`
    }
    return `${DEV_WEB_BASE_URL}/v/${projectPageSlug}/${slug}`
  },
  projectParentSubpage: async (
    entry: EntryProps<KeyValueMap>,
    cma: CMAClient,
  ) => {
    const projectPageId = entry.fields.projectPage?.[DEFAULT_LOCALE]?.sys?.id
    const slug = entry.fields.slug?.[DEFAULT_LOCALE]
    if (!projectPageId || !slug) return ''
    const projectPage = await cma.entry.get({ entryId: projectPageId })
    const projectPageSlug = projectPage?.fields?.slug?.[DEFAULT_LOCALE]
    if (!projectPageSlug) return ''
    return `${DEV_WEB_BASE_URL}/v/${projectPageSlug}/${slug}`
  },
  organizationSubpage: async (
    entry: EntryProps<KeyValueMap>,
    cma: CMAClient,
  ) => {
    const organizationPageId =
      entry.fields.organizationPage?.[DEFAULT_LOCALE]?.sys?.id
    const [organizationPage, parentSubpage] = await Promise.all([
      cma.entry.get({
        entryId: organizationPageId,
      }),
      getParentSubpage(entry, 'organizationParentSubpage', cma),
    ])

    const orgPageSlug = organizationPage?.fields?.slug?.[DEFAULT_LOCALE]
    const slug = entry.fields.slug[DEFAULT_LOCALE]

    if (!parentSubpage) {
      return `${DEV_WEB_BASE_URL}/s/${orgPageSlug}/${slug}`
    }
    const parentSubpageSlug = parentSubpage.fields?.slug?.[DEFAULT_LOCALE]
    if (!parentSubpageSlug) return ''
    return `${DEV_WEB_BASE_URL}/s/${orgPageSlug}/${parentSubpageSlug}/${slug}`
  },
  anchorPage: (entry: EntryProps<KeyValueMap>) => {
    const middlePart =
      entry.fields.pageType?.[DEFAULT_LOCALE] === 'Digital Iceland Service'
        ? 's/stafraent-island/thjonustur'
        : 'lifsvidburdir'

    return `${DEV_WEB_BASE_URL}/${middlePart}/${entry.fields.slug[DEFAULT_LOCALE]}`
  },
  lifeEventPage: (entry: EntryProps<KeyValueMap>) => {
    return `${DEV_WEB_BASE_URL}/lifsvidburdir/${entry.fields.slug[DEFAULT_LOCALE]}`
  },
  news: (entry: EntryProps<KeyValueMap>) => {
    return `${DEV_WEB_BASE_URL}/frett/${entry.fields.slug[DEFAULT_LOCALE]}`
  },
  manual: (entry: EntryProps<KeyValueMap>) => {
    return `${DEV_WEB_BASE_URL}/handbaekur/${entry.fields.slug[DEFAULT_LOCALE]}`
  },
  organizationParentSubpage: async (
    entry: EntryProps<KeyValueMap>,
    cma: CMAClient,
  ) => {
    const organizationPageId =
      entry.fields.organizationPage?.[DEFAULT_LOCALE]?.sys?.id
    const organizationPage = await cma.entry.get({
      entryId: organizationPageId,
      environmentId: CONTENTFUL_ENVIRONMENT,
      spaceId: CONTENTFUL_SPACE,
    })
    const orgPageSlug = organizationPage?.fields?.slug?.[DEFAULT_LOCALE]

    return `${DEV_WEB_BASE_URL}/s/${orgPageSlug}/${entry.fields.slug[DEFAULT_LOCALE]}`
  },
}

export const slugify = (value: string) => {
  return sindresorhusSlugify(value, {
    customReplacements: CUSTOM_SLUGIFY_REPLACEMENTS,
  })
}
