import type { PortalNavigationItem } from '@island.is/portals/core'

import { m } from './messages'
import { Paths } from './paths'

export const restrictionsNavigation: PortalNavigationItem = {
  name: m.restrictions,
  path: Paths.Restrictions,
  description: m.restrictions,
}
export const restrictionsNavigationNew: PortalNavigationItem = {
  name: m.restrictions,
  path: Paths.RestrictionsNew,
  description: m.restrictions,
}
