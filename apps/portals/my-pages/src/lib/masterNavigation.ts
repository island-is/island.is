import type { PortalNavigationItem } from '@island.is/portals/core'
import { m } from '@island.is/portals/core/messages'
import { airDiscountNavigation } from '@island.is/portals/my-pages/air-discount/navigation'
import { applicationsNavigation } from '@island.is/portals/my-pages/applications/navigation'
import { assetsNavigation } from '@island.is/portals/my-pages/assets/navigation'
import {
  consentNavigation,
  consentNavigationNew,
} from '@island.is/portals/my-pages/consent/navigation'
import { ServicePortalPaths } from '@island.is/portals/my-pages/core/paths'
import { directorateOfEqualityNavigation } from '@island.is/portals/my-pages/directorate-of-equality/navigation'
import { documentsNavigation } from '@island.is/portals/my-pages/documents/navigation'
import { educationNavigation } from '@island.is/portals/my-pages/education/navigation'
import { estatesNavigation } from '@island.is/portals/my-pages/estates/navigation'
import { financeNavigation } from '@island.is/portals/my-pages/finance/navigation'
import { healthNavigation } from '@island.is/portals/my-pages/health/navigation'
import {
  companyInformationNavigation,
  informationNavigation,
} from '@island.is/portals/my-pages/information/navigation'
import { lawAndOrderNavigation } from '@island.is/portals/my-pages/law-and-order/navigation'
import { licenseNavigation } from '@island.is/portals/my-pages/licenses/navigation'
import { occupationalLicensesNavigation } from '@island.is/portals/my-pages/occupational-licenses/navigation'
import {
  restrictionsNavigation,
  restrictionsNavigationNew,
} from '@island.is/portals/my-pages/restrictions/navigation'
import {
  sessionsNavigation,
  sessionsNavigationNew,
} from '@island.is/portals/my-pages/sessions/navigation'
import { companySignatureCollectionNavigation } from '@island.is/portals/my-pages/signature-collection/navigation'
import { socialBenefitsNavigation } from '@island.is/portals/my-pages/social-benefits/navigation'
import {
  delegationsNavigation,
  delegationsNavigationChildren,
  delegationsNavigationChildrenNew,
  delegationsNavigationNew,
} from '@island.is/portals/shared-modules/delegations/navigation'

export const rootNavigationItem: PortalNavigationItem = {
  name: m.overview,
  systemRoute: true,
  breadcrumbHide: true,
  path: ServicePortalPaths.Root,
  icon: {
    icon: 'dots',
  },
}

export const MAIN_NAVIGATION: PortalNavigationItem = {
  ...rootNavigationItem,
  children: [
    documentsNavigation,
    applicationsNavigation,
    {
      ...delegationsNavigationNew,
      children: [
        ...delegationsNavigationChildrenNew,
        sessionsNavigationNew,
        consentNavigationNew,
        restrictionsNavigationNew,
      ],
    },
    {
      ...delegationsNavigation,
      children: [
        ...delegationsNavigationChildren,
        sessionsNavigation,
        consentNavigation,
        restrictionsNavigation,
      ],
    },
    companySignatureCollectionNavigation,
    informationNavigation,
    companyInformationNavigation,
    directorateOfEqualityNavigation,
    socialBenefitsNavigation,
    assetsNavigation,
    financeNavigation,
    licenseNavigation,
    healthNavigation,
    occupationalLicensesNavigation,
    airDiscountNavigation,
    educationNavigation,
    lawAndOrderNavigation,
    estatesNavigation,
  ],
}
