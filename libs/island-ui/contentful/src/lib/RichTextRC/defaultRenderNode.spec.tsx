import type { ReactElement } from 'react'
import { INLINES } from '@contentful/rich-text-types'

import { defaultRenderNodeObject } from './defaultRenderNode'

// Only the returned element's props are checked, so the styled UI components
// (which need the vanilla-extract build) are replaced with plain names
jest.mock('@island.is/island-ui/core', () => ({
  getTextStyles: () => '',
  Blockquote: 'Blockquote',
  Box: 'Box',
  Table: {},
  Text: 'Text',
}))
jest.mock('../Hyperlink/Hyperlink', () => 'Hyperlink')
jest.mock('../AssetLink/AssetLink', () => 'AssetLink')
jest.mock('./RichText.css', () => ({}))

const renderEntryHyperlink = (target: unknown) =>
  defaultRenderNodeObject[INLINES.ENTRY_HYPERLINK](
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    { data: { target } } as any,
    'Link',
  ) as ReactElement<{ href?: string }>

const projectSubpage = (parentSlug?: string) => ({
  sys: { locale: 'is-IS', contentType: { sys: { id: 'projectSubpage' } } },
  fields: {
    slug: 'kafli',
    projectPage: { fields: { slug: 'verkefni' } },
    ...(parentSlug
      ? { projectParentSubpage: { fields: { slug: parentSlug } } }
      : {}),
  },
})

describe('entry hyperlinks to project subpages', () => {
  it('link to a chapter of a published parent subpage under the parent', () => {
    expect(renderEntryHyperlink(projectSubpage('yfirsida')).props.href).toBe(
      '/v/verkefni/yfirsida/kafli',
    )
  })

  it('link to a standalone project subpage directly', () => {
    expect(renderEntryHyperlink(projectSubpage()).props.href).toBe(
      '/v/verkefni/kafli',
    )
  })
})
