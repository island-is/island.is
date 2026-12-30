import { formatMessageLinkUrl } from './formatMessageLinkUrl'

export const parseInformationLinks = (text: string) => {
  const links = /\[([^[\]\r\n]+)\]\((https?:\/\/[^\s()<>]+)\)/gi
  const parts: { text: string; href?: string; markup?: string }[] = []
  let start = 0
  for (const match of text.matchAll(links)) {
    const [markup, label, href] = match
    const offset = match.index
    if (text[offset - 1] === '!' || !label.trim()) continue
    if (offset > start) parts.push({ text: text.slice(start, offset) })
    parts.push({ text: label, href: formatMessageLinkUrl(href), markup })
    start = offset + markup.length
  }
  if (start < text.length) parts.push({ text: text.slice(start) })
  return parts
}
