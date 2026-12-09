import {
  InstitutionNationalIds,
  MockablePaymentCatalogApi,
  PaymentCatalogApi,
} from '@island.is/application/types'
import { CHARGE_ITEM_CODES } from '../lib/constants'

// Shared registry lookups. They run in the shared template API module, so this
// template needs no API module of its own.
export {
  NationalRegistryV3UserApi,
  UserProfileApi,
  CurrentLicenseApi,
  CanApplyForRenewal65Api,
  QualityPhotoAndSignatureApi,
  AllPhotosFromThjodskraApi,
  JurisdictionApi,
} from '@island.is/application/types'

// Sýslumenn's payment catalog, the same as the driving-license template's
// SyslumadurPaymentCatalogApi. Both write `payment`; the data collection screen
// runs one of them.
export const SyslumadurPaymentCatalogApi = PaymentCatalogApi.configure({
  params: {
    organizationId: InstitutionNationalIds.SYSLUMENN,
  },
  externalDataId: 'payment',
})

// Listing this provider shows a "use mock payment" checkbox on the data
// collection screen in dev and local only. When ticked, this catalog is
// fetched instead of the real one and the charge is faked and paid at once
// (the shared payment module refuses both in production). Unlike the
// driving-license template, it returns this template's own charge codes so
// the overview shows a total. The prices are placeholders, not Sýslumenn's.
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
