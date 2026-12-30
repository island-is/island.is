import { Module } from '@nestjs/common'
import { SequelizeModule } from '@nestjs/sequelize'

import { SyslumennClientConfig } from '@island.is/clients/syslumenn'
import {
  ConfigModule,
  IdsClientConfig,
  XRoadConfig,
} from '@island.is/nest/config'
import { ProblemModule } from '@island.is/nest/problem'

import { SequelizeConfigService } from './sequelizeConfig.service'
import { ApplicationModule } from './modules/application/application.module'
import { SdfModule } from './modules/sdf/sdf.module'
import { DrivingLicenseBookClientConfig } from '@island.is/clients/driving-license-book'
import { NationalRegistryClientConfig } from '@island.is/clients/national-registry-v2'
import { NationalRegistryV3ApplicationsClientConfig } from '@island.is/clients/national-registry-v3-applications'
import { FeatureFlagConfig } from '@island.is/nest/feature-flags'
import { DrivingLicenseApiConfig } from '@island.is/clients/driving-license'
import { MunicipalitiesFinancialAidConfig } from '@island.is/clients/municipalities-financial-aid'
import { RvkFinancialAidConfig } from '@island.is/clients/rvk-financial-aid'
import { FishingLicenseClientConfig } from '@island.is/clients/fishing-license'
import { signingModuleConfig } from '@island.is/dokobit-signing'
import { ApplicationFilesConfig } from '@island.is/application/api/files'
import { FileStorageConfig } from '@island.is/file-storage'
import { CompanyRegistryConfig } from '@island.is/clients/rsk/company-registry'
import { PersonalTaxReturnConfig } from '@island.is/clients/rsk/personal-tax-return'
import { FinancialStatementsInaoClientConfig } from '@island.is/clients/financial-statements-inao'
import { PaymentModuleConfig } from '@island.is/application/api/payment'
import { ChargeFjsV2ClientConfig } from '@island.is/clients/charge-fjs-v2'
import { PassportsClientConfig } from '@island.is/clients/passports'
import { PaymentScheduleClientConfig } from '@island.is/clients/payment-schedule'
import { EhicClientConfig } from '@island.is/clients/ehic-client-v1'
import { JudicialAdministrationClientConfig } from '@island.is/clients/judicial-administration'
import { AuthPublicApiClientConfig } from '@island.is/clients/auth/public-api'
import { AlthingiOmbudsmanClientConfig } from '@island.is/clients/althingi-ombudsman'
import { DirectorateOfImmigrationClientConfig } from '@island.is/clients/directorate-of-immigration'
import { CarRecyclingClientConfig } from '@island.is/clients/car-recycling'
import { ArborgWorkpoinClientConfig } from '@island.is/clients/workpoint/arborg'
import {
  SocialInsuranceAdministrationClientConfig,
  SocialInsuranceAdministrationClientConfigV2,
} from '@island.is/clients/social-insurance-administration'
import { SignatureCollectionClientConfig } from '@island.is/clients/signature-collection'
import { InnaClientConfig } from '@island.is/clients/inna'
import { OfficialJournalOfIcelandClientConfig } from '@island.is/clients/official-journal-of-iceland'
import { OfficialJournalOfIcelandApplicationClientConfig } from '@island.is/clients/official-journal-of-iceland/application'
import { RegulationsClientConfig } from '@island.is/clients/regulations'
import { RegulationsAdminClientConfig } from '@island.is/clients/regulations-admin'
import { LegalGazetteClientConfig } from '@island.is/clients/legal-gazette'
import {
  HealthDirectorateClientConfig,
  HealthDirectorateVaccinationsClientConfig,
  HealthDirectorateHealthClientConfig,
} from '@island.is/clients/health-directorate'
import {
  AgriculturalUniversityOfIcelandCareerClientConfig,
  BifrostUniversityCareerClientConfig,
  HolarUniversityCareerClientConfig,
  IcelandUniversityOfTheArtsCareerClientConfig,
  UniversityOfAkureyriCareerClientConfig,
  UniversityOfIcelandCareerClientConfig,
} from '@island.is/clients/university-careers'
import { DataProtectionComplaintClientConfig } from '@island.is/clients/data-protection-complaint'
import { HealthInsuranceV2ClientConfig } from '@island.is/clients/icelandic-health-insurance/health-insurance'
import { VmstClientConfig } from '@island.is/clients/vmst'
import { RightsPortalClientConfig } from '@island.is/clients/icelandic-health-insurance/rights-portal'
import { SpeechTherapyClientConfig } from '@island.is/clients/icelandic-health-insurance/speech-therapy'
import { FriggClientConfig } from '@island.is/clients/mms/frigg'
import { smsModuleConfig } from '@island.is/nova-sms'
import { emailModuleConfig } from '@island.is/email-service'
import { sharedModuleConfig } from '@island.is/application/template-api-modules'
import { UserNotificationClientConfig } from '@island.is/clients/user-notification'
import { NationalRegistryV3ClientConfig } from '@island.is/clients/national-registry-v3'
import { SeminarsClientConfig } from '@island.is/clients/seminars-ver'
import { SecondarySchoolClientConfig } from '@island.is/clients/secondary-school'
import { WorkMachinesClientConfig } from '@island.is/clients/work-machines'
import { BankInfoClientConfig } from '@island.is/clients/fjs/bank-info'
import { PaymentsApiClientConfig } from '@island.is/clients/payments'
import { VmstUnemploymentClientConfig } from '@island.is/clients/vmst-unemployment'
import { HmsConfig } from '@island.is/clients/hms'
import { HmsRentalAgreementClientConfig } from '@island.is/clients/hms-rental-agreement'
import { HousingBenefitsConfig } from '@island.is/clients/hms-housing-benefits'
import { ExemptionForTransportationClientConfig } from '@island.is/clients/transport-authority/exemption-for-transportation'
import { ZendeskServiceConfig } from '@island.is/clients/zendesk'
import { TranslationModule } from './modules/translation/translation.module'
import { ContentfulTranslationConfig } from '@island.is/application/api/core'
import { CmsTranslationConfig } from '@island.is/cms-translations'
import { RecyclingFundClientConfig } from '@island.is/clients/recycling-fund'
import { DirectorateOfEqualityClientConfig } from '@island.is/clients/directorate-of-equality'
import { FjarskiptastofaSelfAssessmentClientConfig } from '@island.is/clients/fjarskiptastofa/self-assessment'
import { DistrictCommissionersClientConfig } from '@island.is/clients/district-commissioners'

@Module({
  imports: [
    SequelizeModule.forRootAsync({
      useClass: SequelizeConfigService,
    }),
    ApplicationModule,
    SdfModule,
    TranslationModule,
    ProblemModule,
    ConfigModule.forRoot({
      isGlobal: true,
      load: [
        IdsClientConfig,
        SyslumennClientConfig,
        XRoadConfig,
        DrivingLicenseApiConfig,
        DrivingLicenseBookClientConfig,
        NationalRegistryClientConfig,
        NationalRegistryV3ApplicationsClientConfig,
        FeatureFlagConfig,
        MunicipalitiesFinancialAidConfig,
        RvkFinancialAidConfig,
        FishingLicenseClientConfig,
        signingModuleConfig,
        ApplicationFilesConfig,
        FileStorageConfig,
        CompanyRegistryConfig,
        PersonalTaxReturnConfig,
        FinancialStatementsInaoClientConfig,
        PaymentModuleConfig,
        ChargeFjsV2ClientConfig,
        PassportsClientConfig,
        PaymentScheduleClientConfig,
        EhicClientConfig,
        JudicialAdministrationClientConfig,
        AuthPublicApiClientConfig,
        AlthingiOmbudsmanClientConfig,
        DirectorateOfImmigrationClientConfig,
        CarRecyclingClientConfig,
        ArborgWorkpoinClientConfig,
        SocialInsuranceAdministrationClientConfig,
        SocialInsuranceAdministrationClientConfigV2,
        SignatureCollectionClientConfig,
        InnaClientConfig,
        OfficialJournalOfIcelandClientConfig,
        OfficialJournalOfIcelandApplicationClientConfig,
        RegulationsClientConfig,
        RegulationsAdminClientConfig,
        LegalGazetteClientConfig,
        HealthDirectorateVaccinationsClientConfig,
        HealthDirectorateClientConfig,
        HealthDirectorateHealthClientConfig,
        AgriculturalUniversityOfIcelandCareerClientConfig,
        BifrostUniversityCareerClientConfig,
        UniversityOfAkureyriCareerClientConfig,
        UniversityOfIcelandCareerClientConfig,
        HolarUniversityCareerClientConfig,
        IcelandUniversityOfTheArtsCareerClientConfig,
        DataProtectionComplaintClientConfig,
        HealthInsuranceV2ClientConfig,
        VmstClientConfig,
        RightsPortalClientConfig,
        SpeechTherapyClientConfig,
        FriggClientConfig,
        smsModuleConfig,
        emailModuleConfig,
        sharedModuleConfig,
        UserNotificationClientConfig,
        NationalRegistryV3ClientConfig,
        SeminarsClientConfig,
        SecondarySchoolClientConfig,
        WorkMachinesClientConfig,
        BankInfoClientConfig,
        PaymentsApiClientConfig,
        VmstUnemploymentClientConfig,
        HmsConfig,
        HmsRentalAgreementClientConfig,
        HousingBenefitsConfig,
        ExemptionForTransportationClientConfig,
        ZendeskServiceConfig,
        RecyclingFundClientConfig,
        DirectorateOfEqualityClientConfig,
        FjarskiptastofaSelfAssessmentClientConfig,
        DistrictCommissionersClientConfig,
        CmsTranslationConfig,
        ContentfulTranslationConfig,
      ],
    }),
  ],
})
export class AppModule {}
