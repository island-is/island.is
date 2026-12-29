import { Field, Int, ObjectType } from '@nestjs/graphql'
import { RegistrationSlot } from './registrationSlot.model'

@ObjectType('FormSystemRegistrationParticipantContactInfo')
export class RegistrationParticipantContactInfo {
  @Field(() => String, { nullable: true })
  email?: string | null

  @Field(() => String, { nullable: true })
  phone?: string | null
}

@ObjectType('FormSystemRegistrationParticipant')
export class RegistrationParticipant {
  @Field(() => String)
  id!: string

  @Field(() => String)
  instanceId!: string

  @Field(() => String, { nullable: true })
  nationalId?: string | null

  @Field(() => String)
  name!: string

  @Field(() => RegistrationParticipantContactInfo, { nullable: true })
  contactInfo?: RegistrationParticipantContactInfo | null

  @Field(() => String)
  status!: string

  @Field(() => Int, { nullable: true })
  position?: number | null

  @Field(() => Date)
  reservedAt!: Date

  @Field(() => Boolean, { nullable: true })
  onWaitingList?: boolean
}

@ObjectType('FormSystemRegistrationSlotAvailability')
export class RegistrationSlotAvailability extends RegistrationSlot {
  @Field(() => Int, { nullable: true })
  availableSeats?: number | null

  @Field(() => Int)
  maxSelectable!: number
}

@ObjectType('FormSystemRegistrationStatus')
export class RegistrationStatus {
  @Field(() => String)
  fieldId!: string

  @Field(() => [RegistrationSlotAvailability])
  slots!: RegistrationSlotAvailability[]

  @Field(() => String, { nullable: true })
  selectedSlotId?: string | null

  @Field(() => Boolean)
  reservationExpired!: boolean

  @Field(() => [RegistrationParticipant])
  participants!: RegistrationParticipant[]
}
