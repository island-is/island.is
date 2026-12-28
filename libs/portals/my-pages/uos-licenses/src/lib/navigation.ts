import { PortalNavigationItem } from '@island.is/portals/core'
import { m } from '@island.is/portals/my-pages/core'

import { UosLicensesPaths } from './paths'

export const uosLicensesNavigation: PortalNavigationItem = {
  name: m.uosLicenses,
  description: m.uosLicensesDescription,
  path: UosLicensesPaths.Root,
  icon: { icon: 'reader' },
  children: [
    {
      name: m.uosRegistrations,
      path: UosLicensesPaths.Registrations,
      children: [
        {
          name: m.uosRegistrations,
          path: UosLicensesPaths.RegistrationDetail,
          navHide: true,
          breadcrumbHide: true,
          searchHide: true,
        },
      ],
    },
    {
      name: m.uosLicensesList,
      path: UosLicensesPaths.Licenses,
      children: [
        {
          name: m.uosLicensesList,
          path: UosLicensesPaths.LicenseDetail,
          navHide: true,
          breadcrumbHide: true,
          searchHide: true,
        },
      ],
    },
  ],
}
