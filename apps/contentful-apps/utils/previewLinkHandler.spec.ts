import type { EntryProps, KeyValueMap } from 'contentful-management'
import type { CMAClient } from '@contentful/app-sdk'

import { DEV_WEB_BASE_URL } from '../constants'
import { previewLinkHandler } from './index'

const L = 'is-IS'
const link = (id: string) => ({ [L]: { sys: { id } } })

const createCma = (entries: Record<string, Partial<EntryProps>>) =>
  ({
    entry: {
      get: jest.fn(async ({ entryId }: { entryId: string }) => {
        if (!entries[entryId]) throw new Error('not found')
        return entries[entryId]
      }),
    },
  } as unknown as CMAClient)

const subpage = (
  pageField: string,
  pageId: string,
  parent?: [string, string],
) =>
  ({
    sys: { id: 'subpage' },
    fields: {
      slug: { [L]: 'sida' },
      [pageField]: link(pageId),
      ...(parent ? { [parent[0]]: link(parent[1]) } : {}),
    },
  } as unknown as EntryProps<KeyValueMap>)

describe('previewLinkHandler', () => {
  const entries = {
    org: { sys: {}, fields: { slug: { [L]: 'stofnun' } } },
    project: { sys: {}, fields: { slug: { [L]: 'verkefni' } } },
    parent: { sys: {}, fields: { slug: { [L]: 'yfirsida' } } },
    archivedParent: {
      sys: { archivedVersion: 2 },
      fields: { slug: { [L]: 'gamalt' } },
    },
  } as unknown as Record<string, Partial<EntryProps>>

  it('links to an organization subpage under the parent its reference points to', async () => {
    const url = await previewLinkHandler.organizationSubpage(
      subpage('organizationPage', 'org', [
        'organizationParentSubpage',
        'parent',
      ]),
      createCma(entries),
    )
    expect(url).toBe(`${DEV_WEB_BASE_URL}/s/stofnun/yfirsida/sida`)
  })

  it('links to an organization subpage directly if its parent was deleted or archived', async () => {
    for (const parentId of ['deletedParent', 'archivedParent']) {
      const url = await previewLinkHandler.organizationSubpage(
        subpage('organizationPage', 'org', [
          'organizationParentSubpage',
          parentId,
        ]),
        createCma(entries),
      )
      expect(url).toBe(`${DEV_WEB_BASE_URL}/s/stofnun/sida`)
    }
  })

  it('links to a project chapter under its parent and a standalone subpage directly', async () => {
    expect(
      await previewLinkHandler.projectSubpage(
        subpage('projectPage', 'project', ['projectParentSubpage', 'parent']),
        createCma(entries),
      ),
    ).toBe(`${DEV_WEB_BASE_URL}/v/verkefni/yfirsida/sida`)
    expect(
      await previewLinkHandler.projectSubpage(
        subpage('projectPage', 'project'),
        createCma(entries),
      ),
    ).toBe(`${DEV_WEB_BASE_URL}/v/verkefni/sida`)
  })
})
