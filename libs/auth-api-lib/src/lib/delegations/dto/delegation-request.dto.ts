import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator'

import { DelegationRequestError } from '../constants/delegation-request-errors'
import { DelegationRequestKind } from '../types/delegationRequestKind'
import { DelegationRequestStatus } from '../types/delegationRequestStatus'
import { UpdateDelegationScopeDTO } from './delegation-scope.dto'
import { PendingConfirmationDTO } from '../../delegation-confirmation/dto/delegation-confirmation.dto'

export class DelegationRequestScopeDTO {
  @IsString()
  @ApiProperty()
  scopeName!: string

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ nullable: true, type: String })
  displayName?: string | null

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ nullable: true, type: String })
  domainName?: string | null

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ nullable: true, type: String })
  domainDisplayName?: string | null

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ nullable: true, type: String })
  domainNationalId?: string | null

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ nullable: true, type: String })
  description?: string | null

  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional({ nullable: true, type: Boolean })
  allowsWrite?: boolean | null

  @IsBoolean()
  @ApiProperty({
    description:
      'Whether granting the scope requires the grantor to confirm with electronic ID.',
  })
  requiresConfirmation!: boolean

  @IsOptional()
  @IsDateString()
  @ApiPropertyOptional({ nullable: true, type: Date })
  validTo?: Date | null

  @IsOptional()
  @IsDateString()
  @ApiPropertyOptional({
    nullable: true,
    type: Date,
    description:
      'For an extension: when the scope ran out at the time of the request.',
  })
  previousValidTo?: Date | null
}

export class RequestDelegationScopeDTO {
  @IsString()
  @ApiProperty()
  scopeName!: string

  @IsOptional()
  @IsDateString()
  @ApiPropertyOptional({ nullable: true, type: Date })
  validTo?: Date | null
}

export class CreateDelegationRequestDTO {
  @IsString()
  @Matches(/^\d{10}$/)
  @ApiProperty({
    description:
      'National id of the prospective grantor (an individual, or a company whose procuration holders decide).',
  })
  toGranterNationalId!: string

  // Shown to the grantor in a notification, so nothing that reads as a link or address.
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  @Matches(/^[^.:/\\@<>]+$/)
  @ApiProperty({ description: "The requester's relationship to the grantor." })
  relationship!: string

  @IsString()
  @MinLength(1)
  @MaxLength(1024)
  @ApiProperty({ description: 'The reason/purpose for the request.' })
  reason!: string

  @ApiProperty({ type: [RequestDelegationScopeDTO] })
  @Type(() => RequestDelegationScopeDTO)
  @ValidateNested({ each: true })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(100)
  scopes!: RequestDelegationScopeDTO[]
}

export class CreateDelegationExtensionRequestDTO {
  @IsString()
  @Matches(/^\d{10}$/)
  @ApiProperty({
    description: 'National id of the grantor of the delegation to extend.',
  })
  toGranterNationalId!: string

  @IsOptional()
  @IsString()
  @MaxLength(1024)
  @ApiPropertyOptional({
    nullable: true,
    type: String,
    description: 'Why the requester still needs the delegation.',
  })
  reason?: string | null

  @ApiProperty({
    type: [RequestDelegationScopeDTO],
    description:
      'Expiring or recently expired scopes to extend. A scope without validTo asks for one year from today.',
  })
  @Type(() => RequestDelegationScopeDTO)
  @ValidateNested({ each: true })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(100)
  scopes!: RequestDelegationScopeDTO[]
}

export class ApproveDelegationRequestDTO {
  @ApiProperty({
    type: [UpdateDelegationScopeDTO],
    description:
      'Scopes to grant: a subset of the requested scopes that the current user can grant.',
  })
  @Type(() => UpdateDelegationScopeDTO)
  @ValidateNested({ each: true })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(100)
  scopes!: UpdateDelegationScopeDTO[]
}

export class DelegationRequestEligibilityDTO {
  @IsBoolean()
  @ApiProperty()
  canRequest!: boolean

  @IsOptional()
  @IsEnum(DelegationRequestError)
  @ApiPropertyOptional({
    enum: DelegationRequestError,
    enumName: 'DelegationRequestError',
    description: 'The first limit that stops a new request.',
  })
  reason?: DelegationRequestError
}

export class DelegationRequestDTO {
  @IsString()
  @ApiProperty()
  id!: string

  @IsString()
  @ApiProperty()
  fromNationalId!: string

  @IsString()
  @ApiProperty()
  toNationalId!: string

  @IsEnum(DelegationRequestKind)
  @ApiProperty({
    enum: DelegationRequestKind,
    enumName: 'DelegationRequestKind',
  })
  kind!: DelegationRequestKind

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({
    nullable: true,
    type: String,
    description: 'Empty for an extension.',
  })
  relationship?: string | null

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ nullable: true, type: String })
  reason?: string | null

  @IsEnum(DelegationRequestStatus)
  @ApiProperty({
    enum: DelegationRequestStatus,
    enumName: 'DelegationRequestStatus',
  })
  status!: DelegationRequestStatus

  @IsString()
  @ApiProperty()
  createdByNationalId!: string

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ nullable: true, type: String })
  resolvedByNationalId?: string | null

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ nullable: true, type: String })
  resolvedDelegationId?: string | null

  @IsDateString()
  @ApiProperty({ type: Date })
  expiresAt!: Date

  @IsOptional()
  @IsDateString()
  @ApiPropertyOptional({ nullable: true, type: Date })
  createdAt?: Date | null

  @IsOptional()
  @IsDateString()
  @ApiPropertyOptional({
    nullable: true,
    type: Date,
    description: 'When the request stopped being pending.',
  })
  resolvedAt?: Date | null

  @ApiPropertyOptional({ type: [DelegationRequestScopeDTO] })
  @IsArray()
  scopes?: DelegationRequestScopeDTO[]

  @IsBoolean()
  @ApiProperty({
    description:
      'Approved by the grantor, but waiting for them to confirm sensitive scopes with electronic ID.',
  })
  awaitingConfirmation!: boolean

  @ApiPropertyOptional({
    type: [PendingConfirmationDTO],
    description:
      'Set when approving held sensitive scopes: the step-up the grantor must complete.',
  })
  pendingConfirmations?: PendingConfirmationDTO[]
}
