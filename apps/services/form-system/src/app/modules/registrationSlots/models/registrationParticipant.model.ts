import { CreationOptional } from 'sequelize'
import {
  BelongsTo,
  Column,
  CreatedAt,
  DataType,
  ForeignKey,
  Model,
  Table,
  UpdatedAt,
} from 'sequelize-typescript'
import { RegistrationParticipantStatus } from '@island.is/form-system/shared'
import { Application } from '../../applications/models/application.model'
import { RegistrationSlot } from './registrationSlot.model'

export interface RegistrationParticipantContactInfo {
  email?: string
  phone?: string
  [key: string]: unknown
}

@Table({ tableName: 'registration_participant' })
export class RegistrationParticipant extends Model<RegistrationParticipant> {
  @Column({
    type: DataType.UUID,
    allowNull: false,
    primaryKey: true,
    defaultValue: DataType.UUIDV4,
  })
  id!: string

  @CreatedAt
  created!: CreationOptional<Date>

  @UpdatedAt
  modified!: CreationOptional<Date>

  @Column({
    type: DataType.STRING,
    allowNull: false,
    field: 'national_id',
  })
  nationalId!: string

  @Column({
    type: DataType.STRING,
    allowNull: false,
    defaultValue: '',
  })
  name!: string

  @Column({
    type: DataType.JSONB,
    allowNull: true,
    field: 'contact_info',
  })
  contactInfo?: RegistrationParticipantContactInfo | null

  @Column({
    type: DataType.STRING,
    allowNull: false,
    defaultValue: RegistrationParticipantStatus.RESERVED,
    validate: { isIn: [Object.values(RegistrationParticipantStatus)] },
  })
  status!: RegistrationParticipantStatus

  @Column({
    type: DataType.INTEGER,
    allowNull: true,
  })
  position?: number | null

  @ForeignKey(() => RegistrationSlot)
  @Column({
    type: DataType.UUID,
    allowNull: false,
    field: 'registration_slot_id',
  })
  registrationSlotId!: string

  @BelongsTo(() => RegistrationSlot, 'registrationSlotId')
  registrationSlot?: RegistrationSlot

  @ForeignKey(() => Application)
  @Column({
    type: DataType.UUID,
    allowNull: false,
    field: 'application_id',
  })
  applicationId!: string

  @BelongsTo(() => Application, 'applicationId')
  application?: Application
}
