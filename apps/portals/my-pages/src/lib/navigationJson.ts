import type { ReactNode } from 'react'
import type { MessageDescriptor } from 'react-intl'
import { ApolloClient, InMemoryCache } from '@apollo/client'
import type { SettingTypeOf, SettingValue } from '@configcat/sdk'

import { servicePortalScopes } from '@island.is/auth/scopes'
import type {
  FormatMessage,
  FormatMessageValues,
  FormatMessageValuesWReact,
} from '@island.is/localization'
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

function formatMessage(descriptor: undefined): undefined
function formatMessage(
  descriptor: MessageDescriptor | string,
  values?: FormatMessageValues,
): string
function formatMessage(
  descriptor: MessageDescriptor | string,
  values?: FormatMessageValuesWReact,
): ReactNode
function formatMessage(
  descriptor: MessageDescriptor | string | undefined,
): string | undefined {
  if (descriptor === undefined || typeof descriptor === 'string') {
    return descriptor
  }
  return typeof descriptor.defaultMessage === 'string'
    ? descriptor.defaultMessage
    : String(descriptor.id)
}
const stubFormatMessage: FormatMessage = formatMessage

const flagClient = (
  off: string | undefined,
  asked: Set<string>,
): FeatureFlagClient => {
  function getValue<T extends SettingValue>(
    key: string,
    defaultValue: T,
  ): Promise<SettingTypeOf<T>>
  async function getValue(
    key: string,
    defaultValue: SettingValue,
  ): Promise<SettingValue> {
    asked.add(key)
    return typeof defaultValue === 'boolean' ? key !== off : defaultValue
  }
  return { getValue, getAllValues: async () => ({}), dispose: () => undefined }
}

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
