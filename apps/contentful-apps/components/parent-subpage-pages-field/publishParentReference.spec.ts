import type { EntryProps } from 'contentful-management'

import {
  getOtherChangedFields,
  publishParentReference,
} from './publishParentReference'

const REF = 'organizationParentSubpage'
const L = 'is-IS'
const link = (id: string) => ({
  [L]: { sys: { type: 'Link', linkType: 'Entry', id } },
})

/** A fake CMA client that keeps one entry's draft and published version */
const createCma = (
  draft: Partial<EntryProps>,
  published?: Partial<EntryProps>,
) => {
  const state = {
    draft: { metadata: { tags: [] }, ...draft } as EntryProps,
    published: published as EntryProps | undefined,
    publishedFieldsHistory: [] as EntryProps['fields'][],
  }
  const cma = {
    entry: {
      get: jest.fn(async () => state.draft),
      getPublished: jest.fn(async () => ({
        items: state.published ? [state.published] : [],
      })),
      update: jest.fn(async (_params, entry: EntryProps) => {
        state.draft = {
          ...entry,
          sys: { ...entry.sys, version: entry.sys.version + 1 },
        }
        return state.draft
      }),
      publish: jest.fn(async (_params, entry: EntryProps) => {
        state.published = { ...entry }
        state.publishedFieldsHistory.push(entry.fields)
        state.draft = {
          ...entry,
          sys: {
            ...entry.sys,
            version: entry.sys.version + 1,
            publishedVersion: entry.sys.version,
          },
        }
        return state.draft
      }),
    },
  }
  return { cma, state }
}

const run = (cma: unknown, parentId: string | null) =>
  publishParentReference({
    cma: cma as Parameters<typeof publishParentReference>[0]['cma'],
    entryId: 'child',
    parentReferenceFieldId: REF,
    parentId,
    locale: L,
  })

describe('getOtherChangedFields', () => {
  it('ignores the given field and key order', () => {
    expect(
      getOtherChangedFields(
        { a: { [L]: { x: 1, y: 2 } }, [REF]: link('p') },
        { a: { [L]: { y: 2, x: 1 } } },
        REF,
      ),
    ).toEqual([])
    expect(
      getOtherChangedFields({ a: { [L]: 'new' } }, { a: { [L]: 'old' } }, REF),
    ).toEqual(['a'])
  })
})

describe('publishParentReference', () => {
  it('only updates the draft of a subpage that has never been published', async () => {
    const { cma, state } = createCma({
      sys: { id: 'child', version: 1 } as EntryProps['sys'],
      fields: { title: { [L]: 'Draft' } },
    })

    expect(await run(cma, 'parent')).toBe('not-published')
    expect(cma.entry.publish).not.toHaveBeenCalled()
    expect(state.draft.fields[REF]).toEqual(link('parent'))
  })

  it('publishes the subpage when the reference is its only change', async () => {
    const fields = { title: { [L]: 'Title' } }
    const { cma, state } = createCma(
      {
        sys: {
          id: 'child',
          version: 2,
          publishedVersion: 1,
        } as EntryProps['sys'],
        fields,
      },
      { sys: { id: 'child' } as EntryProps['sys'], fields },
    )

    expect(await run(cma, 'parent')).toBe('published')
    expect(state.published?.fields).toEqual({
      ...fields,
      [REF]: link('parent'),
    })
  })

  it('publishes only the reference and keeps other unpublished changes as a draft', async () => {
    const { cma, state } = createCma(
      {
        sys: {
          id: 'child',
          version: 3,
          publishedVersion: 1,
        } as EntryProps['sys'],
        fields: { title: { [L]: 'Unpublished title' }, [REF]: link('old') },
      },
      {
        sys: { id: 'child' } as EntryProps['sys'],
        fields: { title: { [L]: 'Published title' }, [REF]: link('old') },
      },
    )

    expect(await run(cma, null)).toBe('published-reference-only')
    expect(state.published?.fields).toEqual({
      title: { [L]: 'Published title' },
    })
    expect(state.draft.fields).toEqual({ title: { [L]: 'Unpublished title' } })
  })

  it('puts the draft back if publishing fails', async () => {
    const { cma, state } = createCma(
      {
        sys: {
          id: 'child',
          version: 3,
          publishedVersion: 1,
        } as EntryProps['sys'],
        fields: { title: { [L]: 'Unpublished title' } },
      },
      {
        sys: { id: 'child' } as EntryProps['sys'],
        fields: { title: { [L]: 'Published title' } },
      },
    )
    cma.entry.publish.mockRejectedValueOnce(new Error('No permission'))

    await expect(run(cma, 'parent')).rejects.toThrow('No permission')
    expect(state.draft.fields).toEqual({
      title: { [L]: 'Unpublished title' },
      [REF]: link('parent'),
    })
  })

  it('does nothing when both versions already have the reference', async () => {
    const fields = { [REF]: link('parent') }
    const { cma } = createCma(
      {
        sys: {
          id: 'child',
          version: 2,
          publishedVersion: 1,
        } as EntryProps['sys'],
        fields,
      },
      { sys: { id: 'child' } as EntryProps['sys'], fields },
    )

    expect(await run(cma, 'parent')).toBe('unchanged')
    expect(cma.entry.update).not.toHaveBeenCalled()
    expect(cma.entry.publish).not.toHaveBeenCalled()
  })
})
