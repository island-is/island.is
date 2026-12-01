import type { EntryProps, KeyValueMap } from 'contentful-management'
import type { CMAClient } from '@contentful/app-sdk'

import { DEFAULT_LOCALE } from '../constants'
import {
  getParentId,
  getSubpageIdsReferencingParent,
  PARENT_REFERENCE_FIELD_ID,
  syncPublishedParentReference,
} from './parentSubpageReference'

const PARENT_ID = 'parent'
const OTHER_PARENT_ID = 'other-parent'
const SUBPAGE_ID = 'subpage'

const parentReference = (id: string) => ({
  [PARENT_REFERENCE_FIELD_ID]: {
    [DEFAULT_LOCALE]: { sys: { id, linkType: 'Entry', type: 'Link' } },
  },
})

const fields = (parentId?: string, title = 'Þjónusta'): KeyValueMap => ({
  title: { [DEFAULT_LOCALE]: title },
  ...(parentId ? parentReference(parentId) : {}),
})

const entry = (
  entryFields: KeyValueMap,
  sys: Partial<EntryProps['sys']> = {},
): EntryProps =>
  ({
    sys: { id: SUBPAGE_ID, version: 2, publishedVersion: 1, ...sys },
    fields: entryFields,
  } as EntryProps)

const createCma = (subpage: EntryProps, publishedFields?: KeyValueMap) => {
  const cma = {
    entry: {
      get: jest.fn().mockResolvedValue(subpage),
      update: jest.fn(async (_params, updated: EntryProps) => ({
        ...updated,
        sys: { ...updated.sys, version: updated.sys.version + 1 },
      })),
      publish: jest.fn().mockResolvedValue({}),
      getMany: jest
        .fn()
        .mockResolvedValue({ items: [{ sys: { id: SUBPAGE_ID } }], total: 1 }),
    },
    snapshot: {
      getManyForEntry: jest.fn().mockResolvedValue({
        items: publishedFields
          ? [{ snapshot: { fields: publishedFields } }]
          : [],
      }),
    },
  }
  return { cma, client: cma as unknown as CMAClient }
}

describe('getParentId', () => {
  it('reads the parent reference', () => {
    expect(getParentId(fields(PARENT_ID))).toBe(PARENT_ID)
  })

  it('returns null when there is no reference', () => {
    expect(getParentId(fields())).toBeNull()
    expect(getParentId(undefined)).toBeNull()
  })
})

describe('syncPublishedParentReference', () => {
  it('sets the reference and publishes a subpage without other changes', async () => {
    const { cma, client } = createCma(entry(fields()))

    await expect(
      syncPublishedParentReference(client, SUBPAGE_ID, PARENT_ID, PARENT_ID),
    ).resolves.toEqual({ status: 'synced' })

    const updated = cma.entry.update.mock.calls[0][1]
    expect(getParentId(updated.fields)).toBe(PARENT_ID)
    expect(cma.entry.publish).toHaveBeenCalledTimes(1)
    expect(getParentId(cma.entry.publish.mock.calls[0][1].fields)).toBe(
      PARENT_ID,
    )
    // The entry had no unpublished changes, so there was no need to look up the published version
    expect(cma.snapshot.getManyForEntry).not.toHaveBeenCalled()
  })

  it('publishes a reference the app set earlier but nobody published', async () => {
    const { cma, client } = createCma(
      entry(fields(PARENT_ID), { version: 3 }),
      fields(),
    )

    await expect(
      syncPublishedParentReference(client, SUBPAGE_ID, PARENT_ID, PARENT_ID),
    ).resolves.toEqual({ status: 'synced' })

    expect(cma.entry.update).not.toHaveBeenCalled()
    expect(cma.entry.publish).toHaveBeenCalledTimes(1)
  })

  it('removes the reference and publishes when the subpage was removed from the parent', async () => {
    const { cma, client } = createCma(
      entry(fields(), { version: 3 }),
      fields(PARENT_ID),
    )

    await expect(
      syncPublishedParentReference(client, SUBPAGE_ID, PARENT_ID, null),
    ).resolves.toEqual({ status: 'synced' })

    expect(cma.entry.update).not.toHaveBeenCalled()
    expect(cma.entry.publish).toHaveBeenCalledTimes(1)
    expect(getParentId(cma.entry.publish.mock.calls[0][1].fields)).toBeNull()
  })

  it('does nothing when the published reference is already right', async () => {
    const { cma, client } = createCma(entry(fields(PARENT_ID)))

    await expect(
      syncPublishedParentReference(client, SUBPAGE_ID, PARENT_ID, PARENT_ID),
    ).resolves.toEqual({ status: 'synced' })

    expect(cma.entry.update).not.toHaveBeenCalled()
    expect(cma.entry.publish).not.toHaveBeenCalled()
  })

  it('does not publish other unpublished changes and returns the title', async () => {
    const { cma, client } = createCma(
      entry(fields(undefined, 'Nýr titill'), { version: 3 }),
      fields(undefined, 'Þjónusta'),
    )

    await expect(
      syncPublishedParentReference(client, SUBPAGE_ID, PARENT_ID, PARENT_ID),
    ).resolves.toEqual({ status: 'notLive', title: 'Nýr titill' })

    // The draft still gets the reference so it goes live with the next publish
    expect(getParentId(cma.entry.update.mock.calls[0][1].fields)).toBe(
      PARENT_ID,
    )
    expect(cma.entry.publish).not.toHaveBeenCalled()
  })

  it('does not publish when the published version is unknown', async () => {
    const { cma, client } = createCma(entry(fields(PARENT_ID), { version: 3 }))

    await expect(
      syncPublishedParentReference(client, SUBPAGE_ID, PARENT_ID, PARENT_ID),
    ).resolves.toEqual({ status: 'notLive', title: 'Þjónusta' })

    expect(cma.entry.publish).not.toHaveBeenCalled()
  })

  it('only updates the draft of a subpage that has never been published', async () => {
    const { cma, client } = createCma(
      entry(fields(), { publishedVersion: undefined }),
    )

    await expect(
      syncPublishedParentReference(client, SUBPAGE_ID, PARENT_ID, PARENT_ID),
    ).resolves.toEqual({ status: 'synced' })

    expect(cma.entry.update).toHaveBeenCalledTimes(1)
    expect(cma.entry.publish).not.toHaveBeenCalled()
  })

  it('leaves subpages that belong to another parent alone', async () => {
    const { cma, client } = createCma(entry(fields(OTHER_PARENT_ID)))

    await expect(
      syncPublishedParentReference(client, SUBPAGE_ID, PARENT_ID, null),
    ).resolves.toEqual({ status: 'synced' })

    expect(cma.entry.update).not.toHaveBeenCalled()
    expect(cma.entry.publish).not.toHaveBeenCalled()
  })

  it('leaves archived subpages alone', async () => {
    const { cma, client } = createCma(entry(fields(), { archivedVersion: 3 }))

    await expect(
      syncPublishedParentReference(client, SUBPAGE_ID, PARENT_ID, PARENT_ID),
    ).resolves.toEqual({ status: 'synced' })

    expect(cma.entry.update).not.toHaveBeenCalled()
    expect(cma.entry.publish).not.toHaveBeenCalled()
  })

  it('reports a removal when the published version is unknown', async () => {
    const { cma, client } = createCma(entry(fields(), { version: 3 }))

    await expect(
      syncPublishedParentReference(client, SUBPAGE_ID, PARENT_ID, null),
    ).resolves.toEqual({ status: 'notLive', title: 'Þjónusta' })

    expect(cma.entry.publish).not.toHaveBeenCalled()
  })

  it('reports subpages that could not be published', async () => {
    const { cma, client } = createCma(entry(fields()))
    cma.entry.publish.mockRejectedValueOnce(new Error('Forbidden'))

    await expect(
      syncPublishedParentReference(client, SUBPAGE_ID, PARENT_ID, PARENT_ID),
    ).resolves.toEqual({ status: 'publishFailed', title: 'Þjónusta' })
  })
  it('does not publish when the unpublished update may be a tag change', async () => {
    // The fields match the published version, so the unpublished update wasn't the reference
    const { cma, client } = createCma(entry(fields(), { version: 3 }), fields())

    await expect(
      syncPublishedParentReference(client, SUBPAGE_ID, PARENT_ID, PARENT_ID),
    ).resolves.toEqual({ status: 'notLive', title: 'Þjónusta' })

    expect(cma.entry.publish).not.toHaveBeenCalled()
  })

  it('does not publish when there is more than one unpublished update', async () => {
    const { cma, client } = createCma(
      entry(fields(PARENT_ID), { version: 4 }),
      fields(),
    )

    await expect(
      syncPublishedParentReference(client, SUBPAGE_ID, PARENT_ID, PARENT_ID),
    ).resolves.toEqual({ status: 'notLive', title: 'Þjónusta' })

    expect(cma.entry.publish).not.toHaveBeenCalled()
  })
})

describe('getSubpageIdsReferencingParent', () => {
  it('looks up subpages whose draft points to the parent', async () => {
    const { cma, client } = createCma(entry(fields()))

    await expect(
      getSubpageIdsReferencingParent(client, PARENT_ID),
    ).resolves.toEqual([SUBPAGE_ID])

    expect(cma.entry.getMany.mock.calls[0][0].query).toMatchObject({
      content_type: 'organizationSubpage',
      [`fields.${PARENT_REFERENCE_FIELD_ID}.sys.id`]: PARENT_ID,
      'sys.archivedVersion[exists]': false,
    })
  })

  it('collects every page of results', async () => {
    const { cma, client } = createCma(entry(fields()))
    cma.entry.getMany
      .mockResolvedValueOnce({ items: [{ sys: { id: 'a' } }], total: 2 })
      .mockResolvedValueOnce({ items: [{ sys: { id: 'b' } }], total: 2 })

    await expect(
      getSubpageIdsReferencingParent(client, PARENT_ID),
    ).resolves.toEqual(['a', 'b'])

    expect(cma.entry.getMany.mock.calls[1][0].query.skip).toBe(1)
  })
})
