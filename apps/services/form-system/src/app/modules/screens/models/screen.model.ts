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
import { Section } from '../../sections/models/section.model'
import { CreationOptional } from 'sequelize'
import { Field } from '../../fields/models/field.model'
import { LanguageType } from '../../../dataTypes/languageType.model'

@Table({ tableName: 'screen' })
export class Screen extends Model<Screen> {
  @Column({
    type: DataType.UUID,
    allowNull: false,
    primaryKey: true,
    defaultValue: DataType.UUIDV4,
  })
  id!: string

  @Column({
    type: DataType.STRING,
    allowNull: false,
    defaultValue: DataType.UUIDV4,
  })
  identifier!: string

  @Column({
    type: DataType.JSON,
    allowNull: false,
    defaultValue: () => new LanguageType(),
  })
  name!: LanguageType

  @CreatedAt
  created!: CreationOptional<Date>

  @UpdatedAt
  modified!: CreationOptional<Date>

  @Column({
    type: DataType.INTEGER,
    allowNull: false,
    defaultValue: 0,
  })
  displayOrder!: number

  @Column({
    type: DataType.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  })
  isCompleted!: boolean

  @Column({
    type: DataType.INTEGER,
    allowNull: false,
    defaultValue: 0,
  })
  multiMax!: number

  @Column({
    type: DataType.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  })
  isMulti!: boolean

  @Column({
    type: DataType.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  })
  shouldValidate!: boolean

  @Column({
    type: DataType.JSONB,
    allowNull: false,
    defaultValue: [],
    field: 'input_field_ids',
  })
  inputFieldIds!: string[]

  @HasMany(() => Field)
  fields!: Field[]

  @ForeignKey(() => Section)
  @Column({
    type: DataType.STRING,
    allowNull: false,
    field: 'section_id',
  })
  sectionId!: string
}
