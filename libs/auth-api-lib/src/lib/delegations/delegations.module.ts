import { Module } from '@nestjs/common'
import { SequelizeModule } from '@nestjs/sequelize'

import { CibaClientModule } from '@island.is/auth/step-up'
import { RskRelationshipsClientModule } from '@island.is/clients-rsk-relationships'
import { NationalRegistryClientModule } from '@island.is/clients/national-registry-v2'
import { NationalRegistryV3ClientModule } from '@island.is/clients/national-registry-v3'
import { CompanyRegistryClientModule } from '@island.is/clients/rsk/company-registry'
import { SyslumennClientModule } from '@island.is/clients/syslumenn'
import { ZendeskModule } from '@island.is/clients/zendesk'
import type { ConfigType } from '@island.is/nest/config'
import { FeatureFlagModule } from '@island.is/nest/feature-flags'

import { ClientAllowedScope } from '../clients/models/client-allowed-scope.model'
import { Client } from '../clients/models/client.model'
import { PersonalRepresentativeModule } from '../personal-representative/personal-representative.module'
import { ApiScopeDelegationType } from '../resources/models/api-scope-delegation-type.model'
import { ApiScopeUserAccess } from '../resources/models/api-scope-user-access.model'
import { ApiScope } from '../resources/models/api-scope.model'
import { IdentityResource } from '../resources/models/identity-resource.model'
import { ResourcesModule } from '../resources/resources.module'
import { UserIdentitiesModule } from '../user-identities/user-identities.module'
import { UserSystemNotificationModule } from '../user-notification'
import { DelegationAdminCustomService } from './admin/delegation-admin-custom.service'
import { DelegationIndexLookupService } from './admin/delegation-index-lookup.service'
import { DelegationOverviewService } from './admin/delegation-overview.service'
import { AliveStatusService } from './alive-status.service'
import { DelegationConfig } from './DelegationConfig'
import { DelegationProviderService } from './delegation-provider.service'
import { DelegationScopeService } from './delegation-scope.service'
import { DelegationExpiryNotificationService } from './delegation-expiry-notification.service'
import { IncomingDelegationsCompanyService } from './delegations-incoming-company.service'
import { DelegationsIncomingCustomService } from './delegations-incoming-custom.service'
import { DelegationsIncomingRepresentativeService } from './delegations-incoming-representative.service'
import { DelegationsIncomingWardService } from './delegations-incoming-ward.service'
import { DelegationsIncomingService } from './delegations-incoming.service'
import { DelegationsIndexService } from './delegations-index.service'
import { DelegationsOutgoingService } from './delegations-outgoing.service'
import { DelegationRequestService } from './delegation-request.service'
import { DelegationPreferenceService } from './delegation-preference.service'
import { DelegationPreference } from './models/delegation-preference.model'
import { DelegationsService } from './delegations.service'
import { DelegationDelegationType } from './models/delegation-delegation-type.model'
import { DelegationRequest } from './models/delegation-request.model'
import { DelegationRequestDelegation } from './models/delegation-request-delegation.model'
import { DelegationRequestConfirmation } from './models/delegation-request-confirmation.model'
import { DelegationRequestScope } from './models/delegation-request-scope.model'
import { DelegationIndexMeta } from './models/delegation-index-meta.model'
import { DelegationIndex } from './models/delegation-index.model'
import { DelegationProviderModel } from './models/delegation-provider.model'
import { DelegationScope } from './models/delegation-scope.model'
import { DelegationTypeModel } from './models/delegation-type.model'
import { DelegationConfirmationService } from '../delegation-confirmation/delegation-confirmation.service'
import { DelegationConfirmation } from '../delegation-confirmation/models/delegation-confirmation.model'
import { Domain } from '../resources/models/domain.model'
import { Delegation } from './models/delegation.model'
import { NamesService } from './names.service'
import { NationalRegistryV3FeatureService } from './national-registry-v3-feature.service'

@Module({
  imports: [
    CibaClientModule.register({
      inject: [DelegationConfig.KEY],
      useFactory: (config: ConfigType<typeof DelegationConfig>) => ({
        issuer: config.confirmationCibaIssuerUrl,
        clientId: config.confirmationCibaClientId,
        clientSecret: config.confirmationCibaClientSecret,
        scope: config.confirmationCibaScope,
        requiredAcr: config.confirmationRequiredAcr,
      }),
    }),
    ResourcesModule,
    PersonalRepresentativeModule,
    NationalRegistryClientModule,
    NationalRegistryV3ClientModule,
    RskRelationshipsClientModule,
    CompanyRegistryClientModule,
    ZendeskModule,
    UserIdentitiesModule,
    FeatureFlagModule,
    SequelizeModule.forFeature([
      ApiScope,
      ApiScopeDelegationType,
      IdentityResource,
      Delegation,
      DelegationScope,
      DelegationIndex,
      DelegationIndexMeta,
      Client,
      ClientAllowedScope,
      ApiScopeUserAccess,
      DelegationTypeModel,
      DelegationProviderModel,
      DelegationDelegationType,
      DelegationRequest,
      DelegationRequestScope,
      DelegationRequestDelegation,
      DelegationRequestConfirmation,
      DelegationConfirmation,
      Domain,
      DelegationPreference,
    ]),
    UserSystemNotificationModule,
    SyslumennClientModule,
  ],
  providers: [
    DelegationsService,
    DelegationPreferenceService,
    DelegationsOutgoingService,
    DelegationRequestService,
    DelegationsIncomingService,
    DelegationScopeService,
    NamesService,
    DelegationsIncomingWardService,
    IncomingDelegationsCompanyService,
    DelegationsIncomingCustomService,
    DelegationsIncomingRepresentativeService,
    DelegationsIndexService,
    DelegationProviderService,
    DelegationAdminCustomService,
    DelegationOverviewService,
    DelegationIndexLookupService,
    AliveStatusService,
    NationalRegistryV3FeatureService,
    DelegationConfirmationService,
    DelegationExpiryNotificationService,
  ],
  exports: [
    DelegationsService,
    DelegationPreferenceService,
    DelegationsOutgoingService,
    DelegationRequestService,
    DelegationsIncomingService,
    DelegationScopeService,
    DelegationsIndexService,
    DelegationProviderService,
    DelegationAdminCustomService,
    DelegationConfirmationService,
    CibaClientModule,
    DelegationOverviewService,
    DelegationExpiryNotificationService,
  ],
})
export class DelegationsModule {}
