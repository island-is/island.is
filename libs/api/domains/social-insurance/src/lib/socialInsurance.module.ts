import { SocialInsuranceAdministrationClientModule } from '@island.is/clients/social-insurance-administration'
import { CmsModule } from '@island.is/cms'
import { FeatureFlagModule } from '@island.is/nest/feature-flags'
import { Module } from '@nestjs/common'
import {
  BankInformationResolver,
  GeneralResolver,
  IncomePlanResolver,
  MedicalDocumentsResolver,
  PaymentPlanResolver,
  PaymentTypesOverviewResolver,
  PensionResolver,
  PersonalTaxCreditResolver,
  StraetoConsentResolver,
} from './resolvers'
import { SocialInsuranceService } from './socialInsurance.service'

@Module({
  imports: [
    SocialInsuranceAdministrationClientModule,
    FeatureFlagModule,
    CmsModule,
  ],
  providers: [
    BankInformationResolver,
    GeneralResolver,
    IncomePlanResolver,
    MedicalDocumentsResolver,
    PaymentPlanResolver,
    PaymentTypesOverviewResolver,
    PensionResolver,
    PersonalTaxCreditResolver,
    StraetoConsentResolver,
    SocialInsuranceService,
  ],
})
export class SocialInsuranceModule {}
