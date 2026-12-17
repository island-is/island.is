import { parseInformationLinks } from '@island.is/form-system/shared'
import { LinkV2 } from '@island.is/island-ui/core'
import { Fragment } from 'react'
import HtmlParser from 'react-html-parser'
import sanitizeHtml from 'sanitize-html'

const renderLinks = (text: string, index: number) => {
  const parts = parseInformationLinks(text)
  if (!parts.some((part) => part.href)) return
  return (
    <Fragment key={index}>
      {parts.map(({ text, href }, position) =>
        href ? (
          <LinkV2
            key={position}
            href={href}
            newTab
            color="blue400"
            underline="normal"
            underlineVisibility="always"
          >
            {text}
          </LinkV2>
        ) : (
          text
        ),
      )}
    </Fragment>
  )
}

export const renderInformationText = (text: string) =>
  HtmlParser(
    sanitizeHtml(text, {
      allowedTags: ['em', 'strong'],
      allowedAttributes: {},
    }),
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
      transform: (node, index) => {
        if (node.type === 'text' && node.data?.includes('](')) {
          return renderLinks(node.data, index)
        }
        if (node.type === 'tag' && node.name === 'span') {
          return <span key={index}>{node.data}</span>
        }
      },
    },
  )
