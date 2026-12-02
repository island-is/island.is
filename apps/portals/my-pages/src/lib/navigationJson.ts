import type { MessageDescriptor } from 'react-intl'

import type { PortalNavigationItem } from '@island.is/portals/core'

export interface NavigationJsonMessage {
  id: string
  defaultMessage: string
}

export interface NavigationJsonItem {
  name: NavigationJsonMessage | string
  path?: string
  description?: NavigationJsonMessage
  navHide?: boolean
  external?: boolean
  children?: NavigationJsonItem[]
}

const toMessage = (
  descriptor: MessageDescriptor,
  path?: string,
): NavigationJsonMessage => {
  if (
    descriptor.id === undefined ||
    typeof descriptor.defaultMessage !== 'string'
  ) {
    throw new Error(
      `Navigation item ${
        path ?? '(no path)'
      } has a message without id or string defaultMessage`,
    )
  }
  return {
    id: String(descriptor.id),
    defaultMessage: descriptor.defaultMessage,
  }
}

export const toNavigationJson = (
  item: PortalNavigationItem,
): NavigationJsonItem => ({
  name:
    typeof item.name === 'string' ? item.name : toMessage(item.name, item.path),
  ...(item.path !== undefined && { path: item.path }),
  ...(item.description && {
    description: toMessage(item.description, item.path),
  }),
  ...(item.navHide !== undefined && { navHide: item.navHide }),
  ...(item.external !== undefined && { external: item.external }),
  ...(item.children && { children: item.children.map(toNavigationJson) }),
})
