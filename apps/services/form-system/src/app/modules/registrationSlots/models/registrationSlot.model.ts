import { CreationOptional } from 'sequelize'
import {
  Column,
  CreatedAt,
  DataType,
  ForeignKey,
  HasMany,
  Model,
  Table,
  UpdatedAt,
} from 'sequelize-typescript'
import { Field } from '../../fields/models/field.model'
import { RegistrationParticipant } from './registrationParticipant.model'

@Table({ tableName: 'registration_slot' })
export class RegistrationSlot extends Model<RegistrationSlot> {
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
    defaultValue: '',
    field: 'instance_id',
  })
  instanceId!: string

  @Column({
    type: DataType.DATE,
    allowNull: true,
    field: 'start_date',
  })
  startDate?: Date | null

  @Column({
    type: DataType.DATE,
    allowNull: true,
    field: 'end_date',
  })
  endDate?: Date | null

  @Column({
    type: DataType.STRING,
    allowNull: false,
    defaultValue: '',
  })
  location!: string

  @Column({
    type: DataType.INTEGER,
    allowNull: true,
    field: 'max_participants',
  })
  maxParticipants?: number | null

  @Column({
    type: DataType.INTEGER,
    allowNull: false,
    defaultValue: 1,
    field: 'max_participants_per_registration',
  })
  maxParticipantsPerRegistration!: number

  @Column({
    type: DataType.BOOLEAN,
    allowNull: false,
    defaultValue: false,
    field: 'allow_waiting_list',
  })
  allowWaitingList!: boolean

  @ForeignKey(() => Field)
  @Column({
    type: DataType.STRING,
    allowNull: false,
    field: 'field_id',
  })
  fieldId!: string

  @HasMany(() => RegistrationParticipant)
  participants?: RegistrationParticipant[]
}
