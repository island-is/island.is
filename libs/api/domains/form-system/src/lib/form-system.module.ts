import { FormSystemClientModule } from '@island.is/clients/form-system'
import { NationalRegistryV3ClientModule } from '@island.is/clients/national-registry-v3'
import { NationalRegistryV3ApplicationsClientModule } from '@island.is/clients/national-registry-v3-applications'
import { CompanyRegistryClientModule } from '@island.is/clients/rsk/company-registry'
import { CmsModule } from '@island.is/cms'
import { LoggingModule } from '@island.is/logging'
import { Module } from '@nestjs/common'
import { ApplicationsResolver } from './applications/applications.resolver'
import { ApplicationsService } from './applications/applications.service'
import { CertificationsResolver } from './certification/certification.resolver'
import { CertificationsService } from './certification/certification.service'
import { CompanyRegistryResolver } from './company/companyRegistry.resolver'
import { FieldsResolver } from './fields/fields.resolver'
import { FieldsService } from './fields/fields.service'
import { FilesResolver } from './files/files.resolver'
import { FilesService } from './files/files.service'
import { FormApplicantTypesResolver } from './formApplicantTypes/formApplicantTypes.resolver'
import { FormApplicantTypesService } from './formApplicantTypes/formApplicantTypes.service'
import { RegistrationParticipantsResolver } from './registrationSlots/registrationParticipants.resolver'
import { RegistrationParticipantsService } from './registrationSlots/registrationParticipants.service'
import { RegistrationSlotsResolver } from './registrationSlots/registrationSlots.resolver'
import { RegistrationSlotsService } from './registrationSlots/registrationSlots.service'
import { FormsResolver } from './forms/forms.resolver'
import { FormsService } from './forms/forms.service'
import { ListItemsResolver } from './listItems/listItems.resolver'
import { ListItemsService } from './listItems/listItems.service'
import { NationalRegistryResolver } from './nationalRegistry/nationalRegistry.resolver'
import { OrganizationPermissionsResolver } from './organizationPermissions/organizationPermissions.resolver'
import { OrganizationPermissionsService } from './organizationPermissions/organizationPermissions.service'
import { OrganizationsResolver } from './organizations/organizations.resolver'
import { OrganizationsService } from './organizations/organizations.service'
import { PaymentsResolver } from './payments/payments.resolver'
import { PaymentsService } from './payments/payments.service'
import { ScreensResolver } from './screens/screens.resolver'
import { ScreensService } from './screens/screens.service'
import { SectionsResolver } from './sections/sections.resolver'
import { SectionsService } from './sections/sections.service'
import { TranslationsResolver } from './translations/translations.resolver'
import { TranslationsService } from './translations/translations.service'
import { OrganizationDelegationsResolver } from './organizationDelegations/organizationDelegations.resolver'
import { OrganizationDelegationsService } from './organizationDelegations/organizationDelegations.service'
import { FormDelegationsResolver } from './formDelegations/formDelegations.resolver'
import { FormDelegationsService } from './formDelegations/formDelegations.service'

@Module({
  providers: [
    FormsService,
    FormsResolver,
    ApplicationsService,
    ApplicationsResolver,
    FieldsService,
    FieldsResolver,
    ListItemsService,
    ListItemsResolver,
    RegistrationSlotsService,
    RegistrationSlotsResolver,
    RegistrationParticipantsService,
    RegistrationParticipantsResolver,
    OrganizationsService,
    OrganizationsResolver,
    ScreensService,
    ScreensResolver,
    SectionsService,
    SectionsResolver,
    TranslationsResolver,
    TranslationsService,
    CertificationsResolver,
    CertificationsService,
    OrganizationPermissionsResolver,
    OrganizationPermissionsService,
    FormApplicantTypesResolver,
    FormApplicantTypesService,
    NationalRegistryResolver,
    CompanyRegistryResolver,
    FilesService,
    FilesResolver,
    PaymentsResolver,
    PaymentsService,
    OrganizationDelegationsResolver,
    OrganizationDelegationsService,
    FormDelegationsResolver,
    FormDelegationsService,
  ],
  exports: [],
  imports: [
    FormSystemClientModule,
    LoggingModule,
    CmsModule,
    NationalRegistryV3ClientModule,
    NationalRegistryV3ApplicationsClientModule,
    CompanyRegistryClientModule,
  ],
})
export class FormSystemModule {}
