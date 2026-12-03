import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import * as ts from 'typescript'

import { type NavigationJsonItem, readNavigationJson } from './navigationJson'

const CASE_FLAG = 'isServicePortalCasePageEnabled'
const navFor = (paths: string[]) =>
  `export const MAIN_NAVIGATION = { name: 'Root', path: '/', children: [${paths
    .map((path) => `{ name: '${path}', path: '${path}' }`)
    .join(', ')}] }`
const moduleSource = (routes: string, prelude = '') =>
  `${prelude}\nexport const modules = [{ featureFlag: '${CASE_FLAG}', routes: ${routes} }]`
const flagged = (paths: string[], featureFlags: string[]) => ({
  name: 'Root',
  path: '/',
  children: paths.map((path) => ({ name: path, path, featureFlags })),
})

describe('readNavigationJson', () => {
  let dir: string

  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), 'navigation-json-'))
  })

  afterAll(() => {
    rmSync(dir, { recursive: true })
  })

  const readFixture = (
    sources: Record<string, string>,
    moduleSources?: RegExp,
  ): NavigationJsonItem => {
    const defaults: Record<string, string> = {
      'features.ts': 'export enum Features {}',
      'modules.ts': 'export const modules: unknown[] = []',
      'masterNavigation.ts':
        'export const MAIN_NAVIGATION = { name: "Root", path: "/" }',
    }
    for (const [file, source] of Object.entries({ ...defaults, ...sources })) {
      writeFileSync(join(dir, file), source)
    }
    const files = {
      masterNavigation: join(dir, 'masterNavigation.ts'),
      modules: join(dir, 'modules.ts'),
      features: join(dir, 'features.ts'),
      moduleSources:
        moduleSources ?? new RegExp(dir.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')),
    }
    const program = ts.createProgram(
      [files.masterNavigation, files.modules, files.features],
      {
        strict: true,
        noEmit: true,
        jsx: ts.JsxEmit.Preserve,
        skipLibCheck: true,
        types: [],
      },
    )
    return readNavigationJson(program, files)
  }

  const messagesHeader = 'const defineMessages = <T>(m: T) => m\n'

  it('keeps a string name and reduces a message to id and defaultMessage', () => {
    expect(
      readFixture({
        'masterNavigation.ts': `export const MAIN_NAVIGATION = {
          name: { id: 'sp.root:title', defaultMessage: 'Rót', description: 'Translator note' },
          path: '/',
          description: { id: 'sp.root:desc', defaultMessage: 'Lýsing', description: 'x' },
          children: [{ name: 'Barn', path: '/barn' }],
        }`,
      }),
    ).toStrictEqual({
      name: { id: 'sp.root:title', defaultMessage: 'Rót' },
      path: '/',
      description: { id: 'sp.root:desc', defaultMessage: 'Lýsing' },
      children: [{ name: 'Barn', path: '/barn' }],
    })
  })

  it('takes the path from an enum member and the message from an imported defineMessages', () => {
    expect(
      readFixture({
        'paths.ts': "export enum Paths { Root = '/root' }",
        'messages.ts': `${messagesHeader}export const m = defineMessages({
          title: { id: 'sp.x:title', defaultMessage: 'Titill', description: 'd' },
        })`,
        'masterNavigation.ts': `import { Paths } from './paths'
          import { m } from './messages'
          export const MAIN_NAVIGATION = { name: m.title, path: Paths.Root }`,
      }),
    ).toStrictEqual({
      name: { id: 'sp.x:title', defaultMessage: 'Titill' },
      path: '/root',
    })
  })

  it('drops icon, enabled, searchTags and customShortcut without evaluating them', () => {
    expect(
      readFixture({
        'masterNavigation.ts': `declare function getIcon(): object
          declare function getTags(): string[]
          export const MAIN_NAVIGATION = {
            name: 'Documents',
            path: '/skjol',
            icon: getIcon(),
            enabled: true,
            searchTags: getTags(),
            customShortcut: getIcon(),
          }`,
      }),
    ).toStrictEqual({ name: 'Documents', path: '/skjol' })
  })

  it('keeps navHide and external when they are set, including false', () => {
    expect(
      readFixture({
        'masterNavigation.ts': `export const MAIN_NAVIGATION = {
          name: 'Hidden', path: '/falid', navHide: false, external: true,
        }`,
      }),
    ).toStrictEqual({
      name: 'Hidden',
      path: '/falid',
      navHide: false,
      external: true,
    })
  })

  it('resolves a spread root item and spread children arrays', () => {
    expect(
      readFixture({
        'masterNavigation.ts': `const root = { name: 'Root', path: '/root' }
          const shared = [{ name: 'One', path: '/root/one' }]
          export const MAIN_NAVIGATION = {
            ...root,
            children: [...shared, { name: 'Two', path: '/root/two' }],
          }`,
      }),
    ).toStrictEqual({
      name: 'Root',
      path: '/root',
      children: [
        { name: 'One', path: '/root/one' },
        { name: 'Two', path: '/root/two' },
      ],
    })
  })

  it('throws with the item path when a message has no defaultMessage', () => {
    expect(() =>
      readFixture({
        'masterNavigation.ts': `export const MAIN_NAVIGATION = {
          name: 'Root',
          path: '/root',
          children: [{ name: { id: 'sp.broken:title' }, path: '/broken' }],
        }`,
      }),
    ).toThrow('/broken')
  })

  it('throws naming the file when path is not evaluable', () => {
    expect(() =>
      readFixture({
        'masterNavigation.ts': `declare function getPath(): string
          export const MAIN_NAVIGATION = { name: 'A', path: getPath() }`,
      }),
    ).toThrow('masterNavigation.ts')
  })

  it('lands a module featureFlag on every route path of the module', () => {
    expect(
      readFixture({
        'modules.ts': `export const modules = [{
          featureFlag: 'isServicePortalAssetsPageEnabled',
          routes: () => [{ name: 'A', path: '/a' }, { name: 'B', path: '/b' }],
        }]`,
        'masterNavigation.ts': `export const MAIN_NAVIGATION = {
          name: 'Root', path: '/',
          children: [{ name: 'A', path: '/a' }, { name: 'B', path: '/b' }],
        }`,
      }),
    ).toStrictEqual({
      name: 'Root',
      path: '/',
      children: [
        {
          name: 'A',
          path: '/a',
          featureFlags: ['isServicePortalAssetsPageEnabled'],
        },
        {
          name: 'B',
          path: '/b',
          featureFlags: ['isServicePortalAssetsPageEnabled'],
        },
      ],
    })
  })

  it('maps a route key to a Features value, a custom key to a flag name, and a local constant', () => {
    expect(
      readFixture({
        'features.ts':
          "export enum Features { assetsFlag = 'isServicePortalAssetsPageEnabled' }",
        'modules.ts': `import { Features } from './features'
          const LOCAL = 'Local'
          export const modules = [{
            routes: () => [
              { name: 'A', path: '/a', key: Features.assetsFlag },
              { name: 'B', path: '/b', key: 'Foo' },
              { name: 'C', path: '/c', key: LOCAL },
            ],
          }]`,
        'masterNavigation.ts': `export const MAIN_NAVIGATION = {
          name: 'Root', path: '/',
          children: [{ name: 'A', path: '/a' }, { name: 'B', path: '/b' }, { name: 'C', path: '/c' }],
        }`,
      }),
    ).toStrictEqual({
      name: 'Root',
      path: '/',
      children: [
        {
          name: 'A',
          path: '/a',
          featureFlags: ['isServicePortalAssetsPageEnabled'],
        },
        {
          name: 'B',
          path: '/b',
          featureFlags: ['isServicePortalFooPageEnabled'],
        },
        {
          name: 'C',
          path: '/c',
          featureFlags: ['isServicePortalLocalPageEnabled'],
        },
      ],
    })
  })

  it('collects routes from helper files reached through spreads', () => {
    expect(
      readFixture({
        'helpers.ts': `export const helperRoutes = (userInfo: { id: string }) => [{ name: 'H', path: '/h' }]
          export const redirects = [{ name: 'R', path: '/r' }]`,
        'modules.ts': `import { helperRoutes, redirects } from './helpers'
          export const modules = [{
            featureFlag: 'isServicePortalHelpersPageEnabled',
            routes: (userInfo: { id: string }) => [...helperRoutes(userInfo), ...redirects],
          }]`,
        'masterNavigation.ts': `export const MAIN_NAVIGATION = {
          name: 'Root', path: '/',
          children: [{ name: 'H', path: '/h' }, { name: 'R', path: '/r' }],
        }`,
      }),
    ).toStrictEqual({
      name: 'Root',
      path: '/',
      children: [
        {
          name: 'H',
          path: '/h',
          featureFlags: ['isServicePortalHelpersPageEnabled'],
        },
        {
          name: 'R',
          path: '/r',
          featureFlags: ['isServicePortalHelpersPageEnabled'],
        },
      ],
    })
  })

  it('passes a parent key down to its child routes', () => {
    expect(
      readFixture({
        'features.ts':
          "export enum Features { assetsFlag = 'isServicePortalAssetsPageEnabled' }",
        'modules.ts': `import { Features } from './features'
          export const modules = [{
            routes: () => [{
              name: 'P', path: '/p', key: Features.assetsFlag,
              children: [{ name: 'C', path: '/p/c' }],
            }],
          }]`,
        'masterNavigation.ts': `export const MAIN_NAVIGATION = {
          name: 'Root', path: '/',
          children: [{ name: 'P', path: '/p', children: [{ name: 'C', path: '/p/c' }] }],
        }`,
      }),
    ).toStrictEqual({
      name: 'Root',
      path: '/',
      children: [
        {
          name: 'P',
          path: '/p',
          featureFlags: ['isServicePortalAssetsPageEnabled'],
          children: [
            {
              name: 'C',
              path: '/p/c',
              featureFlags: ['isServicePortalAssetsPageEnabled'],
            },
          ],
        },
      ],
    })
  })

  it('unions flags for the same path in routes and companyRoutes, sorted', () => {
    expect(
      readFixture({
        'modules.ts': `export const modules = [{
          routes: () => [{ name: 'X', path: '/x', key: 'Beta' }],
          companyRoutes: () => [{ name: 'X', path: '/x', key: 'Alpha' }],
        }]`,
        'masterNavigation.ts': `export const MAIN_NAVIGATION = {
          name: 'Root', path: '/', children: [{ name: 'X', path: '/x' }],
        }`,
      }),
    ).toStrictEqual({
      name: 'Root',
      path: '/',
      children: [
        {
          name: 'X',
          path: '/x',
          featureFlags: [
            'isServicePortalAlphaPageEnabled',
            'isServicePortalBetaPageEnabled',
          ],
        },
      ],
    })
  })

  it('follows a module imported from another file and a module built by a factory call', () => {
    expect(
      readFixture({
        'alpha.ts': `export const alphaModule = {
          featureFlag: 'isServicePortalAlphaModulePageEnabled',
          routes: () => [{ name: 'AL', path: '/al' }],
        }`,
        'factory.ts': `export const createModule = (base: string) => ({
          featureFlag: 'isServicePortalFactoryPageEnabled',
          routes: () => [{ name: base, path: '/f' }],
        })`,
        'modules.ts': `import { alphaModule } from './alpha'
          import { createModule } from './factory'
          export const modules = [alphaModule, createModule('my-pages')]`,
        'masterNavigation.ts': `export const MAIN_NAVIGATION = {
          name: 'Root', path: '/',
          children: [{ name: 'AL', path: '/al' }, { name: 'F', path: '/f' }],
        }`,
      }),
    ).toStrictEqual({
      name: 'Root',
      path: '/',
      children: [
        {
          name: 'AL',
          path: '/al',
          featureFlags: ['isServicePortalAlphaModulePageEnabled'],
        },
        {
          name: 'F',
          path: '/f',
          featureFlags: ['isServicePortalFactoryPageEnabled'],
        },
      ],
    })
  })

  it('omits featureFlags for a nav item with no matching route', () => {
    expect(
      readFixture({
        'masterNavigation.ts': `export const MAIN_NAVIGATION = {
          name: 'Root', path: '/', children: [{ name: 'Lonely', path: '/lonely' }],
        }`,
      }),
    ).toStrictEqual({
      name: 'Root',
      path: '/',
      children: [{ name: 'Lonely', path: '/lonely' }],
    })
  })

  it('gives a helper route array reached from two modules both module flags', () => {
    expect(
      readFixture({
        'helpers.ts':
          "export const sharedRoutes = [{ name: 'S', path: '/shared' }]",
        'modules.ts': `import { sharedRoutes } from './helpers'
          export const modules = [
            { featureFlag: 'isServicePortalOneModulePageEnabled', routes: () => [...sharedRoutes] },
            { featureFlag: 'isServicePortalTwoModulePageEnabled', routes: () => [...sharedRoutes] },
          ]`,
        'masterNavigation.ts': `export const MAIN_NAVIGATION = {
          name: 'Root', path: '/', children: [{ name: 'S', path: '/shared' }],
        }`,
      }),
    ).toStrictEqual({
      name: 'Root',
      path: '/',
      children: [
        {
          name: 'S',
          path: '/shared',
          featureFlags: [
            'isServicePortalOneModulePageEnabled',
            'isServicePortalTwoModulePageEnabled',
          ],
        },
      ],
    })
  })

  it('keeps an empty children array', () => {
    expect(
      readFixture({
        'masterNavigation.ts': `export const MAIN_NAVIGATION = {
          name: 'Root', path: '/', children: [],
        }`,
      }),
    ).toStrictEqual({ name: 'Root', path: '/', children: [] })
  })

  it('reads name and key from a spread into a route literal', () => {
    expect(
      readFixture({
        'modules.ts': moduleSource(
          "() => [{ ...commonProps, path: '/s' }]",
          "const commonProps = { name: 'S', key: 'Shared' }",
        ),
        'masterNavigation.ts': navFor(['/s']),
      }),
    ).toStrictEqual(
      flagged(['/s'], [CASE_FLAG, 'isServicePortalSharedPageEnabled']),
    )
  })

  it('reads name and key from a call spread into a route literal', () => {
    expect(
      readFixture({
        'modules.ts': moduleSource(
          "() => [{ ...helper(), path: '/h' }]",
          "const helper = () => ({ name: 'H', key: 'Helped' })",
        ),
        'masterNavigation.ts': navFor(['/h']),
      }),
    ).toStrictEqual(
      flagged(['/h'], [CASE_FLAG, 'isServicePortalHelpedPageEnabled']),
    )
  })

  it('ignores the own key of a child route and keeps the parent flags', () => {
    expect(
      readFixture({
        'modules.ts': moduleSource(
          "() => [{ name: 'P', path: '/p', children: [{ name: 'C', path: '/p/c', key: 'Own' }] }]",
        ),
        'masterNavigation.ts': `export const MAIN_NAVIGATION = { name: 'Root', path: '/', children: [{ name: 'P', path: '/p', children: [{ name: 'C', path: '/p/c' }] }] }`,
      }),
    ).toStrictEqual({
      name: 'Root',
      path: '/',
      children: [
        {
          name: 'P',
          path: '/p',
          featureFlags: [CASE_FLAG],
          children: [{ name: 'C', path: '/p/c', featureFlags: [CASE_FLAG] }],
        },
      ],
    })
  })

  it('throws naming the file and line when a route key cannot be evaluated', () => {
    expect(() =>
      readFixture({
        'features.ts':
          "export enum Features { assetsFlag = 'isServicePortalAssetsPageEnabled' }",
        'modules.ts': `import { Features } from './features'
          declare function getKey(): string
          export const modules = [{ routes: () => [
            { name: 'A', path: '/a', key: getKey() },
            { name: 'B', path: '/b', key: Features.assetsFlag },
          ] }]`,
        'masterNavigation.ts': navFor(['/a', '/b']),
      }),
    ).toThrow(/modules\.ts:\d+/)
  })

  it('ignores non-route objects with unresolvable spreads or computed keys in a helper', () => {
    expect(
      readFixture({
        'features.ts':
          "export enum Features { x = 'isServicePortalXPageEnabled' }",
        'helpers.ts': `import { Features } from './features'
          export const helperRoutes = (props: Record<string, unknown>, cond: boolean, k: string) => {
            const extra = { ...props, ...(cond && { a: 1 }), [k]: 1 }
            return [{ name: 'H', path: '/h', key: Features.x, extra }]
          }`,
        'modules.ts': `import { helperRoutes } from './helpers'
          export const modules = [{
            featureFlag: 'isServicePortalModulePageEnabled',
            routes: () => helperRoutes({ a: 1 }, true, 'k'),
          }]`,
        'masterNavigation.ts': navFor(['/h']),
      }),
    ).toStrictEqual(
      flagged(
        ['/h'],
        ['isServicePortalModulePageEnabled', 'isServicePortalXPageEnabled'],
      ),
    )
  })

  it('throws naming the file and line when a route spreads an unresolvable value', () => {
    expect(() =>
      readFixture({
        'features.ts':
          "export enum Features { x = 'isServicePortalXPageEnabled' }",
        'modules.ts': `import { Features } from './features'
          declare const props: Record<string, unknown>
          export const modules = [{ routes: () => [
            { ...props, name: 'Q', path: '/q', key: Features.x },
          ] }]`,
        'masterNavigation.ts': navFor(['/q']),
      }),
    ).toThrow(/expected an object literal in .*modules\.ts:\d+/)
  })

  it('throws naming the file and line when a module featureFlag cannot be evaluated', () => {
    expect(() =>
      readFixture({
        'features.ts':
          "export enum Features { x = 'isServicePortalXPageEnabled' }",
        'modules.ts': `import { Features } from './features'
          declare function getFlag(): string
          export const modules = [
            { featureFlag: getFlag(), routes: () => [{ name: 'A', path: '/a', key: Features.x }] },
          ]`,
        'masterNavigation.ts': navFor(['/a']),
      }),
    ).toThrow(/modules\.ts:\d+/)
  })

  it('keeps the nav tree strict: an unresolvable spread in MAIN_NAVIGATION still throws', () => {
    expect(() =>
      readFixture({
        'masterNavigation.ts': `declare let root: object
          export const MAIN_NAVIGATION = { ...root, name: 'Root', path: '/' }`,
      }),
    ).toThrow('expected an object literal')
  })

  it('throws when a keyed route is reached only through a library call', () => {
    expect(() =>
      readFixture({
        'helpers.ts':
          "export const helperRoutes = () => [{ name: 'M', path: '/m', key: 'Mapped' }]",
        'modules.ts': `import { helperRoutes } from './helpers'
          export const modules = [{ featureFlag: '${CASE_FLAG}', routes: () => helperRoutes().map((r) => r) }]`,
        'masterNavigation.ts': navFor(['/m']),
      }),
    ).toThrow(/can't reach.*helpers\.ts:\d+/)
  })

  it('ignores a keyed route in a file no module reaches', () => {
    expect(() =>
      readFixture(
        {
          'other.ts':
            "export const orphan = [{ name: 'O', path: '/o', key: 'Orphan' }]",
          'modules.ts': moduleSource("() => [{ name: 'P', path: '/p' }]"),
          'masterNavigation.ts': navFor(['/p']),
        },
        /\/modules\.ts$/,
      ),
    ).not.toThrow()
  })

  it('accepts a keyed child route reached through children', () => {
    expect(
      readFixture({
        'features.ts':
          "export enum Features { x = 'isServicePortalXPageEnabled' }",
        'modules.ts': `import { Features } from './features'
          export const modules = [{ routes: () => [{
            name: 'P', path: '/p', key: Features.x,
            children: [{ name: 'C', path: '/p/c', key: Features.x }],
          }] }]`,
        'masterNavigation.ts': navFor(['/p']),
      }),
    ).toStrictEqual(flagged(['/p'], ['isServicePortalXPageEnabled']))
  })
})
