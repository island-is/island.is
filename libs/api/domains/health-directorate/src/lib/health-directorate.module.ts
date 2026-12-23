import { HealthDirectorateClientModule } from '@island.is/clients/health-directorate'
import { IdentityClientModule } from '@island.is/clients/identity'
import { CmsTranslationsModule } from '@island.is/cms-translations'
import { CibaClientModule } from '@island.is/auth/step-up'
import { IdsClientConfig, type ConfigType } from '@island.is/nest/config'
import { FeatureFlagModule } from '@island.is/nest/feature-flags'
import { Module } from '@nestjs/common'
import { HealthDirectorateService } from './health-directorate.service'
import { MedicineDelegationStepUpService } from './medicine-delegation-step-up.service'
import { MedicineDelegationStepUpConfig } from './medicineDelegationStepUp.config'
import {
  HealthConversationOrganizationResolver,
  HealthConversationsResolver,
} from './resolvers/healthConversations.resolver'
import { MedicineResolver } from './resolvers/medicine.resolver'
import { PatientDataResolver } from './resolvers/patientData.resolver'
import { BasicInformationResolver } from './resolvers/basicInformation.resolver'
import { CertificateResolver } from './resolvers/certificate.resolver'
import { PregnancyResolver } from './resolvers/pregnancy.resolver'
import { TreatmentsResolver } from './resolvers/treatments.resolver'

@Module({
  imports: [
    HealthDirectorateClientModule,
    IdentityClientModule,
    FeatureFlagModule,
    CmsTranslationsModule,
    CibaClientModule.register({
      inject: [IdsClientConfig.KEY, MedicineDelegationStepUpConfig.KEY],
      useFactory: (
        ids: ConfigType<typeof IdsClientConfig>,
        config: ConfigType<typeof MedicineDelegationStepUpConfig>,
      ) => ({
        // Unconfigured, e.g. when generating the schema, the client fails on use instead.
        ...(ids.isConfigured
          ? {
              issuer: ids.issuer,
              clientId: ids.clientId,
              clientSecret: ids.clientSecret,
            }
          : { issuer: '', clientId: '' }),
        scope: config.scope,
        requiredAcr: config.requiredAcr,
      }),
    }),
  ],
  providers: [
    HealthConversationsResolver,
    HealthConversationOrganizationResolver,
    MedicineResolver,
    PatientDataResolver,
    BasicInformationResolver,
    CertificateResolver,
    PregnancyResolver,
    TreatmentsResolver,
    HealthDirectorateService,
    MedicineDelegationStepUpService,
  ],
})
export class HealthDirectorateModule {}
