/**
 * @jest-environment node
 */
import type {
  IOrganizationSubpage,
  IProjectPage,
  IProjectSubpage,
} from '../generated/contentfulTypes'
import {
  generateOrganizationSubpageLink,
  generateProjectSubpageLink,
} from './linkGroup.model'

const sys = (contentTypeId: string) => ({
  id: 'id',
  locale: 'is-IS',
  contentType: { sys: { id: contentTypeId } },
})

describe('generateOrganizationSubpageLink', () => {
  const subpage = (parentSlug?: string) =>
    ({
      sys: sys('organizationSubpage'),
      fields: {
        title: 'Síða',
        slug: 'sida',
        organizationPage: { fields: { slug: 'stofnun' } },
        // Links to unpublished parents are removed by the client, so no parent means standalone
        ...(parentSlug
          ? { organizationParentSubpage: { fields: { slug: parentSlug } } }
          : {}),
      },
    } as unknown as IOrganizationSubpage)

  it('links to a subpage of a published parent subpage under the parent', () => {
    expect(generateOrganizationSubpageLink(subpage('yfirsida'))?.url).toBe(
      '/s/stofnun/yfirsida/sida',
    )
  })

  it('links to a standalone subpage directly', () => {
    expect(generateOrganizationSubpageLink(subpage())?.url).toBe(
      '/s/stofnun/sida',
    )
  })
})

describe('generateProjectSubpageLink', () => {
  const projectPage = { fields: { slug: 'verkefni' } } as IProjectPage
  const subpage = (parentSlug?: string) =>
    ({
      sys: sys('projectSubpage'),
      fields: {
        title: 'Kafli',
        slug: 'kafli',
        ...(parentSlug
          ? { projectParentSubpage: { fields: { slug: parentSlug } } }
          : {}),
      },
    } as unknown as IProjectSubpage)

  it('links to a chapter of a published parent subpage under the parent', () => {
    expect(
      generateProjectSubpageLink(subpage('yfirsida'), projectPage)?.url,
    ).toBe('/v/verkefni/yfirsida/kafli')
  })

  it('links to a standalone subpage directly', () => {
    expect(generateProjectSubpageLink(subpage(), projectPage)?.url).toBe(
      '/v/verkefni/kafli',
    )
  })
})
