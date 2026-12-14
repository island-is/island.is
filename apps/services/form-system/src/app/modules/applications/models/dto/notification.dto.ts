import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Expose, Type } from 'class-transformer'
import {
  IsArray,
  IsBoolean,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator'
import { ScreenDto } from '../../../screens/models/dto/screen.dto'
import { ApplicationJsonFieldDto } from './application.json.dto'

export class NotificationDto {
  @IsOptional()
  @IsString()
  @Expose()
  @ApiPropertyOptional({ type: String })
  fieldId?: string

  @IsString()
  @Type(() => String)
  @Expose()
  @ApiProperty()
  applicationId!: string

  @IsString()
  @Type(() => String)
  @Expose()
  @ApiProperty()
  nationalId!: string

  @IsString()
  @Type(() => String)
  @Expose()
  @ApiProperty()
  actorNationalId!: string

  @IsString()
  @Type(() => String)
  @Expose()
  @ApiProperty()
  organizationNationalId!: string

  @Type(() => String)
  @IsString()
  @Expose()
  @ApiProperty()
  slug!: string

  @Type(() => Boolean)
  @IsBoolean()
  @Expose()
  @ApiProperty()
  isTest!: boolean

  @Type(() => String)
  @IsString()
  @Expose()
  @ApiProperty()
  command!: string

  @Type(() => ScreenDto)
  @IsOptional()
  @Expose()
  @ValidateNested()
  @ApiPropertyOptional({ type: ScreenDto })
  screenDto?: ScreenDto

  @Type(() => ApplicationJsonFieldDto)
  @IsOptional()
  @Expose()
  @IsArray()
  @ValidateNested({ each: true })
  @ApiPropertyOptional({ type: [ApplicationJsonFieldDto] })
  fields?: ApplicationJsonFieldDto[]
}
