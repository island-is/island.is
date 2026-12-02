import type { PortalNavigationItem } from '@island.is/portals/core'
import { m } from '@island.is/portals/my-pages/core/messages'

import { SignatureCollectionPaths } from './paths'

export const companySignatureCollectionNavigation: PortalNavigationItem = {
  name: m.signatureCollectionLists,
  searchHide: true,
  navHide: true,
  path: SignatureCollectionPaths.CompanySignatureCollectionParliamentaryLists,
  icon: {
    icon: 'receipt',
  },
  description: m.signatureCollectionParliamentaryListsCompany,
}
