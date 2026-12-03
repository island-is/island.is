import type { PortalNavigationItem } from '@island.is/portals/core'
import { m } from '@island.is/portals/my-pages/core/messages'

import { EstatesPaths } from './paths'

export const estatesNavigation: PortalNavigationItem = {
  name: m.estates,
  description: m.myEstatesIntro,
  path: EstatesPaths.EstatesRoot,
  breadcrumbHide: true,
  searchHide: true,
  icon: {
    icon: 'heart',
  },
  children: [
    {
      name: m.myEstates,
      description: m.myEstatesIntro,
      path: EstatesPaths.EstatesRoot,
      children: [
        {
          name: 'id',
          navHide: true,
          path: EstatesPaths.EstatesDetail,
          children: [
            {
              name: m.estatesFiles,
              navHide: true,
              path: EstatesPaths.EstatesFiles,
            },
          ],
        },
      ],
    },
  ],
}
