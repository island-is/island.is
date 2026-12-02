/**
 * @jest-environment node
 */
import type {
  IOrganizationParentSubpage,
  IOrganizationSubpage,
  IProjectParentSubpage,
  IProjectSubpage,
} from '../generated/contentfulTypes'
import { mapOrganizationParentSubpage } from './organizationParentSubpage.model'
import { mapProjectParentSubpage } from './projectParentSubpage.model'

const link = (id: string) => ({ sys: { id } })

const organizationSubpage = (
  id: string,
  {
    parentId,
    organizationPageId = 'org',
    updatedAt = '2026-01-01T00:00:00Z',
  }: { parentId?: string; organizationPageId?: string; updatedAt?: string },
) =>
  ({
    sys: { id, updatedAt },
    fields: {
      title: `Title ${id}`,
      slug: `slug-${id}`,
      organizationPage: link(organizationPageId),
      ...(parentId ? { organizationParentSubpage: link(parentId) } : {}),
    },
  } as unknown as IOrganizationSubpage)

const organizationParentSubpage = (pages: IOrganizationSubpage[]) =>
  ({
    sys: { id: 'parent', locale: 'is-IS' },
    fields: {
      title: 'Parent',
      slug: 'parent',
      organizationPage: { sys: { id: 'org' }, fields: { slug: 'stofnun' } },
      pages,
    },
  } as unknown as IOrganizationParentSubpage)

const childLinkIds = (result: { childLinks: { id?: string | null }[] }) =>
  result.childLinks.map((childLink) => childLink.id)

describe('mapOrganizationParentSubpage', () => {
  const a = organizationSubpage('a', { parentId: 'parent' })
  const b = organizationSubpage('b', { parentId: 'parent' })
  const listedWithoutBackReference = organizationSubpage('x', {})
  const listedButBelongsElsewhere = organizationSubpage('y', {
    parentId: 'other',
  })

  it('uses the given children, ordered by pages', () => {
    const notListed = organizationSubpage('c', { parentId: 'parent' })
    const result = mapOrganizationParentSubpage(
      organizationParentSubpage([b, listedWithoutBackReference, a]),
      [a, notListed, b],
    )
    expect(childLinkIds(result)).toEqual(['b', 'a', 'c'])
    expect(result.childLinks[0].href).toBe('/s/stofnun/parent/slug-b')
  })

  it('leaves out children of another organization page', () => {
    const otherOrganization = organizationSubpage('d', {
      parentId: 'parent',
      organizationPageId: 'other-org',
    })
    expect(
      childLinkIds(
        mapOrganizationParentSubpage(organizationParentSubpage([a]), [
          a,
          otherOrganization,
        ]),
      ),
    ).toEqual(['a'])
  })

  it('keeps every page when the pages themselves are passed as children (search indexer)', () => {
    expect(
      childLinkIds(
        mapOrganizationParentSubpage(
          organizationParentSubpage([listedWithoutBackReference, b]),
          [listedWithoutBackReference, b],
        ),
      ),
    ).toEqual(['x', 'b'])
  })
})

describe('mapProjectParentSubpage', () => {
  const projectSubpage = (id: string, parentId?: string) =>
    ({
      sys: { id, updatedAt: '2026-01-01T00:00:00Z' },
      fields: {
        title: `Title ${id}`,
        slug: ` slug-${id} `,
        projectPage: link('project'),
        ...(parentId ? { projectParentSubpage: link(parentId) } : {}),
      },
    } as unknown as IProjectSubpage)

  const parent = (pages: IProjectSubpage[]) =>
    ({
      sys: { id: 'parent', locale: 'is-IS' },
      fields: {
        title: 'Parent',
        slug: 'kafli',
        projectPage: { sys: { id: 'project' }, fields: { slug: 'verkefni' } },
        pages,
      },
    } as unknown as IProjectParentSubpage)

  it('uses the given children, ordered by pages', () => {
    const a = projectSubpage('a', 'parent')
    const b = projectSubpage('b', 'parent')
    const result = mapProjectParentSubpage(parent([b, projectSubpage('x')]), [
      a,
      b,
    ])
    expect(childLinkIds(result)).toEqual(['b', 'a'])
    expect(result.childLinks[0].href).toBe('/v/verkefni/kafli/slug-b')
  })
})
