import type {
  PortalModule,
  PortalNavigationItem,
  PortalRoute,
} from '@island.is/portals/core'
import { Features } from '@island.is/react/feature-flags'

import { buildNavigationJson } from './navigationJson'

const page = (
  path: string,
  extra: Omit<PortalRoute, 'name' | 'path' | 'element'> = {},
): PortalRoute => ({ name: path, path, element: null, ...extra })

const mod = (
  routes: PortalRoute[],
  extra: Omit<PortalModule, 'routes' | 'name'> = {},
): PortalModule => ({ name: 'module', routes: () => routes, ...extra })

const build = (modules: PortalModule[], children: PortalNavigationItem[]) =>
  buildNavigationJson({
    modules,
    navigation: { name: 'Root', path: '/', children },
  })

const everyone = ['person', 'company']

describe('buildNavigationJson', () => {
  it('keeps a string name and reduces message fields, dropping the rest', async () => {
    const result = await build(
      [mod([page('/a')])],
      [
        {
          name: 'A',
          path: '/a',
          description: { id: 'sp.a:desc', defaultMessage: 'Desc' },
          navHide: false,
          external: false,
          icon: { icon: 'receipt', type: 'outline' },
          enabled: true,
          searchTags: [{ id: 'sp.a:tag', defaultMessage: 'Tag' }],
        },
      ],
    )
    expect(result.children).toEqual([
      {
        name: 'A',
        path: '/a',
        description: { id: 'sp.a:desc', defaultMessage: 'Desc' },
        navHide: false,
        external: false,
        audience: everyone,
      },
    ])
  })

  it('throws when a message has no string defaultMessage', async () => {
    await expect(
      build(
        [mod([page('/a')])],
        [{ name: 'A', path: '/a', description: { id: 'sp.a:desc' } }],
      ),
    ).rejects.toThrow(
      'Navigation item /a has a message without id or string defaultMessage',
    )
  })

  it('drops unrouted items and keeps system routes, routed parents and empty children', async () => {
    const result = await build(
      [mod([page('/a'), page('/parent/child')])],
      [
        { name: 'Gone', path: '/gone' },
        { name: 'Ext', path: '/ext', external: true },
        { name: 'Sys', path: '/sys', systemRoute: true },
        {
          name: 'Parent',
          path: '/parent',
          children: [{ name: 'Child', path: '/parent/child' }],
        },
        { name: 'A', path: '/a', children: [] },
      ],
    )
    expect(result.children).toEqual([
      { name: 'Sys', path: '/sys' },
      {
        name: 'Parent',
        children: [
          {
            name: 'Child',
            path: '/parent/child',
            audience: everyone,
          },
        ],
      },
      { name: 'A', path: '/a', audience: everyone, children: [] },
    ])
  })

  it('lands a module featureFlag on every route path of that module', async () => {
    const result = await build(
      [
        mod([page('/x'), page('/x/y')], {
          featureFlag: Features.useNewDelegationSystem,
        }),
      ],
      [
        { name: 'X', path: '/x' },
        { name: 'Xy', path: '/x/y' },
      ],
    )
    expect(result.children).toEqual([
      {
        name: 'X',
        path: '/x',
        featureFlags: ['useNewDelegationSystem'],
        audience: everyone,
      },
      {
        name: 'Xy',
        path: '/x/y',
        featureFlags: ['useNewDelegationSystem'],
        audience: everyone,
      },
    ])
  })

  it('maps a Features route key to that flag and a string key to isServicePortal<key>PageEnabled', async () => {
    const result = await build(
      [
        mod([
          page('/k1', { key: Features.isDelegationRequestsEnabled }),
          page('/foo', { key: 'Foo' }),
        ]),
      ],
      [
        { name: 'K1', path: '/k1' },
        { name: 'Foo', path: '/foo' },
      ],
    )
    expect(result.children).toEqual([
      {
        name: 'K1',
        path: '/k1',
        featureFlags: ['isDelegationRequestsEnabled'],
        audience: everyone,
      },
      {
        name: 'Foo',
        path: '/foo',
        featureFlags: ['isServicePortalFooPageEnabled'],
        audience: everyone,
      },
    ])
  })

  it('keeps both paths of a route that a flag switches, each gated by that flag', async () => {
    const result = await build(
      [
        {
          name: 'module',
          routes: async ({ featureFlagClient }) => {
            const on = await featureFlagClient.getValue(
              Features.useNewDelegationSystem,
              false,
            )
            return [page(on ? '/new' : '/old')]
          },
        },
      ],
      [
        { name: 'New', path: '/new' },
        { name: 'Old', path: '/old' },
      ],
    )
    expect(result.children).toEqual([
      {
        name: 'New',
        path: '/new',
        featureFlags: ['useNewDelegationSystem'],
        audience: everyone,
      },
      {
        name: 'Old',
        path: '/old',
        featureFlags: ['useNewDelegationSystem'],
        audience: everyone,
      },
    ])
  })

  it('sets audience from enabled, companyRoutes and shared paths', async () => {
    const result = await build(
      [
        mod([page('/p')], { enabled: ({ isCompany }) => !isCompany }),
        mod([page('/person-only')], {
          companyRoutes: () => [page('/company-only')],
        }),
        mod([page('/both')], { companyRoutes: () => [page('/both')] }),
      ],
      [
        { name: 'P', path: '/p' },
        { name: 'PersonOnly', path: '/person-only' },
        { name: 'CompanyOnly', path: '/company-only' },
        { name: 'Both', path: '/both' },
      ],
    )
    expect(result.children).toEqual([
      { name: 'P', path: '/p', audience: ['person'] },
      { name: 'PersonOnly', path: '/person-only', audience: ['person'] },
      { name: 'CompanyOnly', path: '/company-only', audience: ['company'] },
      { name: 'Both', path: '/both', audience: everyone },
    ])
  })

  it('gates a shared path when a flag removes it only from companyRoutes', async () => {
    const result = await build(
      [
        mod([page('/x')], {
          companyRoutes: async ({ featureFlagClient }) =>
            (await featureFlagClient.getValue(
              Features.useNewDelegationSystem,
              false,
            ))
              ? [page('/x')]
              : [],
        }),
      ],
      [{ name: 'X', path: '/x' }],
    )
    expect(result.children).toEqual([
      {
        name: 'X',
        path: '/x',
        featureFlags: ['useNewDelegationSystem'],
        audience: everyone,
      },
    ])
  })

  it('sets navHide only when every audience that routes the path hides it, and leaves hiding audiences out of audience', async () => {
    const result = await build(
      [
        mod([page('/hidden', { navHide: true })], {
          enabled: ({ isCompany }) => !isCompany,
        }),
        mod([page('/split', { navHide: true })], {
          companyRoutes: () => [page('/split')],
        }),
      ],
      [
        { name: 'Hidden', path: '/hidden' },
        { name: 'Split', path: '/split' },
      ],
    )
    expect(result.children).toEqual([
      { name: 'Hidden', path: '/hidden', navHide: true },
      { name: 'Split', path: '/split', audience: ['company'] },
    ])
  })

  it('does not set navHide when a route hides itself only while a flag is on', async () => {
    const result = await build(
      [
        {
          name: 'module',
          routes: async ({ featureFlagClient }) => [
            page('/flagged', {
              navHide: await featureFlagClient.getValue(
                Features.useNewDelegationSystem,
                false,
              ),
            }),
          ],
        },
      ],
      [{ name: 'Flagged', path: '/flagged' }],
    )
    expect(result.children).toEqual([
      {
        name: 'Flagged',
        path: '/flagged',
        audience: everyone,
      },
    ])
  })

  it("hides a nested route by its top-level route's navHide, not its own", async () => {
    const result = await build(
      [
        mod([
          page('/hidden', { navHide: true, children: [page('/hidden/child')] }),
          page('/shown', {
            children: [page('/shown/child', { navHide: true })],
          }),
        ]),
      ],
      [
        { name: 'HiddenChild', path: '/hidden/child' },
        { name: 'ShownChild', path: '/shown/child' },
      ],
    )
    expect(result.children).toEqual([
      { name: 'HiddenChild', path: '/hidden/child', navHide: true },
      { name: 'ShownChild', path: '/shown/child', audience: everyone },
    ])
  })
})
