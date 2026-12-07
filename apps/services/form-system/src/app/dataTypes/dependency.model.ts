import { isApplicantDependencyParent } from '@island.is/form-system/shared'
import { ApiProperty } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import {
  IsArray,
  IsBoolean,
  IsNotEmpty,
  IsUUID,
  ValidateIf,
} from 'class-validator'
import { UUIDV4 } from 'sequelize'

export class Dependency {
  @ValidateIf(
    (dependency: Dependency) =>
      !isApplicantDependencyParent(dependency.parentProp),
  )
  @IsNotEmpty()
  @IsUUID()
  @Type(() => UUIDV4)
  @ApiProperty({ type: String })
  parentProp!: string

  @IsNotEmpty()
  @IsArray()
  @IsUUID(undefined, { each: true })
  @Type(() => UUIDV4)
  @ApiProperty({ type: [String] })
  childProps!: string[]

  @IsNotEmpty()
  @IsBoolean()
  @Type(() => Boolean)
  @ApiProperty({ type: Boolean })
  isSelected!: boolean
}
