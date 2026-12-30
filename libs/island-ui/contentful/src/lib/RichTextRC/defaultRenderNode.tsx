import cn from 'classnames'
import { Children, isValidElement, ReactNode } from 'react'
import { BLOCKS, INLINES } from '@contentful/rich-text-types'
import { Asset } from 'contentful'
import { RenderNode } from '@contentful/rich-text-react-renderer'
import slugify from '@sindresorhus/slugify'
import {
  getTextStyles,
  Blockquote,
  ResponsiveSpace,
  Box,
  Table as T,
  Text,
} from '@island.is/island-ui/core'
import {
  getOrganizationPageUrlPrefix,
  getProjectPageUrlPrefix,
} from '@island.is/shared/utils'
import Hyperlink from '../Hyperlink/Hyperlink'
import AssetLink from '../AssetLink/AssetLink'
import { formatInlineNumber } from './formatInlineNumber'
import * as styles from './RichText.css'

const defaultHeaderMargins: {
  marginBottom: ResponsiveSpace
  marginTop: ResponsiveSpace
} = { marginBottom: 2, marginTop: [5, 5, 5, 6] }

const componentMargins: {
  marginBottom: ResponsiveSpace
  marginTop: ResponsiveSpace
} = { marginBottom: [5, 5, 5, 6], marginTop: [5, 5, 5, 6] }

// Searches render node children recursively for the text
const getInnerText = (node: any): string => {
  if (typeof node === 'string') {
    return node
  }

  // we check all entries of this array for a valid string value
  if (Array.isArray(node)) {
    // check all array entries and return the first non empty string
    for (const entry of node) {
      // if the array entry is a non empty string return it
      if (typeof entry === 'string' && entry.length) {
        return entry
      } else {
        // the entry is an array or an object, try and find an embedded string
        const foundValue = getInnerText(entry)
        if (foundValue.length) {
          return foundValue
        }
      }
    }
  }

  if (typeof node === 'object' && node) {
    const inner = node?.props?.children ?? null
    return getInnerText(inner)
  }

  return ''
}
export const defaultRenderNodeObject: RenderNode = {
  [BLOCKS.HEADING_1]: (_node, children) => (
    <Box
      id={slugify(getInnerText(children))}
      component="h1"
      className={getTextStyles({ variant: 'h1' }) + ' ' + styles.heading}
      {...defaultHeaderMargins}
    >
      {children}
    </Box>
  ),
  [BLOCKS.HEADING_2]: (_node, children) => (
    <Box
      id={slugify(getInnerText(children))}
      component="h2"
      className={getTextStyles({ variant: 'h2' }) + ' ' + styles.heading}
      {...defaultHeaderMargins}
    >
      {children}
    </Box>
  ),
  [BLOCKS.HEADING_3]: (_node, children) => (
    <Box
      id={slugify(getInnerText(children))}
      component="h3"
      className={getTextStyles({ variant: 'h3' }) + ' ' + styles.heading}
      {...defaultHeaderMargins}
    >
      {children}
    </Box>
  ),
  [BLOCKS.HEADING_4]: (_node, children) => (
    <Box
      id={slugify(getInnerText(children))}
      component="h4"
      className={getTextStyles({ variant: 'h4' }) + ' ' + styles.heading}
      {...defaultHeaderMargins}
    >
      {children}
    </Box>
  ),
  [BLOCKS.HEADING_5]: (_node, children) => (
    <Box
      component="h5"
      className={getTextStyles({ variant: 'h5' }) + ' ' + styles.heading}
      {...defaultHeaderMargins}
    >
      {children}
    </Box>
  ),
  [BLOCKS.HEADING_6]: (_node, children) => (
    <Box
      component="p"
      className={getTextStyles({ variant: 'intro' }) + ' ' + styles.heading}
      marginTop={4}
      marginBottom={2}
    >
      {children}
    </Box>
  ),
  [BLOCKS.PARAGRAPH]: (_node, children) => (
    <Box component="p" className={getTextStyles({}) + ' ' + styles.paragraph}>
      {children}
    </Box>
  ),
  [BLOCKS.OL_LIST]: (_node, children) => (
    // An extra box container was added due to counter not resetting
    <Box>
      <Box component="ol" className={styles.orderedList}>
        {children}
      </Box>
    </Box>
  ),
  [BLOCKS.UL_LIST]: (_node, children) => (
    <Box component="ul" className={styles.unorderedList}>
      {children}
    </Box>
  ),
  [BLOCKS.LIST_ITEM]: (_node, children) => (
    <Box component="li" className={styles.listItem}>
      {children}
    </Box>
  ),
  [BLOCKS.QUOTE]: (_node, children) => (
    <Box {...componentMargins}>
      <Blockquote>{children}</Blockquote>
    </Box>
  ),
  [BLOCKS.HR]: () => (
    <Box {...componentMargins}>
      <hr />
    </Box>
  ),
  [BLOCKS.TABLE]: (_node, children) => {
    // The HTML parser inserts the implied <tbody> when parsing the server
    // HTML, and React 19 fails hydration on any structure the parser had to
    // correct — so body rows must be wrapped in an explicit <tbody>.
    const rows = Children.toArray(children as ReactNode)
    const isHead = (row: unknown) => isValidElement(row) && row.type === T.Head
    return (
      <Box className={cn(styles.clearBoth, styles.tableContainer)}>
        <T.Table>
          {rows.filter(isHead)}
          <T.Body>{rows.filter((row) => !isHead(row))}</T.Body>
        </T.Table>
      </Box>
    )
  },
  [BLOCKS.TABLE_ROW]: (_node, children) => {
    if (
      (children as { nodeType: string }[])?.every(
        (childNode) => childNode?.nodeType === BLOCKS.TABLE_HEADER_CELL,
      )
    ) {
      // Header cells need their row: bare <th> under <thead> is another
      // parser-corrected structure that breaks React 19 hydration.
      return (
        <T.Head>
          <T.Row>{children}</T.Row>
        </T.Head>
      )
    }
    return <T.Row>{children}</T.Row>
  },
  [BLOCKS.TABLE_HEADER_CELL]: (_node, children) => (
    <T.HeadData>{children}</T.HeadData>
  ),
  [BLOCKS.TABLE_CELL]: (_node, children) => <T.Data>{children}</T.Data>,
  [BLOCKS.EMBEDDED_ASSET]: (node) => {
    const url = node?.data?.target?.fields?.file?.url
    const title = node?.data?.target?.fields?.title
    const description = node?.data?.target?.fields?.description

    const contentType = node?.data?.target?.fields?.file?.contentType

    const secureUrl = url?.startsWith('//') ? `https:${url}` : url

    if (!contentType || contentType.startsWith('image/')) {
      return (
        <Box marginTop={url ? 5 : 0}>
          <img src={secureUrl} alt={description || ''} loading="lazy" />
        </Box>
      )
    }

    if (url && title) {
      return (
        <Box marginTop={5}>
          <AssetLink title={title} url={secureUrl} />
        </Box>
      )
    }

    return null
  },
  [INLINES.EMBEDDED_ENTRY]: (node) => {
    const contentTypeId = node?.data?.target?.sys?.contentType?.sys?.id

    if (contentTypeId === 'inlineNumber') {
      const value = node?.data?.target?.fields?.value
      if (typeof value !== 'number') return null

      return (
        <span>
          {formatInlineNumber(value, node?.data?.target?.sys?.locale)}
        </span>
      )
    }

    // In case something other than the price or inline number content types is inline embedded we ignore it
    if (contentTypeId !== 'price') return null

    const amount = node?.data?.target?.fields?.amount
    if (typeof amount !== 'number') return null

    let postfix = 'krónur'

    const amountEndsWithOne = amount % 10 === 1
    const amountEndsWithEleven = amount % 100 === 11

    if (amountEndsWithOne && !amountEndsWithEleven) {
      postfix = 'króna'
    }

    // For other than icelandic locales display 'ISK' as a postfix
    if (
      node?.data?.target?.sys?.locale &&
      node.data.target.sys.locale !== 'is-IS'
    ) {
      postfix = 'ISK'
    }

    // Format the amount so it displays dots (Example of a displayed value: 2.700 krónur)
    const formatter = new Intl.NumberFormat('de-DE')

    const displayedValue = `${formatter.format(amount)} ${postfix}`

    return <span>{displayedValue}</span>
  },
  [INLINES.HYPERLINK]: (node, children) => (
    <Hyperlink href={node.data.uri}>{children}</Hyperlink>
  ),
  [INLINES.ASSET_HYPERLINK]: (node, children) => {
    const asset = node.data.target as unknown as Asset
    // The url might not contain a protocol that's why we prepend https:
    // https://www.contentful.com/developers/docs/concepts/images/
    let url: string
    if (asset?.fields?.file?.url) {
      url = asset.fields.file.url.startsWith('//')
        ? `https:${asset.fields.file.url}`
        : asset.fields.file.url
    } else {
      url = ''
    }
    return url ? (
      <Hyperlink href={url}>{children}</Hyperlink>
    ) : (
      <Text as="span">{children}</Text>
    )
  },
  [INLINES.ENTRY_HYPERLINK]: (node, children) => {
    const entry = node.data.target
    const type = entry?.sys?.contentType?.sys?.id

    if (!type) return <Text as="span">{children}</Text>

    switch (type) {
      case 'article':
        return entry?.fields?.slug ? (
          <Hyperlink
            href={`/${
              entry.sys?.locale === 'is-IS' ? '' : entry.sys?.locale + '/'
            }${entry?.fields?.slug}`}
          >
            {children}
          </Hyperlink>
        ) : null
      case 'subArticle': {
        let href = ''
        const parentSlug = entry?.fields.parent?.fields?.slug ?? ''
        if (parentSlug) {
          href = `${parentSlug}/${entry?.fields.url?.split('/')?.pop() ?? ''}`
        }

        // Make sure that the href starts with a slash
        if (href && !href.startsWith('/')) {
          href = `/${href}`
        }

        return href ? (
          <Hyperlink
            href={`${
              !entry?.sys?.locale || entry.sys.locale === 'is-IS'
                ? ''
                : `/${entry.sys.locale}`
            }${href}`}
          >
            {children}
          </Hyperlink>
        ) : null
      }
      case 'organizationPage': {
        const prefix = getOrganizationPageUrlPrefix(entry?.sys?.locale)
        return entry.fields.slug ? (
          <Hyperlink href={`/${prefix}/${entry.fields.slug}`}>
            {children}
          </Hyperlink>
        ) : null
      }
      case 'organizationParentSubpage': {
        if (
          !entry?.fields?.slug ||
          !entry.fields.organizationPage?.fields?.slug
        ) {
          return null
        }
        const prefix = getOrganizationPageUrlPrefix(entry.sys?.locale)
        return (
          <Hyperlink
            href={`/${prefix}/${entry.fields.organizationPage.fields.slug}/${entry.fields.slug}`}
          >
            {children}
          </Hyperlink>
        )
      }
      case 'organizationSubpage': {
        if (
          !entry?.fields?.slug ||
          !entry.fields.organizationPage?.fields?.slug
        ) {
          return null
        }
        const prefix = getOrganizationPageUrlPrefix(entry.sys?.locale)
        if (entry.fields.organizationParentSubpage?.fields?.slug) {
          return (
            <Hyperlink
              href={`/${prefix}/${entry.fields.organizationPage.fields.slug}/${entry.fields.organizationParentSubpage.fields.slug}/${entry.fields.slug}`}
            >
              {children}
            </Hyperlink>
          )
        }
        return (
          <Hyperlink
            href={`/${prefix}/${entry.fields.organizationPage.fields.slug}/${entry.fields.slug}`}
          >
            {children}
          </Hyperlink>
        )
      }
      case 'projectPage': {
        if (!entry?.fields?.slug) return <Text as="span">{children}</Text>
        const prefix = getProjectPageUrlPrefix(entry.sys?.locale)
        return (
          <Hyperlink href={`/${prefix}/${entry.fields.slug}`}>
            {children}
          </Hyperlink>
        )
      }
      // A project subpage that is a chapter in a parent subpage is linked to directly,
      // since the subpage has no field pointing to the parent subpage it belongs to
      case 'projectSubpage':
      case 'projectParentSubpage': {
        if (!entry?.fields?.slug || !entry.fields.projectPage?.fields?.slug) {
          return <Text as="span">{children}</Text>
        }
        const prefix = getProjectPageUrlPrefix(entry.sys?.locale)
        return (
          <Hyperlink
            href={`/${prefix}/${entry.fields.projectPage.fields.slug}/${entry.fields.slug}`}
          >
            {children}
          </Hyperlink>
        )
      }
      case 'bloodDonationRestriction': {
        const isEnglishLocale = entry?.sys?.locale?.startsWith('en')
        const prefix = getOrganizationPageUrlPrefix(entry?.sys?.locale)
        const organizationPageSlug = isEnglishLocale
          ? 'icelandic-blood-bank'
          : 'blodbankinn'
        const slug = isEnglishLocale ? 'affecting-factors' : 'ahrif-a-blodgjof'

        const id = entry?.sys?.id

        if (!id) {
          return null
        }

        return (
          <Hyperlink href={`/${prefix}/${organizationPageSlug}/${slug}/${id}`}>
            {children}
          </Hyperlink>
        )
      }
      default:
        return null
    }
  },
}
