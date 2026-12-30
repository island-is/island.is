import escape from 'escape-html'
import type { NextApiRequest, NextApiResponse } from 'next'

import initApollo from '@island.is/web/graphql/client'
import {
  GetSupremeCourtDeterminationsQuery,
  GetSupremeCourtDeterminationsQueryVariables,
} from '@island.is/web/graphql/schema'
import { GET_SUPREME_COURT_DETERMINATIONS_QUERY } from '@island.is/web/screens/queries/SupremeCourtDeterminations'

interface Item {
  date: string
  fullUrl: string
  title: string
  description: string
  keywords: string[]
  id: string
}

const generateItemString = (item: Item) => {
  return `<item>
  <title>${escape(item.title)}</title>
  <link>${escape(item.fullUrl)}</link>
  ${
    item.description
      ? `<description>${escape(item.description)}</description>`
      : ''
  }
  ${item.keywords
    .map((keyword) => `<category>${escape(keyword)}</category>`)
    .join('')}
  <guid isPermaLink="false">${escape(item.id)}</guid>
  ${item.date ? `<pubDate>${escape(item.date)}</pubDate>` : ''}
  </item>`
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  const apolloClient = initApollo({}, 'is')

  const host = req.headers?.host
  const protocol = `http${host?.startsWith('localhost') ? '' : 's'}://`
  const baseUrl = `${protocol}${host}/s/haestirettur/akvardanir`

  const determinations = await apolloClient.query<
    GetSupremeCourtDeterminationsQuery,
    GetSupremeCourtDeterminationsQueryVariables
  >({
    query: GET_SUPREME_COURT_DETERMINATIONS_QUERY,
    variables: {
      input: {
        page: 1,
      },
    },
  })

  const itemString = (
    determinations?.data?.webSupremeCourtDeterminations?.items ?? []
  )
    .map((item) => {
      const keywords = (item.keywords ?? []).filter(Boolean)
      return generateItemString({
        date: item.date ? new Date(item.date).toUTCString() : '',
        description: [
          item.title,
          keywords.length > 0 ? `Lykilorð: ${keywords.join(', ')}` : '',
        ]
          .filter(Boolean)
          .join('\n\n'),
        fullUrl: `${baseUrl}/${item.id}`,
        title: item.caseNumber,
        keywords,
        id: item.id,
      })
    })
    .join('')

  const feed = `<?xml version="1.0" encoding="UTF-8" ?>
  <rss version="2.0">
  <channel>
  <title>Ákvarðanir Hæstaréttar á Ísland.is</title>
  <link>${escape(baseUrl)}</link>
  <description>Nýjustu ákvarðanir Hæstaréttar um áfrýjunar- og kæruleyfi</description>
  ${itemString}
  </channel>
  </rss>`

  res.setHeader('Content-Type', 'text/xml;charset=UTF-8')
  return res.status(200).send(feed)
}
