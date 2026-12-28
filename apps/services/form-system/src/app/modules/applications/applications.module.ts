import { Module } from '@nestjs/common'
import { Application } from './models/application.model'
import { SequelizeModule } from '@nestjs/sequelize'
import { ApplicationsService } from './applications.service'
import { ApplicationsController } from './applications.controller'
import { AdminController } from './admin.controller'
import { Form } from '../forms/models/form.model'
import { ApplicationMapper } from './models/application.mapper'
import { Value } from './models/value.model'
import { Organization } from '../organizations/models/organization.model'
import { ServiceManager } from '../services/service.manager'
import { ZendeskService } from '../services/zendesk.service'
import { NotifyService } from '../services/notify.service'
import { ApplicationEvent } from './models/applicationEvent.model'
import { ValidationService } from '../services/validation.service'
import { Screen } from '../screens/models/screen.model'
import { Field } from '../fields/models/field.model'
import { Section } from '../sections/models/section.model'
import { FormCertificationType } from '../formCertificationTypes/models/formCertificationType.model'
import { OrganizationPermission } from '../organizationPermissions/models/organizationPermission.model'
import { ListItem } from '../listItems/models/listItem.model'
import { FileModule } from '../file/file.module'
import { ApplicationsXRoadController } from './applications.xroad.controller'
import { ApplicationsXRoadService } from './applications.xroad.service'
import { IdentityClientModule } from '@island.is/clients/identity'

import {
  ApplicationAdminSerializer,
  ApplicationStatisticsSerializer,
  InstitutionSerializer,
} from './tools/applicationAdmin.serializer'
import { ZendeskListService } from '../services/dataFromUrl/zendeskList.service'
import { DataFromUrlService } from '../services/dataFromUrl/dataFromUrl.service'
import { AuthService } from '../services/auth.service'
import { Payment } from '../payment/payment.model'
import { RegistrationParticipant } from '../registrationSlots/models/registrationParticipant.model'
import { RegistrationSlotsModule } from '../registrationSlots/registrationSlots.module'

@Module({
  imports: [
    SequelizeModule.forFeature([
      Application,
      ApplicationEvent,
      Form,
      Value,
      Organization,
      Screen,
      Field,
      Section,
      FormCertificationType,
      OrganizationPermission,
      ListItem,
      Payment,
      RegistrationParticipant,
    ]),
    IdentityClientModule,
    FileModule,
    RegistrationSlotsModule,
  ],
  controllers: [
    ApplicationsController,
    ApplicationsXRoadController,
    AdminController,
  ],
  providers: [
    ApplicationsService,
    ApplicationsXRoadService,
    ApplicationMapper,
    ServiceManager,
    ZendeskService,
    NotifyService,
    ZendeskListService,
    DataFromUrlService,
    AuthService,
    ValidationService,
    ApplicationAdminSerializer,
    InstitutionSerializer,
    ApplicationStatisticsSerializer,
  ],
  exports: [ApplicationsService],
})
export class ApplicationsModule {}
