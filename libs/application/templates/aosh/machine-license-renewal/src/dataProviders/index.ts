import {
  defineTemplateApi,
  InstitutionNationalIds,
  MockablePaymentCatalogApi,
  PaymentCatalogApi,
} from '@island.is/application/types'
import { ChargeItemCode } from '@island.is/shared/constants'
import { ApiActions } from '../utils/constants'
export { IdentityApi, UserProfileApi } from '@island.is/application/types'

export const WorkMachineLicenseApi = defineTemplateApi({
  action: ApiActions.getWorkMachineLicense,
  externalDataId: 'workMachineLicense',
})

export const VinnueftirlitidPaymentCatalogApi = PaymentCatalogApi.configure({
  params: {
    organizationId: InstitutionNationalIds.VINNUEFTIRLITID,
  },
  externalDataId: 'payment',
})

export const MockableVinnueftirlitidPaymentCatalogApi =
  MockablePaymentCatalogApi.configure({
    params: {
      organizationId: InstitutionNationalIds.VINNUEFTIRLITID,
      mockPaymentCatalog: [
        {
          performingOrgID: InstitutionNationalIds.VINNUEFTIRLITID,
          chargeType: 'VJ1',
          chargeItemCode: ChargeItemCode.AOSH_MACHINE_LICENSE_RENEWAL_VJ171,
          chargeItemName: 'Útgáfa vinnuvélaskírteinis',
          priceAmount: 8677,
        },
      ],
    },
    externalDataId: 'payment',
  })
