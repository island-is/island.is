import type { PortalNavigationItem } from '@island.is/portals/core'
import { m } from '@island.is/portals/my-pages/core/messages'

import { SessionsPaths } from './paths'

export const sessionsNavigation: PortalNavigationItem = {
  name: m.sessions,
  path: SessionsPaths.Sessions,
}
export const sessionsNavigationNew: PortalNavigationItem = {
  name: m.sessions,
  path: SessionsPaths.SessionsNew,
}
