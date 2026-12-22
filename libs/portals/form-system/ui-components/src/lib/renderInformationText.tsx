import { parseInformationText } from '@island.is/form-system/shared'
import { Icon, LinkV2 } from '@island.is/island-ui/core'
import escape from 'lodash/escape'
import type { ReactNode } from 'react'
import HtmlParser, { processNodes, Transform } from 'react-html-parser'

import * as styles from './renderInformationText.css'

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
  parseInformationText(text)
    .map((part) => part.text)
    .join('')

export const renderInformationText = (text: string) =>
  HtmlParser(
    parseInformationText(text)
      .map(({ html, href }) =>
        href ? `<a href="${escape(href)}">${html}</a>` : html,
      )
      .join(''),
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
