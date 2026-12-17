import { parseInformationLinks } from '@island.is/form-system/shared'
import { LinkV2 } from '@island.is/island-ui/core'
import HtmlParser, { processNodes, Transform } from 'react-html-parser'
import sanitizeHtml from 'sanitize-html'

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

const transform: Transform = (node, index) => {
  if (node.type === 'tag' && node.name === 'a') {
    return (
      <LinkV2
        key={index}
        href={node.attribs?.href ?? ''}
        newTab
        color="blue400"
        underline="normal"
        underlineVisibility="always"
      >
        {processNodes(node.children ?? [], transform)}
      </LinkV2>
    )
  }
  if (node.type === 'tag' && node.name === 'span') {
    return <span key={index}>{node.data}</span>
  }
}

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
