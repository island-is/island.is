import { Module } from '@nestjs/common'
import { SequelizeModule } from '@nestjs/sequelize'
import { Field } from '../fields/models/field.model'
import { Form } from '../forms/models/form.model'
import { Screen } from '../screens/models/screen.model'
import { Section } from '../sections/models/section.model'
import { RegistrationSlotsController } from './registrationSlots.controller'
import { RegistrationSlotsService } from './registrationSlots.service'
import { RegistrationSlot } from './models/registrationSlot.model'
import { RegistrationParticipant } from './models/registrationParticipant.model'

@Module({
  imports: [
    SequelizeModule.forFeature([
      RegistrationSlot,
      RegistrationParticipant,
      Form,
      Section,
      Screen,
      Field,
    ]),
  ],
  controllers: [RegistrationSlotsController],
  providers: [RegistrationSlotsService],
  exports: [RegistrationSlotsService],
})
export class RegistrationSlotsModule {}
