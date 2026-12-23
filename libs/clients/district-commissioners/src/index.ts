export { DistrictCommissionersClientConfig } from './lib/districtCommissioners.config'

// Home lodgings (heimagisting)
export { DistrictCommissionersHomeLodgingsClientModule } from './lib/homeLodgings/homeLodgings.module'
export { DistrictCommissionersHomeLodgingsService } from './lib/homeLodgings/homeLodgings.service'
export type {
  HomeLodgingDto,
  HomeLodgingYearDto,
  HomeLodgingSubmissionDateRangeDto,
  HomeLodgingSubmissionDto,
  HomeLodgingSubmissionMonthDto,
  HomeLodgingSubmissionResponseDto,
} from './lib/homeLodgings/homeLodgings.dto'

// Licenses (réttindi)
export { DistrictCommissionersLicensesClientModule } from './lib/licenses/districtCommissionersLicenses.module'
export { DistrictCommissionersLicensesService } from './lib/licenses/districtCommissionersLicenses.service'
export { RettindiFyrirIslandIsApi } from '../gen/fetch'
export type { DistrictCommissionersLicenseStatus } from './lib/licenses/districtCommissionersLicenses.types'
export type { DistrictCommissionersLicenseDto } from './lib/licenses/dto/districtCommissionersLicenseDto'
export type { DistrictCommissionersLicenseInfoDto } from './lib/licenses/dto/districtCommissionersLicenseInfoDto'

// P-card (stæðiskort)
export { PCardClientModule } from './lib/pCard/pCard.module'
export { PCardService } from './lib/pCard/pCard.service'
export type { Staediskortamal } from '../gen/fetch'
