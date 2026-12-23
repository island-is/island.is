import type { MessageDescriptor } from 'react-intl'
import { ApolloClient, InMemoryCache } from '@apollo/client'
import type { SettingValue } from '@configcat/sdk'

import { servicePortalScopes } from '@island.is/auth/scopes'
import type { FormatMessage } from '@island.is/localization'
import {
  arrangeRoutes,
  filterEnabledModules,
  type PortalModule,
  type PortalNavigationItem,
  type PortalRoute,
} from '@island.is/portals/core'
import type { FeatureFlagClient } from '@island.is/react/feature-flags'
import type { BffUser } from '@island.is/shared/types'

export interface NavigationJsonMessage {
  id: string
  defaultMessage: string
}

export type NavigationJsonAudience = 'person' | 'company'

export interface NavigationJsonItem {
  name: NavigationJsonMessage | string
  path?: string
  description?: NavigationJsonMessage
  navHide?: boolean
  external?: boolean
  featureFlags?: string[]
  audience?: NavigationJsonAudience[]
  children?: NavigationJsonItem[]
}

// A user with every scope, so routes() exposes every path.
const stubUser = (subjectType: BffUser['profile']['subjectType']): BffUser => ({
  scopes: [...servicePortalScopes],
  profile: {
    sid: 'navigation-json',
    nationalId: '0000000000',
    name: 'navigation.json',
    idp: 'navigation-json',
    iss: 'navigation-json',
    subjectType,
  },
})

const audiences: { audience: NavigationJsonAudience; user: BffUser }[] = [
  { audience: 'person', user: stubUser('person') },
  { audience: 'company', user: stubUser('legalEntity') },
]

// Returns a message's defaultMessage (or id) without loading translations.
const stubFormatMessage = ((
  descriptor: MessageDescriptor | string | undefined,
) => {
  if (descriptor === undefined || typeof descriptor === 'string') {
    return descriptor
  }
  return typeof descriptor.defaultMessage === 'string'
    ? descriptor.defaultMessage
    : String(descriptor.id)
}) as FormatMessage

// Every boolean flag is on except `off`; records each flag routes() asks for.
const flagClient = (
  off: string | undefined,
  asked: Set<string>,
): FeatureFlagClient => ({
  getValue: (async (key: string, defaultValue: SettingValue) => {
    asked.add(key)
    return typeof defaultValue === 'boolean' ? key !== off : defaultValue
  }) as FeatureFlagClient['getValue'],
  getAllValues: async () => ({}),
  dispose: () => undefined,
})

// Flattens a route tree into path → hidden; children inherit their top-level route's navHide.
const collectPaths = (
  routes: PortalRoute[],
  into: Map<string, boolean>,
  containerHidden?: boolean,
): Map<string, boolean> => {
  for (const route of routes) {
    const hidden = containerHidden ?? route.navHide === true
    if (!into.has(route.path)) into.set(route.path, hidden)
    collectPaths(route.children ?? [], into, hidden)
  }
  return into
}

// Runs every module's routes() once for this user with `off` turned off: the paths, hidden paths and flags asked.
const routePaths = async (
  modules: PortalModule[],
  user: BffUser,
  off: string | undefined,
) => {
  const asked = new Set<string>()
  const featureFlagClient = flagClient(off, asked)
  const enabled = await filterEnabledModules({
    modules,
    featureFlagClient,
    userInfo: user,
  })
  const routes = await arrangeRoutes({
    userInfo: user,
    modules: enabled,
    featureFlagClient,
    client: new ApolloClient({ cache: new InMemoryCache() }),
    formatMessage: stubFormatMessage,
  })
  const found = collectPaths(routes, new Map())
  return {
    paths: new Set(found.keys()),
    hidden: new Set(
      [...found].filter(([, hidden]) => hidden).map(([path]) => path),
    ),
    asked,
  }
}

interface AudienceRouting {
  paths: Set<string>
  flags: Map<string, Set<string>>
  hidden: Set<string>
}

/*
 * One run with all flags on, then one run per asked flag with only that flag off:
 * a path that appears or disappears is gated by that flag, and a path is hidden only if every run hides it.
 */
const audienceRouting = async (
  modules: PortalModule[],
  user: BffUser,
): Promise<AudienceRouting> => {
  const base = await routePaths(modules, user, undefined)
  const paths = new Set(base.paths)
  const flags = new Map<string, Set<string>>()
  const gate = (path: string, flag: string) =>
    flags.set(path, (flags.get(path) ?? new Set()).add(flag))
  const hideAll = new Map<string, boolean>()
  for (const path of base.paths) hideAll.set(path, base.hidden.has(path))
  for (const flag of base.asked) {
    const off = await routePaths(modules, user, flag)
    for (const path of base.paths) if (!off.paths.has(path)) gate(path, flag)
    for (const path of off.paths) {
      if (!base.paths.has(path)) {
        paths.add(path)
        gate(path, flag)
      }
      hideAll.set(path, (hideAll.get(path) ?? true) && off.hidden.has(path))
    }
  }
  const hidden = new Set(
    [...hideAll].filter(([, isHidden]) => isHidden).map(([path]) => path),
  )
  return { paths, flags, hidden }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

// Narrows a message to { id, defaultMessage }; throws if either is missing.
const toMessage = (
  value: unknown,
  path: string | undefined,
): NavigationJsonMessage => {
  if (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.defaultMessage === 'string'
  ) {
    return { id: value.id, defaultMessage: value.defaultMessage }
  }
  throw new Error(
    `Navigation item ${
      path ?? '(no path)'
    } has a message without id or string defaultMessage`,
  )
}

/*
 * Maps a nav item to JSON with its audiences and flags. Drops it unless it's the root, routed,
 * a systemRoute or has kept children; hides it if every audience that routes it hides it.
 */
const toItem = (
  item: PortalNavigationItem,
  routing: Map<NavigationJsonAudience, AudienceRouting>,
  root: boolean,
): NavigationJsonItem | undefined => {
  const children = item.children
    ?.map((child) => toItem(child, routing, false))
    .filter((child): child is NavigationJsonItem => child !== undefined)
  const routedFor = item.path
    ? [...routing]
        .filter(([, r]) => r.paths.has(item.path ?? ''))
        .map(([audience]) => audience)
    : []
  const routed = routedFor.length > 0
  const routeHidden =
    routedFor.length > 0 &&
    routedFor.every(
      (audience) => routing.get(audience)?.hidden.has(item.path ?? '') === true,
    )
  const navHide = routeHidden ? true : item.navHide
  const audience = routedFor.filter(
    (a) => routing.get(a)?.hidden.has(item.path ?? '') !== true,
  )
  const keep =
    root || routed || item.systemRoute === true || (children?.length ?? 0) > 0
  if (!keep) return undefined
  const path =
    routed || root || item.systemRoute === true ? item.path : undefined
  const featureFlags = item.path
    ? [
        ...new Set(
          [...routing.values()].flatMap((r) => [
            ...(r.flags.get(item.path ?? '') ?? []),
          ]),
        ),
      ].sort()
    : []
  return {
    name:
      typeof item.name === 'string'
        ? item.name
        : toMessage(item.name, item.path),
    ...(path !== undefined && { path }),
    ...(item.description !== undefined && {
      description: toMessage(item.description, item.path),
    }),
    ...(navHide !== undefined && { navHide }),
    ...(item.external !== undefined && { external: item.external }),
    ...(featureFlags.length > 0 && { featureFlags }),
    ...(audience.length > 0 && { audience }),
    ...(children !== undefined && { children }),
  }
}

// Builds navigation.json: the nav tree with, per item, which audiences reach it and which flags gate it.
export const buildNavigationJson = async ({
  modules,
  navigation,
}: {
  modules: PortalModule[]
  navigation: PortalNavigationItem
}): Promise<NavigationJsonItem> => {
  const routing = new Map<NavigationJsonAudience, AudienceRouting>()
  for (const { audience, user } of audiences) {
    routing.set(audience, await audienceRouting(modules, user))
  }
  const root = toItem(navigation, routing, true)
  if (!root)
    throw new Error('navigation.json: root navigation item was dropped')
  return root
}
