import { Module } from '@nestjs/common'
import { SequelizeModule } from '@nestjs/sequelize'
import { Application } from '../applications/models/application.model'
import { Field } from '../fields/models/field.model'
import { Form } from '../forms/models/form.model'
import { Screen } from '../screens/models/screen.model'
import { Section } from '../sections/models/section.model'
import { RegistrationParticipantsController } from './registrationParticipants.controller'
import { RegistrationParticipantsService } from './registrationParticipants.service'
import { RegistrationSlotsController } from './registrationSlots.controller'
import { RegistrationSlotsService } from './registrationSlots.service'
import { RegistrationParticipant } from './models/registrationParticipant.model'
import { RegistrationSlot } from './models/registrationSlot.model'

@Module({
  imports: [
    SequelizeModule.forFeature([
      RegistrationSlot,
      RegistrationParticipant,
      Application,
      Form,
      Section,
      Screen,
      Field,
    ]),
  ],
  controllers: [
    RegistrationSlotsController,
    RegistrationParticipantsController,
  ],
  providers: [RegistrationSlotsService, RegistrationParticipantsService],
  exports: [RegistrationSlotsService, RegistrationParticipantsService],
})
export class RegistrationSlotsModule {}
