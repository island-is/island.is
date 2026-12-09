import {
  InstitutionNationalIds,
  MockablePaymentCatalogApi,
  PaymentCatalogApi,
} from '@island.is/application/types'
import { CHARGE_ITEM_CODES } from '../lib/constants'

export {
  NationalRegistryV3UserApi,
  UserProfileApi,
  CurrentLicenseApi,
  CanApplyForRenewal65Api,
  QualityPhotoAndSignatureApi,
  AllPhotosFromThjodskraApi,
  JurisdictionApi,
} from '@island.is/application/types'

// Both catalogs write `payment`; only one runs.
export const SyslumadurPaymentCatalogApi = PaymentCatalogApi.configure({
  params: {
    organizationId: InstitutionNationalIds.SYSLUMENN,
  },
  externalDataId: 'payment',
})

// Adds a "use mock payment" checkbox in dev and local. The prices are
// placeholders.
export const MockableSyslumadurPaymentCatalogApi =
  MockablePaymentCatalogApi.configure({
    params: {
      organizationId: InstitutionNationalIds.SYSLUMENN,
      mockPaymentCatalog: [
        {
          performingOrgID: InstitutionNationalIds.SYSLUMENN,
          chargeType: 'AY1',
          chargeItemCode: CHARGE_ITEM_CODES.RENEWAL_65,
          chargeItemName: 'Endurnýjun ökuskírteinis 65 ára og eldri (gervi)',
          priceAmount: 5000,
        },
        {
          performingOrgID: InstitutionNationalIds.SYSLUMENN,
          chargeType: 'AY1',
          chargeItemCode: CHARGE_ITEM_CODES.DELIVERY_FEE,
          chargeItemName: 'Sendingarkostnaður (gervi)',
          priceAmount: 1000,
        },
      ],
    },
    externalDataId: 'payment',
  })
