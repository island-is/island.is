import { toNavigationJson } from './navigationJson'

describe('toNavigationJson', () => {
  it('keeps a string name as a string', () => {
    const item = { name: 'Overview', path: '/' }

    expect(toNavigationJson(item)).toStrictEqual({
      name: 'Overview',
      path: '/',
    })
  })

  it('reduces a message descriptor to id and defaultMessage', () => {
    const item = {
      name: {
        id: 'sp.assets:title',
        defaultMessage: 'Eignir',
        description: 'Translator note',
      },
      path: '/eignir',
    }

    expect(toNavigationJson(item)).toStrictEqual({
      name: { id: 'sp.assets:title', defaultMessage: 'Eignir' },
      path: '/eignir',
    })
  })

  it('drops icon, enabled, searchTags and customShortcut', () => {
    expect(
      toNavigationJson({
        name: 'Documents',
        path: '/skjol',
        icon: { icon: 'dots' },
        enabled: true,
        searchTags: [{ id: 'sp.search.tags:x', defaultMessage: 'x' }],
        customShortcut: {
          name: { id: 'sp.a:name', defaultMessage: 'A' },
          description: { id: 'sp.a:description', defaultMessage: 'B' },
        },
      }),
    ).toStrictEqual({
      name: 'Documents',
      path: '/skjol',
    })
  })

  it('keeps navHide and external when they are set, including false', () => {
    const item = {
      name: 'Hidden',
      path: '/falid',
      navHide: false,
      external: true,
    }

    expect(toNavigationJson(item)).toStrictEqual({
      name: 'Hidden',
      path: '/falid',
      navHide: false,
      external: true,
    })
  })

  it('reduces the description message and omits undefined fields', () => {
    const item = {
      name: { id: 'sp.health:title', defaultMessage: 'Heilsa' },
      description: { id: 'sp.health:desc', defaultMessage: 'Lýsing' },
    }

    const result = toNavigationJson(item)

    expect(result).toStrictEqual({
      name: { id: 'sp.health:title', defaultMessage: 'Heilsa' },
      description: { id: 'sp.health:desc', defaultMessage: 'Lýsing' },
    })
    expect(Object.keys(result)).not.toContain('path')
    expect(Object.keys(result)).not.toContain('navHide')
    expect(Object.keys(result)).not.toContain('external')
    expect(Object.keys(result)).not.toContain('children')
  })

  it('recurses into children', () => {
    expect(
      toNavigationJson({
        name: 'Parent',
        path: '/parent',
        children: [
          {
            name: { id: 'sp.parent:child', defaultMessage: 'Barn' },
            path: '/parent/barn',
            icon: { icon: 'dots' },
            children: [{ name: 'Grandchild', path: '/parent/barn/x' }],
          },
        ],
      }),
    ).toStrictEqual({
      name: 'Parent',
      path: '/parent',
      children: [
        {
          name: { id: 'sp.parent:child', defaultMessage: 'Barn' },
          path: '/parent/barn',
          children: [{ name: 'Grandchild', path: '/parent/barn/x' }],
        },
      ],
    })
  })

  it('throws with the item path when a message has no defaultMessage', () => {
    const item = {
      name: { id: 'sp.broken:title' },
      path: '/broken',
    }

    expect(() => toNavigationJson(item)).toThrow('/broken')
  })
})
