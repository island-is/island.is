/**
 * @jest-environment node
 */
import { CmsContentfulService } from './cms.contentful.service'
import { ContentfulRepository } from './contentful.repository'
import { mapProjectPage } from './models/projectPage.model'

jest.mock('./models/projectPage.model', () => ({
  ...jest.requireActual('./models/projectPage.model'),
  mapProjectPage: jest.fn(),
}))

const projectPage = { sys: { id: 'project-page-id' }, fields: {} }
const subpage = { sys: { id: 'subpage-id' }, fields: { title: 'Subpage' } }

describe('CmsContentfulService.getProjectPage', () => {
  const getLocalizedEntries = jest.fn()
  const service = new CmsContentfulService({
    getLocalizedEntries,
  } as unknown as ContentfulRepository)

  beforeEach(() => {
    jest.clearAllMocks()
    getLocalizedEntries.mockResolvedValueOnce({ items: [projectPage] })
  })

  it('does not fetch any subpage if no subpage slug is provided', async () => {
    await service.getProjectPage('project', 'is')

    expect(getLocalizedEntries).toHaveBeenCalledTimes(1)
    expect(mapProjectPage).toHaveBeenCalledWith(projectPage)
  })

  it('only fetches the requested standalone subpage of the project page', async () => {
    getLocalizedEntries.mockResolvedValueOnce({ items: [subpage] })

    await service.getProjectPage('project', 'is', 'subpage')

    expect(getLocalizedEntries).toHaveBeenLastCalledWith(
      'is',
      {
        content_type: 'projectSubpage',
        'fields.projectPage.sys.id': 'project-page-id',
        'fields.slug': 'subpage',
        'fields.projectParentSubpage[exists]': false,
        limit: 1,
      },
      6,
    )
    expect(mapProjectPage).toHaveBeenCalledWith(projectPage, [subpage])
  })

  it('serves a subpage whose parent subpage is not published at the direct url', async () => {
    const chapterOfUnpublishedParent = { sys: { id: 'chapter-id' }, fields: {} }
    const chapterOfPublishedParent = {
      sys: { id: 'other-chapter-id' },
      fields: { projectParentSubpage: { sys: { id: 'p' } } },
    }
    getLocalizedEntries
      // No subpage without a parent reference
      .mockResolvedValueOnce({ items: [] })
      // The link to the unpublished parent was removed from the response
      .mockResolvedValueOnce({
        items: [chapterOfPublishedParent, chapterOfUnpublishedParent],
        total: 2,
      })
      .mockResolvedValueOnce({ items: [subpage] })

    await service.getProjectPage('project', 'is', 'subpage')

    expect(getLocalizedEntries).toHaveBeenLastCalledWith(
      'is',
      {
        content_type: 'projectSubpage',
        'fields.projectPage.sys.id': 'project-page-id',
        'fields.slug': 'subpage',
        'sys.id': 'chapter-id',
        limit: 1,
      },
      6,
    )
    expect(mapProjectPage).toHaveBeenCalledWith(projectPage, [subpage])
  })

  it('leaves out a subpage of a published parent subpage at the direct url', async () => {
    const chapter = {
      sys: { id: 'chapter-id' },
      fields: { title: 'Chapter', projectParentSubpage: { sys: { id: 'p' } } },
    }
    getLocalizedEntries
      .mockResolvedValueOnce({ items: [] })
      .mockResolvedValueOnce({ items: [chapter], total: 1 })

    await service.getProjectPage('project', 'is', 'chapter')

    expect(mapProjectPage).toHaveBeenCalledWith(projectPage, [])
  })

  it('only returns a subpage of the given parent subpage', async () => {
    const chapter = {
      sys: { id: 'chapter-id' },
      fields: { title: 'Chapter', projectParentSubpage: { sys: { id: 'p' } } },
    }
    getLocalizedEntries.mockResolvedValueOnce({ items: [chapter] })

    await service.getProjectPage('project', 'is', 'chapter', 'p')

    expect(getLocalizedEntries).toHaveBeenLastCalledWith(
      'is',
      expect.objectContaining({
        'fields.slug': 'chapter',
        'fields.projectParentSubpage.sys.id': 'p',
      }),
      6,
    )
    expect(mapProjectPage).toHaveBeenCalledWith(projectPage, [chapter])
  })

  it('returns no subpages if the subpage is not found', async () => {
    getLocalizedEntries
      .mockResolvedValueOnce({ items: [] })
      .mockResolvedValueOnce({ items: [], total: 0 })

    await service.getProjectPage('project', 'is', 'unknown')

    expect(mapProjectPage).toHaveBeenCalledWith(projectPage, [])
  })

  it('returns null without fetching subpages if the project page is not found', async () => {
    getLocalizedEntries.mockReset()
    getLocalizedEntries.mockResolvedValueOnce({ items: [] })

    await expect(
      service.getProjectPage('unknown', 'is', 'subpage'),
    ).resolves.toBeNull()
    expect(getLocalizedEntries).toHaveBeenCalledTimes(1)
  })
})
