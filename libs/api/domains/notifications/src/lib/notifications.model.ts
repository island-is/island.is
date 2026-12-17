import {
  Field,
  GraphQLISODateTime,
  ID,
  ObjectType,
  Int,
  InputType,
  registerEnumType,
} from '@nestjs/graphql'
import { PaginatedResponse, PaginationInput } from '@island.is/nest/pagination'

export enum NotificationChannel {
  EMAIL = 'EMAIL',
  SMS = 'SMS',
  PUSH = 'PUSH',
}

registerEnumType(NotificationChannel, { name: 'NotificationChannel' })

export enum NotificationPriorityType {
  Informative = 'Informative',
  Actionable = 'Actionable',
  Important = 'Important',
}

registerEnumType(NotificationPriorityType, {
  name: 'NotificationPriorityType',
})

/** Values match the source types of the user-notification service */
export enum NotificationSourceType {
  MAIL = 'Mail',
  EVENT = 'Event',
  GENERAL = 'General',
}

registerEnumType(NotificationSourceType, {
  name: 'NotificationSourceType',
})

@ObjectType()
export class NotificationMetadata {
  @Field(() => GraphQLISODateTime)
  sent!: Date

  @Field(() => GraphQLISODateTime, { nullable: true })
  updated?: Date

  @Field(() => GraphQLISODateTime, { nullable: true })
  created?: Date

  @Field({ nullable: true })
  read?: boolean

  @Field({ nullable: true })
  seen?: boolean

  @Field({ nullable: true })
  wasSent?: boolean

  @Field(() => NotificationPriorityType, { nullable: true })
  priorityType?: NotificationPriorityType

  @Field(() => NotificationSourceType)
  sourceType!: NotificationSourceType

  @Field(() => GraphQLISODateTime, {
    nullable: true,
    description:
      'Deadline related to the notification, for display only. An instant in time (UTC); display it in Icelandic time (Atlantic/Reykjavik).',
  })
  deadline?: Date
}

@ObjectType()
export class NotificationCategory {
  @Field(() => String, { nullable: true })
  key?: string

  @Field()
  label!: string
}

@ObjectType()
export class NotificationSender {
  @Field({ nullable: true })
  id?: string

  @Field({ nullable: true })
  title?: string

  @Field({ nullable: true })
  logoUrl?: string
}

@ObjectType()
export class NotificationRecipient {
  @Field({ nullable: true })
  nationalId?: string
}

@ObjectType()
export class NotificationLink {
  @Field({ nullable: true })
  url?: string
}

@ObjectType()
export class NotificationMessage {
  @Field()
  title!: string

  @Field()
  body!: string

  @Field({ nullable: true })
  dataCopy?: string

  @Field({
    description:
      'Displays the {dataCopy} by default, will display {body} as fallback',
  })
  displayBody!: string

  @Field(() => NotificationLink)
  link!: NotificationLink
}

@ObjectType()
export class Notification {
  @Field(() => Int)
  id!: number

  @Field(() => ID)
  notificationId!: string

  @Field(() => NotificationMetadata)
  metadata!: NotificationMetadata

  @Field(() => NotificationSender)
  sender!: NotificationSender

  @Field(() => NotificationRecipient)
  recipient!: NotificationRecipient

  @Field(() => NotificationMessage)
  message!: NotificationMessage

  @Field(() => NotificationCategory)
  category!: NotificationCategory
}

@ObjectType()
export class AdminNotification {
  @Field(() => Int)
  id!: number

  @Field(() => ID)
  notificationId!: string

  @Field(() => NotificationSender)
  sender!: NotificationSender

  @Field()
  scope!: string

  @Field(() => GraphQLISODateTime)
  sent!: Date
}

@ObjectType()
export class ActorNotification {
  @Field(() => Int)
  id!: number

  @Field()
  messageId!: string

  @Field()
  rootMessageId!: string

  @Field(() => Int)
  userNotificationId!: number

  @Field(() => NotificationRecipient)
  recipient!: NotificationRecipient

  @Field(() => NotificationRecipient)
  onBehalfOfNationalId!: NotificationRecipient

  @Field()
  scope!: string

  @Field(() => GraphQLISODateTime)
  created!: Date
}

@ObjectType()
export class NotificationDelivery {
  @Field(() => Int)
  id!: number

  @Field(() => NotificationChannel)
  channel!: NotificationChannel

  @Field()
  sentTo!: string

  @Field(() => GraphQLISODateTime)
  created!: Date
}

@InputType()
export class AdminNotificationDeliveriesInput {
  @Field(() => Int)
  notificationId!: number

  @Field({ defaultValue: false })
  isActor!: boolean
}

@InputType()
export class NotificationsInput extends PaginationInput() {}

/** Values match NotificationListFilter in the user-notification service */
export enum UserNotificationsFilter {
  ACTIONABLE_UNREAD = 'ACTIONABLE_UNREAD',
  EXCLUDE_ACTIONABLE_UNREAD = 'EXCLUDE_ACTIONABLE_UNREAD',
}

registerEnumType(UserNotificationsFilter, {
  name: 'UserNotificationsFilter',
  description:
    'Splits the notifications list. Each value is paginated independently.',
  valuesMap: {
    ACTIONABLE_UNREAD: {
      description: 'Only unread notifications with priority type Actionable',
    },
    EXCLUDE_ACTIONABLE_UNREAD: {
      description:
        'Every notification except unread Actionable ones, including notifications without a stored priority type',
    },
  },
})

@ObjectType('Notifications')
export class NotificationsResponse extends PaginatedResponse(Notification) {
  @Field(() => Int, { nullable: true })
  unreadCount?: number

  @Field(() => Int, { nullable: true })
  unseenCount?: number
}

@ObjectType('AdminNotifications')
export class AdminNotificationsResponse extends PaginatedResponse(
  AdminNotification,
) {}

@ObjectType('ActorNotifications')
export class ActorNotificationsResponse extends PaginatedResponse(
  ActorNotification,
) {}

@ObjectType()
export class NotificationResponse {
  @Field(() => Notification)
  data!: Notification
}

@InputType()
export class MarkNotificationReadInput {
  @Field()
  notificationId!: string
}

@ObjectType()
export class MarkNotificationReadResponse {
  @Field(() => Notification)
  data!: Notification
}

@ObjectType()
export class NotificationsMarkAllAsSeenResponse {
  @Field()
  success!: boolean
}

@ObjectType()
export class NotificationsMarkAllAsReadResponse {
  @Field()
  success!: boolean
}

@ObjectType()
export class NotificationsUnreadCount {
  @Field(() => Int)
  unreadCount!: number
}

@ObjectType()
export class NotificationsUnseenCount {
  @Field(() => Int)
  unseenCount!: number
}
