import type { ManagementClientService } from '../../cms/managementClient/managementClient.service'
import { OrganizationParentSubpageRepository } from './organization-parent-subpage.repository'

const link = (id: string) => ({ 'is-IS': { sys: { id } } })
const text = (is: string, en = '') => ({ 'is-IS': is, en })

const entries: Record<
  string,
  { sys: Record<string, unknown>; fields: Record<string, unknown> }[]
> = {
  organizationParentSubpage: [
    {
      sys: { id: 'parent' },
      fields: {
        slug: text('yfirsida'),
        organizationPage: link('org'),
        // Listed in pages but points elsewhere, and a child that isn't listed
        pages: { 'is-IS': [{ sys: { id: 'elsewhere' } }] },
      },
    },
  ],
  organizationPage: [{ sys: { id: 'org' }, fields: { slug: text('stofnun') } }],
  organizationSubpage: [
    {
      sys: { id: 'child', publishedAt: '2026-12-01T00:00:00Z' },
      fields: {
        slug: text('undirsida'),
        organizationPage: link('org'),
        organizationParentSubpage: link('parent'),
      },
    },
    {
      sys: { id: 'other-org-child', publishedAt: '2026-12-01T00:00:00Z' },
      fields: {
        slug: text('annad'),
        organizationPage: link('other-org'),
        organizationParentSubpage: link('parent'),
      },
    },
  ],
}

describe('OrganizationParentSubpageRepository', () => {
  it('lists the subpages that point to a parent subpage', async () => {
    const getEntries = jest.fn(async (query: Record<string, string>) => {
      const items = entries[query.content_type] ?? []
      return {
        ok: true as const,
        data: {
          items: query.skip ? [] : items,
          total: items.length,
        },
      }
    })
    const repository = new OrganizationParentSubpageRepository({
      getEntries,
    } as unknown as ManagementClientService)

    const { urls } = await repository.getSitemapUrls(100, 0)

    expect(urls.map((url) => url.loc['is-IS'])).toEqual([
      'https://island.is/s/stofnun/yfirsida/undirsida',
    ])
    expect(getEntries).toHaveBeenCalledWith(
      expect.objectContaining({
        content_type: 'organizationSubpage',
        'fields.organizationParentSubpage.sys.id[in]': 'parent',
      }),
    )
  })
})
