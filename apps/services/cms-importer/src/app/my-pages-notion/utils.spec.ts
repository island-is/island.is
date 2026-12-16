import { NotionPage } from '../repositories/notion/notion.types'
import { DesiredPage, PageListRow } from './my-pages-notion.types'
import {
  diffPages,
  eventId,
  exceedsRemovalLimit,
  flattenNavigation,
  resolveText,
  toAudienceLabels,
  toPageListRow,
} from './utils'

const RUN_DATE = '2026-12-02'

describe('flattenNavigation', () => {
  it("carries an item's featureFlags, or [] when absent", () => {
    const root = {
      name: 'root',
      children: [
        { name: 'Gated', path: '/gated', featureFlags: ['flagA', 'flagB'] },
        { name: 'Open', path: '/open' },
      ],
    }

    expect(flattenNavigation(root).map((item) => item.featureFlags)).toEqual([
      ['flagA', 'flagB'],
      [],
    ])
  })

  it("carries an item's audience, or [] when absent", () => {
    expect(
      flattenNavigation({
        name: 'root',
        children: [
          { name: 'Both', path: '/both', audience: ['person', 'company'] },
          { name: 'None', path: '/none' },
        ],
      }).map((item) => item.audience),
    ).toEqual([['person', 'company'], []])
  })

  it('drops hidden, parametrised, external and path-less items but keeps their visible children', () => {
    const root = {
      name: 'root',
      children: [
        {
          name: 'Cat',
          children: [
            {
              name: 'Hidden',
              path: '/hidden',
              navHide: true,
              children: [{ name: 'Under hidden', path: '/under-hidden' }],
            },
            { name: 'Param', path: '/param/:id' },
            { name: 'External', path: '/external', external: true },
            { name: 'No path', children: [{ name: 'Kid', path: '/kid' }] },
          ],
        },
      ],
    }

    expect(flattenNavigation(root).map((item) => item.path)).toEqual([
      '/under-hidden',
      '/kid',
    ])
  })

  it('keeps the parent over a same-path first child', () => {
    const root = {
      name: 'root',
      children: [
        {
          name: 'Parent',
          path: '/same',
          children: [{ name: 'Child', path: '/same' }],
        },
      ],
    }

    const items = flattenNavigation(root)
    expect(items).toHaveLength(1)
    expect(items[0].name).toBe('Parent')
    expect(items[0].depth).toBe(0)
  })

  it('keeps the first of equal-depth duplicates', () => {
    const root = {
      name: 'root',
      children: [
        { name: 'First', path: '/dup' },
        { name: 'Second', path: '/dup' },
      ],
    }

    const items = flattenNavigation(root)
    expect(items).toHaveLength(1)
    expect(items[0].name).toBe('First')
  })

  it('keeps the shallower item over a deeper same-path item that comes earlier in tree order', () => {
    const root = {
      name: 'root',
      children: [
        {
          name: 'Deep category',
          children: [{ name: 'Deep', path: '/shared' }],
        },
        { name: 'Shallow', path: '/shared' },
      ],
    }

    const items = flattenNavigation(root)
    expect(items).toEqual([
      expect.objectContaining({
        name: 'Shallow',
        path: '/shared',
        depth: 0,
      }),
    ])
  })

  it('sets categoryName to the depth-0 ancestor, or the item itself at depth 0', () => {
    const root = {
      name: 'root',
      children: [
        {
          name: 'Category',
          children: [{ name: 'Leaf', path: '/leaf' }],
        },
        { name: 'Top', path: '/top' },
      ],
    }

    const items = flattenNavigation(root)
    expect(items).toEqual([
      expect.objectContaining({
        path: '/leaf',
        depth: 1,
        categoryName: 'Category',
      }),
      expect.objectContaining({
        path: '/top',
        depth: 0,
        categoryName: 'Top',
      }),
    ])
  })
})

describe('resolveText', () => {
  const translations = { 'sp:label': 'Heiti' }

  it('returns a string as is', () => {
    expect(resolveText('Plain', translations)).toBe('Plain')
  })

  it('returns the translation for a descriptor', () => {
    expect(
      resolveText({ id: 'sp:label', defaultMessage: 'Label' }, translations),
    ).toBe('Heiti')
  })

  it('falls back to defaultMessage when the translation is empty or missing', () => {
    expect(
      resolveText({ id: 'sp:other', defaultMessage: 'Default' }, translations),
    ).toBe('Default')
    expect(
      resolveText(
        { id: 'sp:label', defaultMessage: 'Default' },
        {
          'sp:label': '',
        },
      ),
    ).toBe('Default')
  })

  it('returns an empty string for undefined', () => {
    expect(resolveText(undefined, translations)).toBe('')
  })
})

describe('toPageListRow', () => {
  it('reads Feature flags sorted, and [] when the property is missing', () => {
    const page: NotionPage = {
      id: 'p1',
      properties: {
        Slóð: { type: 'rich_text', rich_text: [{ plain_text: '/a' }] },
        'Feature flags': {
          type: 'multi_select',
          multi_select: [{ name: 'flagB' }, { name: 'flagA' }],
        },
      },
    }
    const pageWithoutFlags: NotionPage = {
      id: 'p1',
      properties: {
        Slóð: { type: 'rich_text', rich_text: [{ plain_text: '/a' }] },
      },
    }

    expect(toPageListRow(page).featureFlags).toEqual(['flagA', 'flagB'])
    expect(toPageListRow(pageWithoutFlags).featureFlags).toEqual([])
  })

  it('reads Aðgengi sorted, and [] when the property is missing', () => {
    const page: NotionPage = {
      id: 'p1',
      properties: {
        Slóð: { type: 'rich_text', rich_text: [{ plain_text: '/a' }] },
        Aðgengi: {
          type: 'multi_select',
          multi_select: [{ name: 'Fyrirtæki' }, { name: 'Einstaklingur' }],
        },
      },
    }
    const pageWithoutAudience: NotionPage = {
      id: 'p1',
      properties: {
        Slóð: { type: 'rich_text', rich_text: [{ plain_text: '/a' }] },
      },
    }

    expect(toPageListRow(page).audience).toEqual(['Einstaklingur', 'Fyrirtæki'])
    expect(toPageListRow(pageWithoutAudience).audience).toEqual([])
  })
})

describe('toAudienceLabels', () => {
  it('maps to Notion tags, sorted', () => {
    expect(toAudienceLabels(['company', 'person'])).toEqual([
      'Einstaklingur',
      'Fyrirtæki',
    ])
    expect(toAudienceLabels([])).toEqual([])
  })
})

describe('diffPages', () => {
  const page: DesiredPage = {
    path: '/a',
    label: 'A',
    category: 'Cat',
    translationKey: null,
    featureFlags: [],
    audience: [],
  }

  const row: PageListRow = {
    pageId: 'row-a',
    path: '/a',
    label: 'A',
    category: 'Cat',
    status: 'Virk',
    translationKey: null,
    featureFlags: [],
    audience: [],
  }

  it('updates an audience change with a Breytt event', () => {
    const rows: PageListRow[] = [{ ...row, audience: ['Einstaklingur'] }]
    const updated = { ...page, audience: ['Einstaklingur', 'Fyrirtæki'] }
    const plan = diffPages([updated], rows, RUN_DATE)
    expect(plan.writes).toEqual([
      {
        events: [
          {
            id: eventId(
              RUN_DATE,
              'Breytt',
              '/a',
              'Einstaklingur',
              'Einstaklingur, Fyrirtæki',
              'audience',
            ),
            type: 'Breytt',
            path: '/a',
            summary: 'Aðgengi breytt: A',
            oldValue: 'Einstaklingur',
            newValue: 'Einstaklingur, Fyrirtæki',
          },
        ],
        row: { kind: 'update', pageId: 'row-a', page: updated, status: 'Virk' },
      },
    ])
  })

  it("writes a Fært and an audience event when a moved page's audience changes", () => {
    const rows: PageListRow[] = [
      { ...row, path: '/old', pageId: 'row-old', translationKey: 'sp:key' },
    ]
    const movedPage = {
      ...page,
      path: '/new',
      translationKey: 'sp:key',
      audience: ['Fyrirtæki'],
    }
    const plan = diffPages([movedPage], rows, RUN_DATE)
    expect(plan.writes).toEqual([
      {
        events: [
          {
            id: eventId(RUN_DATE, 'Fært', '/new', '/old', '/new'),
            type: 'Fært',
            path: '/new',
            summary: 'Fært: A',
            oldValue: '/old',
            newValue: '/new',
          },
          {
            id: eventId(
              RUN_DATE,
              'Breytt',
              '/new',
              '',
              'Fyrirtæki',
              'audience',
            ),
            type: 'Breytt',
            path: '/new',
            summary: 'Aðgengi breytt: A',
            oldValue: '',
            newValue: 'Fyrirtæki',
          },
        ],
        row: {
          kind: 'update',
          pageId: 'row-old',
          page: movedPage,
          status: 'Virk',
        },
      },
    ])
  })

  it('writes nothing when a non-empty audience is unchanged', () => {
    const rows: PageListRow[] = [
      { ...row, audience: ['Einstaklingur', 'Fyrirtæki'] },
    ]
    const plan = diffPages(
      [{ ...page, audience: ['Einstaklingur', 'Fyrirtæki'] }],
      rows,
      RUN_DATE,
    )
    expect(plan.writes).toEqual([])
  })

  it('writes both a label and an audience event when their old and new values are the same text', () => {
    const rows: PageListRow[] = [{ ...row, label: '', audience: [] }]
    const updated = { ...page, label: 'Fyrirtæki', audience: ['Fyrirtæki'] }
    const plan = diffPages([updated], rows, RUN_DATE)
    expect(plan.writes).toEqual([
      {
        events: [
          {
            id: eventId(RUN_DATE, 'Breytt', '/a', '', 'Fyrirtæki', 'label'),
            type: 'Breytt',
            path: '/a',
            summary: 'Heiti breytt: Fyrirtæki',
            oldValue: '',
            newValue: 'Fyrirtæki',
          },
          {
            id: eventId(RUN_DATE, 'Breytt', '/a', '', 'Fyrirtæki', 'audience'),
            type: 'Breytt',
            path: '/a',
            summary: 'Aðgengi breytt: Fyrirtæki',
            oldValue: '',
            newValue: 'Fyrirtæki',
          },
        ],
        row: { kind: 'update', pageId: 'row-a', page: updated, status: 'Virk' },
      },
    ])
    expect(plan.writes[0].events[0].id).not.toEqual(plan.writes[0].events[1].id)
  })

  it('updates a feature-flag change with a Breytt event', () => {
    const rows: PageListRow[] = [{ ...row, featureFlags: ['flagA'] }]
    const updated = { ...page, featureFlags: ['flagA', 'flagB'] }
    const plan = diffPages([updated], rows, RUN_DATE)
    expect(plan.writes).toEqual([
      {
        events: [
          {
            id: eventId(
              RUN_DATE,
              'Breytt',
              '/a',
              'flagA',
              'flagA, flagB',
              'featureFlags',
            ),
            type: 'Breytt',
            path: '/a',
            summary: 'Feature flags breytt: A',
            oldValue: 'flagA',
            newValue: 'flagA, flagB',
          },
        ],
        row: { kind: 'update', pageId: 'row-a', page: updated, status: 'Virk' },
      },
    ])
  })

  it('writes a flag event from an empty list', () => {
    const updated = { ...page, featureFlags: ['flagA'] }
    const plan = diffPages([updated], [row], RUN_DATE)
    expect(plan.writes).toEqual([
      {
        events: [
          {
            id: eventId(RUN_DATE, 'Breytt', '/a', '', 'flagA', 'featureFlags'),
            type: 'Breytt',
            path: '/a',
            summary: 'Feature flags breytt: A',
            oldValue: '',
            newValue: 'flagA',
          },
        ],
        row: { kind: 'update', pageId: 'row-a', page: updated, status: 'Virk' },
      },
    ])
  })

  it("writes a Fært and a flag event when a moved page's flags change", () => {
    const rows: PageListRow[] = [
      { ...row, path: '/old', pageId: 'row-old', translationKey: 'sp:key' },
    ]
    const movedPage = {
      ...page,
      path: '/new',
      translationKey: 'sp:key',
      featureFlags: ['flagA'],
    }
    const plan = diffPages([movedPage], rows, RUN_DATE)
    expect(plan.writes).toEqual([
      {
        events: [
          {
            id: eventId(RUN_DATE, 'Fært', '/new', '/old', '/new'),
            type: 'Fært',
            path: '/new',
            summary: 'Fært: A',
            oldValue: '/old',
            newValue: '/new',
          },
          {
            id: eventId(
              RUN_DATE,
              'Breytt',
              '/new',
              '',
              'flagA',
              'featureFlags',
            ),
            type: 'Breytt',
            path: '/new',
            summary: 'Feature flags breytt: A',
            oldValue: '',
            newValue: 'flagA',
          },
        ],
        row: {
          kind: 'update',
          pageId: 'row-old',
          page: movedPage,
          status: 'Virk',
        },
      },
    ])
  })

  it('writes nothing when unchanged', () => {
    const rows: PageListRow[] = [row]
    const plan = diffPages([page], rows, RUN_DATE)
    expect(plan.writes).toEqual([])
    expect(plan.activeCount).toBe(1)
    expect(plan.removedCount).toBe(0)
  })

  it('writes nothing when non-empty flags are unchanged', () => {
    const rows: PageListRow[] = [{ ...row, featureFlags: ['flagA', 'flagB'] }]
    const plan = diffPages(
      [{ ...page, featureFlags: ['flagA', 'flagB'] }],
      rows,
      RUN_DATE,
    )
    expect(plan.writes).toEqual([])
  })

  it('creates a new path with a Bætt við event', () => {
    const plan = diffPages([page], [], RUN_DATE)
    expect(plan.writes).toEqual([
      {
        events: [
          {
            id: eventId(RUN_DATE, 'Bætt við', '/a', '', '/a'),
            type: 'Bætt við',
            path: '/a',
            summary: 'Bætt við: A',
            oldValue: '',
            newValue: '/a',
          },
        ],
        row: { kind: 'create', page },
      },
    ])
  })

  it('updates a label change with a Breytt event', () => {
    const rows: PageListRow[] = [{ ...row, label: 'Old' }]
    const plan = diffPages([page], rows, RUN_DATE)
    expect(plan.writes).toEqual([
      {
        events: [
          {
            id: eventId(RUN_DATE, 'Breytt', '/a', 'Old', 'A', 'label'),
            type: 'Breytt',
            path: '/a',
            summary: 'Heiti breytt: A',
            oldValue: 'Old',
            newValue: 'A',
          },
        ],
        row: { kind: 'update', pageId: 'row-a', page, status: 'Virk' },
      },
    ])
  })

  it('updates a category-only change without an event', () => {
    const rows: PageListRow[] = [{ ...row, category: 'Old' }]
    const plan = diffPages([page], rows, RUN_DATE)
    expect(plan.writes).toEqual([
      {
        events: [],
        row: { kind: 'update', pageId: 'row-a', page, status: 'Virk' },
      },
    ])
  })

  it('removes a vanished active row with a Fjarlægt event', () => {
    const rows: PageListRow[] = [
      { ...row, path: '/gone', pageId: 'row-gone', label: 'Gone' },
    ]
    const plan = diffPages([], rows, RUN_DATE)
    expect(plan.writes).toEqual([
      {
        events: [
          {
            id: eventId(RUN_DATE, 'Fjarlægt', '/gone', '/gone', ''),
            type: 'Fjarlægt',
            path: '/gone',
            summary: 'Fjarlægt: Gone',
            oldValue: '/gone',
            newValue: '',
          },
        ],
        row: { kind: 'remove', pageId: 'row-gone' },
      },
    ])
    expect(plan.removedCount).toBe(1)
    expect(plan.activeCount).toBe(1)
  })

  it('writes nothing for an already removed row that is still absent', () => {
    const rows: PageListRow[] = [{ ...row, path: '/gone', status: 'Fjarlægt' }]
    const plan = diffPages([], rows, RUN_DATE)
    expect(plan.writes).toEqual([])
    expect(plan.activeCount).toBe(0)
  })

  it('restores a removed row that is desired again with an Endurvakið event', () => {
    const rows: PageListRow[] = [{ ...row, status: 'Fjarlægt' }]
    const plan = diffPages([page], rows, RUN_DATE)
    expect(plan.writes).toEqual([
      {
        events: [
          {
            id: eventId(RUN_DATE, 'Endurvakið', '/a', 'Fjarlægt', 'Virk'),
            type: 'Endurvakið',
            path: '/a',
            summary: 'Endurvakið: A',
            oldValue: 'Fjarlægt',
            newValue: 'Virk',
          },
        ],
        row: { kind: 'update', pageId: 'row-a', page, status: 'Virk' },
      },
    ])
  })

  it('moves a row with a unique translation key with one Fært event', () => {
    const rows: PageListRow[] = [
      { ...row, path: '/old', pageId: 'row-old', translationKey: 'sp:key' },
    ]
    const movedPage = { ...page, path: '/new', translationKey: 'sp:key' }
    const plan = diffPages([movedPage], rows, RUN_DATE)
    expect(plan.writes).toEqual([
      {
        events: [
          {
            id: eventId(RUN_DATE, 'Fært', '/new', '/old', '/new'),
            type: 'Fært',
            path: '/new',
            summary: 'Fært: A',
            oldValue: '/old',
            newValue: '/new',
          },
        ],
        row: {
          kind: 'update',
          pageId: 'row-old',
          page: movedPage,
          status: 'Virk',
        },
      },
    ])
    expect(plan.removedCount).toBe(0)
  })

  it('does not move when a translation key matches two vanished rows and two new paths', () => {
    const rows: PageListRow[] = [
      { ...row, path: '/old-1', pageId: 'row-1', translationKey: 'sp:key' },
      { ...row, path: '/old-2', pageId: 'row-2', translationKey: 'sp:key' },
    ]
    const desired: DesiredPage[] = [
      { ...page, path: '/new-1', translationKey: 'sp:key' },
      { ...page, path: '/new-2', translationKey: 'sp:key' },
    ]
    const plan = diffPages(desired, rows, RUN_DATE)
    expect(plan.writes.map((write) => write.row.kind)).toEqual([
      'create',
      'create',
      'remove',
      'remove',
    ])
    expect(
      plan.writes.flatMap((write) => write.events.map((event) => event.type)),
    ).not.toContain('Fært')
    expect(plan.removedCount).toBe(2)
  })

  it('ignores rows with an empty path', () => {
    const rows: PageListRow[] = [{ ...row, path: '' }]
    const plan = diffPages([], rows, RUN_DATE)
    expect(plan.writes).toEqual([])
    expect(plan.activeCount).toBe(0)
  })

  it('uses the first of duplicate-path rows', () => {
    const rows: PageListRow[] = [
      { ...row, pageId: 'first', label: 'A' },
      { ...row, pageId: 'second', label: 'Other' },
    ]
    const plan = diffPages([page], rows, RUN_DATE)
    expect(plan.writes).toEqual([])
    expect(plan.activeCount).toBe(2)
  })

  it('removes every active duplicate-path row when the path vanishes', () => {
    const rows: PageListRow[] = [
      { ...row, pageId: 'first', status: 'Fjarlægt' },
      { ...row, pageId: 'second' },
      { ...row, pageId: 'third' },
    ]
    const plan = diffPages([], rows, RUN_DATE)
    expect(plan.writes.map((write) => write.row)).toEqual([
      { kind: 'remove', pageId: 'second' },
      { kind: 'remove', pageId: 'third' },
    ])
    expect(plan.removedCount).toBe(2)
    expect(plan.activeCount).toBe(2)
  })
})

describe('eventId', () => {
  it('is stable for the same inputs', () => {
    expect(eventId(RUN_DATE, 'Breytt', '/a', 'x', 'y')).toBe(
      eventId(RUN_DATE, 'Breytt', '/a', 'x', 'y'),
    )
  })

  it('differs when the run date differs', () => {
    expect(eventId(RUN_DATE, 'Breytt', '/a', 'x', 'y')).not.toBe(
      eventId('2026-12-03', 'Breytt', '/a', 'x', 'y'),
    )
  })

  it('differs when a value contains the field separator', () => {
    expect(eventId(RUN_DATE, 'Breytt', '/a', 'A|B', 'C')).not.toBe(
      eventId(RUN_DATE, 'Breytt', '/a', 'A', 'B|C'),
    )
  })
})

describe('exceedsRemovalLimit', () => {
  it('is false at 1 of 4 removed', () => {
    expect(
      exceedsRemovalLimit({ writes: [], removedCount: 1, activeCount: 4 }),
    ).toBe(false)
  })

  it('is true at 2 of 4 removed', () => {
    expect(
      exceedsRemovalLimit({ writes: [], removedCount: 2, activeCount: 4 }),
    ).toBe(true)
  })

  it('is false with no active rows', () => {
    expect(
      exceedsRemovalLimit({ writes: [], removedCount: 0, activeCount: 0 }),
    ).toBe(false)
  })
})
