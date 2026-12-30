import { Features } from '@island.is/feature-flags'
import { InstitutionNationalIds } from '@island.is/application/types'
import { GeneralFishingLicenseService } from './general-fishing-license.service'
import { TemplateApiModuleActionProps } from '../../../types'

// The catalog action only needs the feature flag and payment services, so the
// modules that pull in the other clients are replaced
jest.mock('@island.is/application/api/payment', () => ({
  PaymentService: class {},
}))
jest.mock('../../shared', () => ({ SharedTemplateApiService: class {} }))
jest.mock('@island.is/application/templates/general-fishing-license', () => ({
  error: {},
}))

const auth = { nationalId: '0000000000' }

describe('GeneralFishingLicenseService.getPaymentCatalog', () => {
  const setup = (isStavEnabled: boolean) => {
    const featureFlagService = {
      getValue: jest.fn().mockResolvedValue(isStavEnabled),
    }
    const paymentModelService = {
      getCatalog: jest.fn().mockResolvedValue([]),
    }
    // Only the services used by getPaymentCatalog are needed
    const service = new GeneralFishingLicenseService(
      undefined as never,
      undefined as never,
      undefined as never,
      undefined as never,
      undefined as never,
      undefined as never,
      featureFlagService as never,
      paymentModelService as never,
      undefined as never,
    )

    return { service, featureFlagService, paymentModelService }
  }

  it.each([
    { isStavEnabled: false, organizationId: InstitutionNationalIds.FISKISTOFA },
    {
      isStavEnabled: true,
      organizationId: InstitutionNationalIds.STOFNUN_ATVINNUVEGANNA,
    },
  ])(
    'fetches the catalog of $organizationId when the flag is $isStavEnabled',
    async ({ isStavEnabled, organizationId }) => {
      const { service, featureFlagService, paymentModelService } =
        setup(isStavEnabled)

      await service.getPaymentCatalog({
        auth,
      } as unknown as TemplateApiModuleActionProps)

      expect(featureFlagService.getValue).toHaveBeenCalledWith(
        Features.isFishingLicenseStavOrganizationEnabled,
        false,
        auth,
      )
      expect(paymentModelService.getCatalog).toHaveBeenCalledWith(
        organizationId,
      )
    },
  )
})
