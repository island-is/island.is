/**
 * @jest-environment node
 */
import { ProjectSubpageSyncService } from './projectSubpage.service'
import { ProjectPageSyncService } from './projectPage.service'

const document = (text: string) => ({
  nodeType: 'document',
  data: {},
  content: [
    {
      nodeType: 'paragraph',
      data: {},
      content: [{ nodeType: 'text', value: text, marks: [], data: {} }],
    },
  ],
})

const sys = (id: string, contentType: string) => ({
  id,
  type: 'Entry',
  locale: 'is-IS',
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
  contentType: {
    sys: { id: contentType, type: 'Link', linkType: 'ContentType' },
  },
})

const projectPage = (slug: string, fields: Record<string, unknown> = {}) => ({
  sys: sys(`${slug}-id`, 'projectPage'),
  fields: {
    title: `Project ${slug}`,
    slug,
    intro: `Intro of project ${slug}`,
    content: document(`Content of project ${slug}`),
    sidebarLinks: [{ sys: sys(`${slug}-link-group`, 'linkGroup'), fields: {} }],
    ...fields,
  },
})

const subpage = (
  id: string,
  project: ReturnType<typeof projectPage> | undefined,
  fields: Record<string, unknown> = {},
) => ({
  sys: sys(id, 'projectSubpage'),
  fields: {
    title: `Subpage ${id}`,
    slug: id,
    content: document(`Content of subpage ${id}`),
    projectPage: project,
    ...fields,
  },
})

describe('ProjectSubpageSyncService', () => {
  const service = new ProjectSubpageSyncService()
  const project = projectPage('project')

  it('only indexes subpages with a title, a slug and a project page', () => {
    const { entriesToUpdate, entriesToDelete } = service.processSyncData([
      subpage('valid', project),
      subpage('no-project', undefined),
      subpage('unpublished-project', { sys: project.sys } as never),
      subpage('no-slug', project, { slug: '  ' }),
      subpage('no-title', project, { title: '' }),
      projectPage('other-type'),
    ] as never)

    expect(entriesToUpdate.map((entry) => entry.sys.id)).toEqual(['valid'])
    expect(entriesToDelete).toEqual([
      'no-project',
      'unpublished-project',
      'no-slug',
      'no-title',
    ])
  })

  it('maps a subpage to a document tagged with its project', () => {
    const [document] = service.doMapping([subpage('valid', project)] as never)

    expect(document.type).toBe('webProjectSubpage')
    expect(document.content).toBe('Content of subpage valid')
    expect(JSON.parse(document.response ?? '')).toMatchObject({
      typename: 'ProjectSubpage',
      id: 'valid',
      title: 'Subpage valid',
      slug: 'valid',
      projectSlug: 'project',
      renderSlicesAsTabs: false,
      showTableOfContents: false,
    })
    expect(document.tags).toContainEqual({ key: 'project', type: 'project' })
    // Only the project page itself is a dependency, so a new project slug
    // updates the subpage, but the entries the project page links to are not
    expect(
      document.tags?.filter((tag) => tag.type === 'hasChildEntryWithId'),
    ).toEqual([{ key: 'project-id', type: 'hasChildEntryWithId' }])
  })
})

describe('ProjectPageSyncService', () => {
  const service = new ProjectPageSyncService()

  it('indexes the content of a project page and tags it with its project', () => {
    const [document] = service.doMapping([
      projectPage('project', { slug: ' project ' }),
    ] as never)

    expect(document.content).toBe(
      'Intro of project project Content of project project',
    )
    expect(document.tags).toContainEqual({ key: 'project', type: 'slug' })
    expect(document.tags).toContainEqual({ key: 'project', type: 'project' })
  })
})
