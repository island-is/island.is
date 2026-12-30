import { PageInfoDto, PaginationDto } from '@island.is/nest/pagination'

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import {
  IsString,
  IsInt,
  IsDate,
  IsArray,
  ValidateNested,
  IsOptional,
  IsUUID,
  IsBoolean,
  IsIn,
  IsEnum,
  ArrayMaxSize,
} from 'class-validator'
import { Type } from 'class-transformer'
import type { Locale } from '@island.is/shared/types'
import {
  HNIPP_TEMPLATE_PRIORITY_TYPES,
  HNIPP_TEMPLATE_SOURCE_TYPES,
} from './hnippTemplate.response'
import type {
  HnippTemplatePriorityType,
  HnippTemplateSourceType,
} from './hnippTemplate.response'

export class ExtendedPaginationDto extends PaginationDto {
  @IsOptional()
  @ApiPropertyOptional({
    description: 'locale',
    type: 'string',
  })
  @IsString()
  locale!: Locale
}

export enum NotificationListFilter {
  /** Unread notifications with priority type Actionable */
  ACTIONABLE_UNREAD = 'ACTIONABLE_UNREAD',
  /** Everything else, including notifications without a stored priority type */
  EXCLUDE_ACTIONABLE_UNREAD = 'EXCLUDE_ACTIONABLE_UNREAD',
}

export class MeNotificationsQueryDto extends ExtendedPaginationDto {
  @IsOptional()
  @IsEnum(NotificationListFilter)
  @ApiPropertyOptional({
    enum: NotificationListFilter,
    enumName: 'NotificationListFilter',
    description:
      'Restricts the list to unread Actionable notifications, or to everything else. ' +
      'Notifications without a stored priority type count as not Actionable. ' +
      'Omit to list all notifications.',
  })
  filter?: NotificationListFilter
}

class ArgItem {
  @ApiProperty({ example: 'key1' })
  @IsString()
  key!: string

  @ApiProperty({ example: 'value1' })
  @IsString()
  value!: string
}

export class NotificationDto {
  @ApiProperty({ example: 123 })
  @IsInt()
  id!: number

  @ApiProperty({ example: 'uuid-message-id' })
  @IsString()
  @IsUUID()
  messageId!: string

  @ApiProperty({ example: '1234567890' })
  @IsString()
  recipient!: string

  @ApiProperty({ example: 'HNIPP.ORG.CONTEXT' })
  @IsString()
  templateId!: string

  @ApiProperty({ type: [ArgItem], example: [{ key: 'key1', value: 'value1' }] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ArgItem)
  args!: ArgItem[]

  @ApiProperty({ example: new Date().toISOString() })
  @IsDate()
  created!: Date

  @ApiProperty({ example: new Date().toISOString() })
  @IsDate()
  updated!: Date

  @ApiProperty({ example: false })
  @IsBoolean()
  read!: boolean

  @ApiProperty({ example: false })
  @IsBoolean()
  seen!: boolean
}

export class RenderedNotificationDto {
  @ApiProperty({ example: 123 })
  @IsInt()
  id!: number

  @ApiProperty({ example: 'message-uuid' })
  @IsString()
  @IsUUID()
  messageId!: string

  @ApiProperty({ example: '1234567890' })
  @IsString()
  senderId!: string

  @ApiProperty({ example: 'Catchy notification title' })
  @IsString()
  title!: string

  @ApiProperty({ example: 'Compelling nofication body' })
  @IsString()
  externalBody!: string

  @ApiPropertyOptional({ example: 'Extra body text for further viewing' })
  @IsString()
  @IsOptional()
  internalBody?: string

  @ApiPropertyOptional({ example: 'https://island.is/minarsidur/postholf' })
  @IsString()
  @IsOptional()
  clickActionUrl?: string

  @ApiProperty({ example: '@island.is/documents' })
  @IsString()
  scope!: string

  @ApiProperty({ example: new Date().toISOString() })
  @IsDate()
  created!: Date

  @ApiProperty({ example: new Date().toISOString() })
  @IsDate()
  updated!: Date

  @ApiProperty({ example: false })
  @IsBoolean()
  read!: boolean

  @ApiProperty({ example: false })
  @IsBoolean()
  seen!: boolean

  @ApiProperty({
    example: true,
    description:
      "False only when the recipient's preferences suppressed the notification: they only want actionable notifications and it was neither actionable nor urgent, or they blocked the sender's category and it was not urgent. " +
      'True otherwise, so it does not guarantee that anything was delivered: it stays true when push and email are turned off or the recipient has no profile. ' +
      'It describes push, email and opt-in SMS: SMS for templates with smsDelivery ALWAYS bypasses these preferences, while smsDelivery OPT_IN SMS is subject to the same suppression. ' +
      'Intended for metrics.',
  })
  @IsBoolean()
  wasSent!: boolean

  @ApiPropertyOptional({
    enum: HNIPP_TEMPLATE_PRIORITY_TYPES,
    example: 'Actionable',
  })
  @IsOptional()
  @IsIn(HNIPP_TEMPLATE_PRIORITY_TYPES)
  priorityType?: HnippTemplatePriorityType

  @ApiProperty({
    enum: HNIPP_TEMPLATE_SOURCE_TYPES,
    example: 'General',
  })
  @IsIn(HNIPP_TEMPLATE_SOURCE_TYPES)
  sourceType!: HnippTemplateSourceType

  @ApiPropertyOptional({
    type: Date,
    nullable: true,
    example: '2026-12-01T16:00:00.000Z',
    description:
      'Deadline related to the notification, for display only. Returned in UTC; display in Icelandic time (Atlantic/Reykjavik, UTC+0 all year).',
  })
  @IsOptional()
  @IsDate()
  deadline?: Date | null

  @ApiProperty({
    example: 'heilbrigdismal',
    description: 'Category key, null for the default category (almennt)',
    nullable: true,
    type: String,
  })
  @IsOptional()
  @IsString()
  category!: string | null

  @ApiProperty({
    example: 'Heilbrigðismál',
    description:
      'Category label from the template, localized to the requested locale',
  })
  @IsString()
  categoryLabel!: string
}

export class Message {
  @ApiProperty({ example: 'Notification Title' })
  @IsString()
  title!: string

  @ApiProperty({ example: 'Notification body text' })
  @IsString()
  externalBody!: string

  @ApiPropertyOptional({ example: 'Some data copy' })
  @IsOptional()
  @IsString()
  internalBody?: string
}

export class PaginatedNotificationDto {
  @ApiProperty({ example: 100 })
  @IsInt()
  totalCount!: number

  @ApiProperty({
    type: [RenderedNotificationDto],
    example: [
      {
        /* ... */
      },
    ],
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RenderedNotificationDto)
  data!: RenderedNotificationDto[]

  @ApiProperty({
    example: {
      /* ... */
    },
  })
  @ValidateNested()
  @Type(() => PageInfoDto)
  pageInfo!: PageInfoDto
}

export class UpdateNotificationDto {
  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  read?: boolean

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  seen?: boolean
}

export class UnreadNotificationsCountDto {
  @ApiProperty({ example: 42 })
  @IsInt()
  unreadCount!: number
}

export class UnseenNotificationsCountDto {
  @ApiProperty({ example: 42 })
  @IsInt()
  unseenCount!: number
}

export class NotificationCategoryLabelDto {
  @ApiProperty({ example: 'Heilbrigðismál' })
  @IsString()
  is!: string

  @ApiPropertyOptional({ example: 'Health' })
  @IsOptional()
  @IsString()
  en?: string
}

export class NotificationCategoryDto {
  @ApiProperty({
    example: '1234567890',
    description: 'National id of the notification sender',
  })
  @IsString()
  senderId!: string

  @ApiProperty({
    example: 'heilbrigdismal',
    description:
      "Slugified Icelandic category label, 'almennt' for notifications without a category",
  })
  @IsString()
  category!: string

  @ApiProperty({ type: NotificationCategoryLabelDto })
  @ValidateNested()
  @Type(() => NotificationCategoryLabelDto)
  categoryLabel!: NotificationCategoryLabelDto
}

export class NotificationCategoriesDto {
  @ApiProperty({
    type: [NotificationCategoryDto],
    description:
      'Distinct sender categories of notifications the current user has received',
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => NotificationCategoryDto)
  categories!: NotificationCategoryDto[]
}

export const MAX_ACTOR_CATEGORIES_PRINCIPALS = 100

export class FindActorCategoriesBulkDto {
  @ApiProperty({
    type: [String],
    example: ['1234567890'],
    description: 'National ids of the users that granted the delegations',
  })
  @IsArray()
  @ArrayMaxSize(MAX_ACTOR_CATEGORIES_PRINCIPALS)
  @IsString({ each: true })
  fromNationalIds!: string[]
}

export class ActorCategoriesDto extends NotificationCategoriesDto {
  @ApiProperty({
    example: '1234567890',
    description: 'National id of the user that granted the delegation',
  })
  @IsString()
  fromNationalId!: string
}

export class ActorCategoriesBulkDto {
  @ApiProperty({
    type: [ActorCategoriesDto],
    description:
      'Categories received as a delegate, one entry per requested principal',
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ActorCategoriesDto)
  principals!: ActorCategoriesDto[]
}

export class ActorNotificationDto {
  @ApiProperty({ example: 123 })
  @IsInt()
  id!: number

  @ApiProperty({ example: 'uuid-message-id' })
  @IsString()
  @IsUUID()
  messageId!: string

  @ApiProperty({ example: 'uuid-root-message-id' })
  @IsString()
  @IsUUID()
  rootMessageId!: string

  @ApiProperty({ example: 456 })
  @IsInt()
  userNotificationId!: number

  @ApiProperty({ example: '1234567890' })
  @IsString()
  recipient!: string

  @ApiProperty({ example: '0987654321' })
  @IsString()
  onBehalfOfNationalId!: string

  @ApiProperty({ example: '@island.is/documents' })
  @IsString()
  scope!: string

  @ApiProperty({
    example: true,
    description:
      "False only when the delegate's actor profile suppressed the notification because they only want actionable notifications and it was neither actionable nor urgent. " +
      'True otherwise, so it does not guarantee that anything was delivered: it stays true when email is turned off or the delegate has no email address. ' +
      'It records the decision made when the row was first created and is not updated if the message is retried. ' +
      'Intended for metrics.',
  })
  @IsBoolean()
  wasSent!: boolean

  @ApiProperty({ example: new Date().toISOString() })
  @IsDate()
  created!: Date
}

export class PaginatedActorNotificationDto {
  @ApiProperty({ example: 100 })
  @IsInt()
  totalCount!: number

  @ApiProperty({
    type: [ActorNotificationDto],
    example: [
      {
        /* ... */
      },
    ],
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ActorNotificationDto)
  data!: ActorNotificationDto[]

  @ApiProperty({
    example: {
      /* ... */
    },
  })
  @ValidateNested()
  @Type(() => PageInfoDto)
  pageInfo!: PageInfoDto
}
