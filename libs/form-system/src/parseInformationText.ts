import unescape from 'lodash/unescape'
import sanitizeHtml from 'sanitize-html'
import { parseInformationLinks } from './parseInformationLinks'

const plainText = (html: string) =>
  unescape(html.replace(/<\/?(em|strong)>/g, ''))

const hasBalancedFormatting = (html: string) => {
  const open: string[] = []
  for (const [, close, tag] of html.matchAll(/<(\/?)(em|strong)>/g)) {
    if (!close) open.push(tag)
    else if (open.pop() !== tag) return false
  }
  return open.length === 0
}

export const parseInformationText = (text: string) =>
  parseInformationLinks(
    sanitizeHtml(text, {
      allowedTags: ['em', 'strong'],
      allowedAttributes: {},
    }),
  ).map(({ text, href, markup }) => {
    const label = plainText(text)
    if (href && markup && (!hasBalancedFormatting(text) || !label.trim())) {
      return { html: markup, text: plainText(markup) }
    }
    return { html: text, text: label, href: href && unescape(href) }
  })
