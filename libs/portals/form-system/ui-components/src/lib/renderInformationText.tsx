import { parseInformationLinks } from '@island.is/form-system/shared'
import { Icon, LinkV2 } from '@island.is/island-ui/core'
import type { ReactNode } from 'react'
import HtmlParser, { processNodes, Transform } from 'react-html-parser'
import sanitizeHtml from 'sanitize-html'

import * as styles from './renderInformationText.css'

const hasBalancedFormatting = (html: string) => {
  const open: string[] = []
  for (const [, close, tag] of html.matchAll(/<(\/?)(em|strong)>/g)) {
    if (!close) open.push(tag)
    else if (open.pop() !== tag) return false
  }
  return open.length === 0
}

// Links are converted on the sanitized markup so labels may contain formatting.
const linkify = (html: string) =>
  parseInformationLinks(html)
    .map(({ text, href, markup }) =>
      !href
        ? text
        : hasBalancedFormatting(text) && text.replace(/<[^>]*>/g, '').trim()
        ? `<a href="${href.replace(/"/g, '&quot;')}">${text}</a>`
        : markup,
    )
    .join('')

// Text rewrites direct children with an href through the portal link renderer.
const InformationLink = ({
  url,
  children,
}: {
  url: string
  children: ReactNode
}) => (
  <LinkV2 href={url} newTab className={styles.link}>
    <span style={{ borderBottom: '1px solid currentColor' }}>
      {children}
      <Icon icon="open" type="outline" size="small" className={styles.icon} />
    </span>
  </LinkV2>
)

const transform: Transform = (node, index) => {
  if (node.type === 'tag' && node.name === 'a') {
    return (
      <InformationLink key={index} url={node.attribs?.href ?? ''}>
        {processNodes(node.children ?? [], transform)}
      </InformationLink>
    )
  }
  if (node.type === 'tag' && node.name === 'span') {
    return <span key={index}>{node.data}</span>
  }
}

export const getInformationTextLabel = (text: string) =>
  parseInformationLinks(text)
    .map((part) => part.text)
    .join('')
    .replace(/<\/?(em|strong)>/g, '')

export const renderInformationText = (text: string) =>
  HtmlParser(
    linkify(
      sanitizeHtml(text, {
        allowedTags: ['em', 'strong'],
        allowedAttributes: {},
      }),
    ),
    {
      preprocessNodes: (nodes) => {
        const preserveWhitespace = (node: typeof nodes[number]) => {
          if (
            node.type === 'text' &&
            node.data?.includes('\n') &&
            node.data.trim() === ''
          ) {
            node.type = 'tag'
            node.name = 'span'
          }
          node.children?.forEach(preserveWhitespace)
        }
        nodes.forEach(preserveWhitespace)
        return nodes
      },
      transform,
    },
  )
