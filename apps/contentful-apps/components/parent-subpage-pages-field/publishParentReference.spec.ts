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
    published: published
      ? ({ metadata: { tags: [] }, ...published } as EntryProps)
      : undefined,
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

  it('does nothing when the subpage no longer points to the expected parent', async () => {
    const { cma } = createCma(
      {
        sys: {
          id: 'child',
          version: 2,
          publishedVersion: 1,
        } as EntryProps['sys'],
        fields: { [REF]: link('moved-elsewhere') },
      },
      {
        sys: { id: 'child' } as EntryProps['sys'],
        fields: { [REF]: link('parent') },
      },
    )

    expect(
      await publishParentReference({
        cma: cma as Parameters<typeof publishParentReference>[0]['cma'],
        entryId: 'child',
        parentReferenceFieldId: REF,
        parentId: null,
        locale: L,
        expectedParentId: 'parent',
      }),
    ).toBe('conflict')
    expect(cma.entry.update).not.toHaveBeenCalled()
    expect(cma.entry.publish).not.toHaveBeenCalled()
  })

  it('does nothing when a standalone subpage got a parent in the meantime', async () => {
    const { cma } = createCma({
      sys: { id: 'child', version: 1 } as EntryProps['sys'],
      fields: { [REF]: link('someone-elses-parent') },
    })

    expect(
      await publishParentReference({
        cma: cma as Parameters<typeof publishParentReference>[0]['cma'],
        entryId: 'child',
        parentReferenceFieldId: REF,
        parentId: 'parent',
        locale: L,
        expectedParentId: null,
      }),
    ).toBe('conflict')
    expect(cma.entry.update).not.toHaveBeenCalled()
  })

  it('does not publish when the published tags are unknown', async () => {
    const { cma, state } = createCma(
      {
        sys: {
          id: 'child',
          version: 2,
          publishedVersion: 1,
        } as EntryProps['sys'],
        fields: { title: { [L]: 'Title' } },
      },
      {
        sys: { id: 'child' } as EntryProps['sys'],
        fields: { title: { [L]: 'Title' } },
      },
    )
    state.published = {
      ...state.published,
      metadata: undefined,
    } as unknown as EntryProps

    await expect(run(cma, 'parent')).rejects.toThrow(
      'published tags could not be read',
    )
    expect(cma.entry.update).not.toHaveBeenCalled()
    expect(cma.entry.publish).not.toHaveBeenCalled()
  })

  it('reports that the reference is live when the draft could not be put back', async () => {
    const { cma } = createCma(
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
    const update = cma.entry.update.getMockImplementation()
    // The first update (published fields + reference) works, putting the draft back fails
    cma.entry.update
      .mockImplementationOnce(
        async (params, entry) => update?.(params, entry) as Promise<EntryProps>,
      )
      .mockRejectedValue(new Error('Network error'))
    jest.spyOn(console, 'error').mockImplementation(() => undefined)

    const error = await run(cma, 'parent').catch((e) => e)
    expect(error.message).toContain(
      'The change of parent is live on the website',
    )
    expect(error.referencePublished).toBe(true)
    expect(console.error).toHaveBeenCalled()
  })

  it("refuses a move while the subpage's page change is unpublished", async () => {
    const { cma } = createCma(
      {
        sys: {
          id: 'child',
          version: 3,
          publishedVersion: 1,
        } as EntryProps['sys'],
        fields: { organizationPage: link('new-org') },
      },
      {
        sys: { id: 'child' } as EntryProps['sys'],
        fields: { organizationPage: link('old-org') },
      },
    )

    await expect(
      publishParentReference({
        cma: cma as Parameters<typeof publishParentReference>[0]['cma'],
        entryId: 'child',
        parentReferenceFieldId: REF,
        parentId: 'parent',
        locale: L,
        pageFieldId: 'organizationPage',
      }),
    ).rejects.toThrow('unpublished change to its organization or project page')
    expect(cma.entry.update).not.toHaveBeenCalled()
  })

  it('keeps an unpublished tag change as a draft', async () => {
    const fields = { title: { [L]: 'Title' } }
    const tag = (id: string) => ({ sys: { id, type: 'Link', linkType: 'Tag' } })
    const { cma, state } = createCma(
      {
        sys: {
          id: 'child',
          version: 3,
          publishedVersion: 1,
        } as EntryProps['sys'],
        fields,
        metadata: { tags: [tag('new-tag')] },
      } as Partial<EntryProps>,
      {
        sys: { id: 'child' } as EntryProps['sys'],
        fields,
        metadata: { tags: [] },
      } as Partial<EntryProps>,
    )

    expect(await run(cma, 'parent')).toBe('published-reference-only')
    expect(state.published?.metadata?.tags).toEqual([])
    expect(state.draft.metadata?.tags).toEqual([tag('new-tag')])
  })

  it('does not overwrite the subpage if someone else changed it while the draft was being put back', async () => {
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
    const publish = cma.entry.publish.getMockImplementation()
    cma.entry.publish.mockImplementationOnce(async (params, entry) => {
      const result = await publish?.(params, entry)
      // Another editor saves the subpage right after it's published
      state.draft = {
        ...state.draft,
        sys: { ...state.draft.sys, version: state.draft.sys.version + 1 },
      }
      return result as EntryProps
    })

    jest.spyOn(console, 'error').mockImplementation(() => undefined)

    await expect(run(cma, 'parent')).rejects.toThrow('changed by someone else')
    // The overwritten draft can still be recovered from the console
    expect(console.error).toHaveBeenCalledWith(
      expect.any(String),
      expect.stringContaining('Unpublished title'),
      undefined,
    )
  })
})
