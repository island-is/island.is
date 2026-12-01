import { Module } from '@nestjs/common'

import { AuthModule } from '@island.is/auth-nest-tools'
import {
  DistrictCommissionersLicensesClientConfig,
  DistrictCommissionersLicensesClientModule,
} from '@island.is/clients/district-commissioners-licenses'
import {
  DirectorateOfEqualityClientConfig,
  DirectorateOfEqualityClientModule,
} from '@island.is/clients/directorate-of-equality'
import {
  DistrictCommissionersLicensesClientConfig,
  DistrictCommissionersLicensesClientModule,
} from '@island.is/clients/district-commissioners-licenses'
import {
  DocumentClientConfig,
  DocumentsClientModule,
} from '@island.is/clients/documents'
import {
  EstatesClientConfig,
  EstatesClientModule,
} from '@island.is/clients/estates'
import {
  FinanceClientConfig,
  FinanceClientModule,
} from '@island.is/clients/finance'
import {
  HealthDirectorateHealthClientConfig,
  HealthDirectorateHealthModule,
} from '@island.is/clients/health-directorate'
import {
  HmsRentalAgreementClientConfig,
  HmsRentalAgreementClientModule,
} from '@island.is/clients/hms-rental-agreement'
import {
  RightsPortalClientConfig,
  RightsPortalClientModule,
} from '@island.is/clients/icelandic-health-insurance/rights-portal'
import { MMSClientConfig, MMSClientModule } from '@island.is/clients/mms'
import {
  PrimarySchoolClientConfig,
  PrimarySchoolClientModule,
} from '@island.is/clients/mms/primary-school'
import {
  RegulationsClientConfig,
  RegulationsClientModule,
} from '@island.is/clients/regulations'
import {
  RegulationsAdminClientConfig,
  RegulationsAdminClientModule,
} from '@island.is/clients/regulations-admin'
import {
  RskKilometerFeeClientConfig,
  RskKilometerFeeClientModule,
} from '@island.is/clients/rsk/kilometer-fee'
import {
  AgriculturalUniversityOfIcelandCareerClientConfig,
  BifrostUniversityCareerClientConfig,
  HolarUniversityCareerClientConfig,
  IcelandUniversityOfTheArtsCareerClientConfig,
  UniversityCareersClientModule,
  UniversityOfAkureyriCareerClientConfig,
  UniversityOfIcelandCareerClientConfig,
} from '@island.is/clients/university-careers'
import {
  VehiclesClientConfig,
  VehiclesClientModule,
} from '@island.is/clients/vehicles'
import {
  VmstUnemploymentClientConfig,
  VmstUnemploymentClientModule,
} from '@island.is/clients/vmst-unemployment'
import {
  WorkMachinesClientConfig,
  WorkMachinesClientModule,
} from '@island.is/clients/work-machines'
import { AuditModule } from '@island.is/nest/audit'
import {
  ConfigModule,
  IdsClientConfig,
  XRoadConfig,
} from '@island.is/nest/config'
import {
  FeatureFlagConfig,
  FeatureFlagModule,
} from '@island.is/nest/feature-flags'
import { ProblemModule } from '@island.is/nest/problem'

import { environment } from '../environments'
import { DirectorateOfEqualityController } from './modules/directorate-of-equality/directorate-of-equality.controller'
import { DocumentController } from './modules/documents/document.controller'
import { EducationDocumentsConfig } from './modules/education-documents/education-document.config'
import { EducationController } from './modules/education-documents/education-document.controller'
import { EstatesDocumentsController } from './modules/estates-documents/estates-documents.controller'
import { FinanceDocumentController } from './modules/finance-documents/document.controller'
import { HealthConversationsAttachmentController } from './modules/health/conversations-attachment.controller'
import { HealthPaymentsOverviewController } from './modules/health/payment-overview-documents.controller'
import { DocumentsInfraController } from './modules/infra/documentsInfra.controller'
import { OccupationalLicensesController } from './modules/occupational-licenses/occupational-license.controller'
import { RegulationDocumentsController } from './modules/regulation-documents/regulation-documents.controller'
import { RentalAgreementsController } from './modules/rental-agreements/rental-agreements.controller'
import { VehicleController } from './modules/vehicles-documents/vehicle-document.controller'
import { VmstAttachmentController } from './modules/vmst-attachments/vmst-attachment.controller'
import { WorkMachinesController } from './modules/work-machines-documents/work-machines-documents.controller'
@Module({
  controllers: [
    DocumentController,
    DocumentsInfraController,
    FinanceDocumentController,
    VehicleController,
    EducationController,
    HealthPaymentsOverviewController,
    HealthConversationsAttachmentController,
    RegulationDocumentsController,
    WorkMachinesController,
    OccupationalLicensesController,
    RentalAgreementsController,
    VmstAttachmentController,
    EstatesDocumentsController,
    DirectorateOfEqualityController,
  ],
  imports: [
    AuditModule.forRoot(environment.audit),
    AuthModule.register(environment.auth),
    DocumentsClientModule,
    FinanceClientModule,
    VehiclesClientModule,
    RskKilometerFeeClientModule,
    RegulationsAdminClientModule,
    RegulationsClientModule,
    WorkMachinesClientModule,
    DistrictCommissionersLicensesClientModule,
    UniversityCareersClientModule,
    MMSClientModule,
    RightsPortalClientModule,
    HealthDirectorateHealthModule,
    FeatureFlagModule,
    ProblemModule,
    HmsRentalAgreementClientModule,
    PrimarySchoolClientModule,
    VmstUnemploymentClientModule,
    EstatesClientModule,
    DirectorateOfEqualityClientModule,
    ConfigModule.forRoot({
      isGlobal: true,
      load: [
        FinanceClientConfig,
        IdsClientConfig,
        XRoadConfig,
        VehiclesClientConfig,
        RskKilometerFeeClientConfig,
        UniversityOfIcelandCareerClientConfig,
        AgriculturalUniversityOfIcelandCareerClientConfig,
        UniversityOfAkureyriCareerClientConfig,
        HolarUniversityCareerClientConfig,
        BifrostUniversityCareerClientConfig,
        IcelandUniversityOfTheArtsCareerClientConfig,
        RegulationsAdminClientConfig,
        RegulationsClientConfig,
        WorkMachinesClientConfig,
        MMSClientConfig,
        DistrictCommissionersLicensesClientConfig,
        RightsPortalClientConfig,
        HealthDirectorateHealthClientConfig,
        DocumentClientConfig,
        FeatureFlagConfig,
        HmsRentalAgreementClientConfig,
        PrimarySchoolClientConfig,
        VmstUnemploymentClientConfig,
        EducationDocumentsConfig,
        EstatesClientConfig,
        DirectorateOfEqualityClientConfig,
      ],
    }),
  ],
})
export class AppModule {}
