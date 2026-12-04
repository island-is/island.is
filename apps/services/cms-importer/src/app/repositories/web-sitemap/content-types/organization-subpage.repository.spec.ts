import type { ManagementClientService } from '../../cms/managementClient/managementClient.service'
import { OrganizationSubpageRepository } from './organization-subpage.repository'

const link = (id: string) => ({ 'is-IS': { sys: { id } } })
const text = (is: string) => ({ 'is-IS': is, en: '' })

const subpage = (slug: string, parentId?: string) => ({
  sys: { id: slug, publishedAt: '2026-12-01T00:00:00Z' },
  fields: {
    slug: text(slug),
    title: text(slug),
    organizationPage: link('org'),
    ...(parentId ? { organizationParentSubpage: link(parentId) } : {}),
  },
})

describe('OrganizationSubpageRepository', () => {
  it('lists standalone subpages and subpages whose parent is not published', async () => {
    const entries: Record<string, unknown[]> = {
      organizationSubpage: [
        subpage('standalone'),
        subpage('child-of-published-parent', 'published-parent'),
        subpage('child-of-unpublished-parent', 'unpublished-parent'),
      ],
      // The query filters on published parents, so only the published one is returned
      organizationParentSubpage: [{ sys: { id: 'published-parent' } }],
      organizationPage: [
        { sys: { id: 'org' }, fields: { slug: text('stofnun') } },
      ],
    }
    const getEntries = jest.fn(async (query: Record<string, string>) => {
      const items = entries[query.content_type] ?? []
      return { ok: true as const, data: { items, total: items.length } }
    })
    const repository = new OrganizationSubpageRepository({
      getEntries,
    } as unknown as ManagementClientService)

    const { urls } = await repository.getSitemapUrls(100, 0)

    expect(urls.map((url) => url.loc['is-IS'])).toEqual([
      'https://island.is/s/stofnun/standalone',
      'https://island.is/s/stofnun/child-of-unpublished-parent',
    ])
  })
})
