/**
 * @jest-environment node
 */
import { CmsContentfulService } from './cms.contentful.service'
import { ContentfulRepository } from './contentful.repository'

const link = (id: string) => ({ sys: { type: 'Link', linkType: 'Entry', id } })

describe('CmsContentfulService parent subpages', () => {
  const getLocalizedEntries = jest.fn()
  const service = new CmsContentfulService({
    getLocalizedEntries,
  } as unknown as ContentfulRepository)

  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('gets the children of an organization parent subpage by their parent reference, ordered by pages', async () => {
    getLocalizedEntries
      .mockResolvedValueOnce({
        items: [
          {
            sys: { id: 'parent', locale: 'is-IS' },
            fields: {
              title: 'Parent',
              slug: 'yfirsida',
              organizationPage: link('org'),
              // 'gone' points elsewhere, 'new' isn't listed yet
              pages: [link('b'), link('gone'), link('a')],
            },
          },
        ],
      })
      .mockResolvedValueOnce({
        items: ['a', 'new', 'b'].map((id) => ({
          sys: { id, createdAt: `2026-01-0${id.length}T00:00:00Z` },
          fields: { title: id, slug: id, organizationPage: link('org') },
        })),
      })

    const result = await service.getOrganizationParentSubpage({
      slug: 'yfirsida',
      organizationPageSlug: 'stofnun',
      lang: 'is',
    })

    expect(getLocalizedEntries).toHaveBeenNthCalledWith(
      1,
      'is',
      expect.objectContaining({
        content_type: 'organizationParentSubpage',
        'fields.slug': 'yfirsida',
        resolveLinks: false,
      }),
      0,
    )
    expect(getLocalizedEntries).toHaveBeenNthCalledWith(
      2,
      'is',
      expect.objectContaining({
        content_type: 'organizationSubpage',
        'fields.organizationParentSubpage.sys.id': 'parent',
        resolveLinks: false,
      }),
      0,
    )
    expect(result?.childLinks.map((childLink) => childLink.href)).toEqual([
      '/s/stofnun/yfirsida/b',
      '/s/stofnun/yfirsida/a',
      '/s/stofnun/yfirsida/new',
    ])
  })

  it('returns null without fetching children if the parent subpage is not found', async () => {
    getLocalizedEntries.mockResolvedValueOnce({ items: [] })

    expect(
      await service.getOrganizationParentSubpage({
        slug: 'unknown',
        organizationPageSlug: 'stofnun',
        lang: 'is',
      }),
    ).toBeNull()
    expect(getLocalizedEntries).toHaveBeenCalledTimes(1)
  })

  it('serves a standalone subpage at the short url', async () => {
    getLocalizedEntries.mockResolvedValueOnce({
      items: [
        {
          sys: { id: 'standalone', locale: 'is-IS' },
          fields: { title: 'Standalone', slug: 'sida' },
        },
      ],
    })

    const result = await service.getOrganizationSubpage('stofnun', 'sida', 'is')

    expect(result?.id).toBe('standalone')
    expect(getLocalizedEntries).toHaveBeenCalledTimes(1)
    expect(getLocalizedEntries.mock.calls[0][1]).toMatchObject({
      'fields.organizationParentSubpage[exists]': false,
    })
  })

  it('serves a subpage at the short url if its parent subpage is not published', async () => {
    getLocalizedEntries
      .mockResolvedValueOnce({ items: [] })
      // Links to unpublished parents are removed from the response by the client
      .mockResolvedValueOnce({
        items: [
          {
            sys: { id: 'child-of-published-parent' },
            fields: { organizationParentSubpage: { sys: { id: 'parent' } } },
          },
          { sys: { id: 'child-of-unpublished-parent' }, fields: {} },
        ],
        total: 2,
      })
      .mockResolvedValueOnce({
        items: [
          {
            sys: { id: 'child-of-unpublished-parent', locale: 'is-IS' },
            fields: { title: 'Child', slug: 'sida' },
          },
        ],
      })

    const result = await service.getOrganizationSubpage('stofnun', 'sida', 'is')

    expect(result?.id).toBe('child-of-unpublished-parent')
  })

  it('skips a candidate whose parent subpage was published in the meantime', async () => {
    getLocalizedEntries
      .mockResolvedValueOnce({ items: [] })
      .mockResolvedValueOnce({
        items: [
          { sys: { id: 'first' }, fields: {} },
          { sys: { id: 'second' }, fields: {} },
        ],
        total: 2,
      })
      // The first candidate's parent got published before it was fetched in full
      .mockResolvedValueOnce({
        items: [
          {
            sys: { id: 'first', locale: 'is-IS' },
            fields: {
              slug: 'sida',
              organizationParentSubpage: { sys: { id: 'parent' }, fields: {} },
            },
          },
        ],
      })
      .mockResolvedValueOnce({
        items: [
          {
            sys: { id: 'second', locale: 'is-IS' },
            fields: { title: 'Second', slug: 'sida' },
          },
        ],
      })

    const result = await service.getOrganizationSubpage('stofnun', 'sida', 'is')

    expect(result?.id).toBe('second')
  })

  it('does not serve a subpage of a published parent subpage at the short url', async () => {
    getLocalizedEntries
      .mockResolvedValueOnce({ items: [] })
      .mockResolvedValueOnce({
        items: [
          {
            sys: { id: 'child' },
            fields: { organizationParentSubpage: { sys: { id: 'parent' } } },
          },
        ],
        total: 1,
      })

    expect(
      await service.getOrganizationSubpage('stofnun', 'sida', 'is'),
    ).toBeNull()
  })

  it('selects the parent reference of subpages in the organization navigation', async () => {
    getLocalizedEntries.mockResolvedValue({ items: [] })

    await service.getOrganizationNavigationPages(
      {
        parentSubpageEntryIds: [],
        organizationSubpageEntryIds: ['subpage'],
        entryIds: [],
      },
      'is',
    )

    const subpageQuery = getLocalizedEntries.mock.calls.find(
      ([, query]) => query.content_type === 'organizationSubpage',
    )?.[1]
    expect(subpageQuery.select).toContain('fields.organizationParentSubpage')
  })
})
