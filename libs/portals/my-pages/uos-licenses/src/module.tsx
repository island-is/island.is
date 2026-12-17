import { lazy } from 'react'
import { Navigate } from 'react-router-dom'

import { UosLicenseKind } from '@island.is/api/schema'
import { ApiScope } from '@island.is/auth/scopes'
import { PortalModule } from '@island.is/portals/core'
import { m } from '@island.is/portals/my-pages/core'
import { Features } from '@island.is/react/feature-flags'

import { UosLicensesPaths } from './lib/paths'

const UosLicenseList = lazy(() =>
  import('./screens/UosLicenseList/UosLicenseList'),
)
const UosLicenseDetail = lazy(() =>
  import('./screens/UosLicenseDetail/UosLicenseDetail'),
)

export const uosLicensesModule: PortalModule = {
  name: m.uosLicenses,
  featureFlag: Features.isServicePortalUosLicensesPageEnabled,
  enabled: ({ isCompany }) => isCompany,
  routes: ({ userInfo }) => {
    const access = {
      enabled: userInfo.scopes.includes(ApiScope.uosLicenses),
      requiredScopes: [ApiScope.uosLicenses],
    }

    return [
      {
        name: m.uosLicenses,
        path: UosLicensesPaths.Root,
        ...access,
        element: <Navigate to={UosLicensesPaths.Registrations} replace />,
      },
      {
        name: m.uosRegistrations,
        path: UosLicensesPaths.Registrations,
        ...access,
        element: <UosLicenseList kind={UosLicenseKind.REGISTRATION} />,
      },
      {
        name: m.uosRegistrations,
        path: UosLicensesPaths.RegistrationDetail,
        ...access,
        element: <UosLicenseDetail />,
      },
      {
        name: m.uosLicensesList,
        path: UosLicensesPaths.Licenses,
        ...access,
        element: <UosLicenseList kind={UosLicenseKind.LICENSE} />,
      },
      {
        name: m.uosLicensesList,
        path: UosLicensesPaths.LicenseDetail,
        ...access,
        element: <UosLicenseDetail />,
      },
    ]
  },
}
