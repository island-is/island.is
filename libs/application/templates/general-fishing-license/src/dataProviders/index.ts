import { defineTemplateApi } from '@island.is/application/types'
import { ApiActions } from '../shared'

import { IdentityApi as IdsApi } from '@island.is/application/types'

// The organisation whose catalog is fetched depends on the
// isFishingLicenseStavOrganizationEnabled flag, which is checked in the
// template api action
export const DepartmentOfFisheriesPaymentCatalogApi = defineTemplateApi({
  action: ApiActions.getPaymentCatalog,
  externalDataId: 'feeInfoProvider',
})

export const ShipRegistryApi = defineTemplateApi({
  action: 'getShips',
  externalDataId: 'directoryOfFisheries',
})

export const IdentityApi = IdsApi.configure({
  externalDataId: 'identity',
})

export {
  MockPaymentCatalog as MockablePaymentCatalogApi,
  MockPaymentCatalog,
} from './mockPaymentCatalog'
