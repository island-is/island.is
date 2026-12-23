import type { Logger } from '@island.is/logging'
import { LOGGER_PROVIDER } from '@island.is/logging'
import { InjectModel } from '@nestjs/sequelize'
import { isValid as isValidKennitala } from 'kennitala'
import {
  BadRequestException,
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common'
import { paginate } from '@island.is/nest/pagination'
import type { User } from '@island.is/auth-nest-tools'
import { NoContentException } from '@island.is/nest/problem'
import { Notification } from './notification.model'
import { ActorNotification } from './actor-notification.model'
import { NotificationDelivery } from './notification-delivery.model'
import { UserNotificationSender } from './user-notification-sender.model'
import { ArgumentDto } from './dto/createHnippNotification.dto'
import { NotificationDeliveryDto } from './dto/notificationDelivery.dto'
import { HnippTemplate } from './dto/hnippTemplate.response'
import {
  PaginatedNotificationDto,
  PaginatedActorNotificationDto,
  UpdateNotificationDto,
  RenderedNotificationDto,
  ExtendedPaginationDto,
  MeNotificationsQueryDto,
  NotificationListFilter,
  UnseenNotificationsCountDto,
  UnreadNotificationsCountDto,
  NotificationCategoriesDto,
  NotificationCategoryLabelDto,
  NotificationCategoryDto,
  ActorCategoriesBulkDto,
} from './dto/notification.dto'
import type { Locale } from '@island.is/shared/types'
import {
  mapToContentfulLocale,
  mapToLocale,
  cleanString,
  SmsDelivery,
  DEFAULT_CATEGORY,
  DEFAULT_CATEGORY_LABEL,
  toTemplateCategory,
  toSourceType,
  normalizeKennitala,
} from './utils'
import {
  CmsService,
  GetTemplateByTemplateId,
  GetTemplates,
  GetTemplateCategories,
  GetOrganizationByNationalId,
} from '@island.is/clients/cms'
import { ApiScope, DocumentsScope } from '@island.is/auth/scopes'
import { Op, WhereOptions } from 'sequelize'

/**
 * These are the properties that can be replaced in the template
 */
const ALLOWED_REPLACE_PROPS: Array<keyof HnippTemplate> = [
  'title',
  'externalBody',
  'internalBody',
  'clickActionUrl',
]

type SenderOrganization = {
  title: string
}

@Injectable()
export class NotificationsService {
  constructor(
    @Inject(LOGGER_PROVIDER)
    private readonly logger: Logger,
    @InjectModel(Notification)
    private readonly notificationModel: typeof Notification,
    @InjectModel(ActorNotification)
    private readonly actorNotificationModel: typeof ActorNotification,
    @InjectModel(NotificationDelivery)
    private readonly notificationDeliveryModel: typeof NotificationDelivery,
    @InjectModel(UserNotificationSender)
    private readonly userNotificationSenderModel: typeof UserNotificationSender,
    private readonly cmsService: CmsService,
  ) {}

  async getSenderOrganizationTitle(
    senderId: string,
    locale?: Locale,
  ): Promise<SenderOrganization | undefined> {
    locale = mapToLocale(locale as Locale)

    let res = (await this.cmsService.fetchData(GetOrganizationByNationalId, {
      nationalId: senderId,
      locale: mapToContentfulLocale(locale),
    })) as unknown as {
      organizationCollection: { items: Array<{ title: string }> }
    }

    let items = res.organizationCollection.items

    // Second attempt: if no results, try with the alternative format
    // This handles inconsistent kennitala field format in Contentful (with/without dash)
    if (items.length === 0) {
      const sanitizedNationalId = senderId.replace(/\D/g, '')

      // Only proceed if we have a valid kennitala
      if (isValidKennitala(sanitizedNationalId)) {
        // Try the opposite format: if senderId had dash, try without; if not, try with
        const alternativeFormat = senderId.includes('-')
          ? sanitizedNationalId
          : `${sanitizedNationalId.slice(0, 6)}-${sanitizedNationalId.slice(6)}`

        res = (await this.cmsService.fetchData(GetOrganizationByNationalId, {
          nationalId: alternativeFormat,
          locale: mapToContentfulLocale(locale),
        })) as unknown as {
          organizationCollection: { items: Array<{ title: string }> }
        }

        items = res.organizationCollection.items
      }
    }

    if (items.length > 0) {
      const [item] = items
      item.title = cleanString(item.title)
      return item
    } else {
      this.logger.warn(`No org found for senderId: ${senderId}`, { senderId })
    }
  }

  /**
   * Renders a stored notification using its Hnipp template, including its
   * priority and source types (falling back to the template's) and category
   * key and label.
   * Fetches the template when it is not provided.
   * @throws InternalServerErrorException if the template cannot be rendered.
   */
  async formatAndMapNotification(
    notification: Notification,
    templateId: string,
    locale?: Locale,
    template?: HnippTemplate,
  ): Promise<RenderedNotificationDto> {
    locale = mapToLocale(locale as Locale)
    try {
      // If template is not provided, fetch it
      if (!template) {
        template = await this.getTemplate(templateId, locale)
      }

      // Format the template with arguments from the notification
      const formattedTemplate = await this.formatArguments(
        notification.args,
        template,
        notification.senderId,
        locale,
      )

      // Map to RenderedNotificationDto
      return {
        id: notification.id,
        messageId: notification.messageId,
        senderId: notification.senderId || '',
        title: formattedTemplate.title,
        externalBody: formattedTemplate.externalBody,
        internalBody: formattedTemplate.internalBody,
        clickActionUrl: formattedTemplate.clickActionUrl,
        scope: notification.scope,
        created: notification.created,
        updated: notification.updated,
        read: notification.read,
        seen: notification.seen,
        wasSent: notification.wasSent,
        // Notifications created before priorityType was stored fall back to the template
        priorityType: notification.priorityType ?? template.priorityType,
        // Notifications created before sourceType was stored fall back to the template
        sourceType:
          notification.sourceType ?? toSourceType(template.sourceType),
        deadline: notification.deadline ?? null,
        category: toTemplateCategory(template.hnippCategoryIs),
        categoryLabel:
          template.hnippCategory?.trim() || DEFAULT_CATEGORY_LABEL[locale],
      }
    } catch (error) {
      this.logger.error('Error formatting notification:', error)
      throw new InternalServerErrorException('Error processing notification')
    }
  }

  async getTemplates(locale?: Locale): Promise<HnippTemplate[]> {
    locale = mapToLocale(locale as Locale)
    const queryVariables = { locale: mapToContentfulLocale(locale) }
    const res = (await this.cmsService.fetchData(
      GetTemplates,
      queryVariables,
    )) as unknown as {
      hnippTemplateCollection: { items: HnippTemplate[] }
    }

    return res.hnippTemplateCollection.items.map((template: HnippTemplate) => ({
      ...template,
      args: template.args || [], // Ensure args is an array
      sourceType: toSourceType(template.sourceType),
    }))
  }

  async getTemplate(
    templateId: string,
    locale?: Locale,
  ): Promise<HnippTemplate> {
    locale = mapToLocale(locale as Locale)
    const queryVariables = {
      templateId,
      locale: mapToContentfulLocale(locale),
    }
    const res = (await this.cmsService.fetchData(
      GetTemplateByTemplateId,
      queryVariables,
    )) as unknown as {
      hnippTemplateCollection: { items: HnippTemplate[] }
    }

    const items = res.hnippTemplateCollection.items
    if (items.length > 0) {
      const template = items[0]

      return {
        ...template,
        args: template.args || [], // Ensure args is an array
        sourceType: toSourceType(template.sourceType),
      }
    } else {
      throw new NotFoundException(`Template not found for ID: ${templateId}`)
    }
  }

  /**
   * Validates that all required arguments are provided for the template.
   * Throws BadRequestException if any required arguments are missing.
   */
  validate(template: HnippTemplate, args: ArgumentDto[]): void {
    const providedKeys = args.map((arg) => arg.key)

    const missingArgs = template.args.filter(
      (requiredKey) => !providedKeys.includes(requiredKey),
    )
    if (missingArgs.length > 0) {
      throw new BadRequestException(
        `Missing required arguments for template '${
          template.templateId
        }': ${missingArgs.join(', ')}. Required args are: ${template.args.join(
          ', ',
        )}`,
      )
    }
  }

  validateSmsDelivery(template: HnippTemplate): void {
    const smsDelivery = template.smsDelivery ?? SmsDelivery.NEVER
    const smsPayer = template.smsPayer?.trim()
    const isPayerPresent = Boolean(smsPayer)

    if (smsDelivery !== SmsDelivery.NEVER && !isPayerPresent) {
      throw new BadRequestException(
        'SMS payer is required when SMS delivery is not set to NEVER',
      )
    }
  }

  /** Filters out arguments that don't exist in the template. */
  sanitize(template: HnippTemplate, args: ArgumentDto[]): ArgumentDto[] {
    const validArgs: ArgumentDto[] = []

    for (const arg of args) {
      if (template.args.includes(arg.key)) {
        validArgs.push(arg)
      } else {
        this.logger.warn('Filtering out invalid notification argument', {
          templateId: template.templateId,
          invalidArgKey: arg.key,
          validArgKeys: template.args,
        })
      }
    }

    return validArgs
  }

  /**
   * Replaces the placeholders in the template with the values provided in the request body
   */
  async formatArguments(
    args: ArgumentDto[],
    template: HnippTemplate,
    senderId?: string,
    locale?: Locale,
  ): Promise<HnippTemplate> {
    // Fetch and update organization name if needed
    if (senderId && args.some((arg) => arg.key === 'organization')) {
      try {
        const sender = await this.getSenderOrganizationTitle(senderId, locale)
        if (sender?.title) {
          args = args.map((arg) =>
            arg.key === 'organization' ? { ...arg, value: sender.title } : arg,
          )
        }
      } catch (error) {
        this.logger.error('Error fetching sender organization title:', {
          senderId,
          locale,
        })
      }
    }

    // Deep clone the template to avoid modifying the original
    const formattedTemplate = JSON.parse(JSON.stringify(template))

    args.forEach((arg) => {
      Object.keys(formattedTemplate).forEach((key) => {
        const templateKey = key as keyof HnippTemplate

        if (
          ALLOWED_REPLACE_PROPS.includes(templateKey) &&
          typeof formattedTemplate[templateKey] === 'string'
        ) {
          formattedTemplate[templateKey] = formattedTemplate[
            templateKey
          ].replace(new RegExp(`{{${arg.key}}}`, 'g'), arg.value)
        }
      })
    })

    return formattedTemplate
  }

  async findOne(
    user: User,
    id: number,
    locale?: Locale,
  ): Promise<RenderedNotificationDto> {
    locale = mapToLocale(locale as Locale)
    const notification = await this.notificationModel.findOne({
      where: { id, recipient: user.nationalId },
    })

    if (!notification) {
      throw new NoContentException()
    }

    return this.formatAndMapNotification(
      notification,
      notification.templateId,
      locale,
    )
  }

  findMany(
    nationalId: string,
    query: ExtendedPaginationDto,
    scopes: string[],
  ): Promise<PaginatedNotificationDto> {
    return paginate({
      Model: this.notificationModel,
      limit: query.limit || 10,
      after: query.after || '',
      before: query.before,
      primaryKeyField: 'id',
      orderOption: [['id', 'DESC']],
      where: {
        recipient: nationalId,
        scope: {
          [Op.in]: scopes || [DocumentsScope.main],
        },
      },
      attributes: [
        'id',
        'messageId',
        'senderId',
        'scope',
        'created',
        'updated',
      ],
    })
  }

  /**
   * Extra where conditions for the list filter. Returns an empty object when
   * no filter is given, so the unfiltered query stays unchanged.
   *
   * priority_type is nullable (rows created before it was stored), and those
   * rows count as not Actionable. The exclude filter checks IS NULL explicitly,
   * since `NOT (... priority_type = 'Actionable')` is NULL for those rows and
   * would drop them. COALESCE(priority_type, '') can't be used, as '' is not a
   * valid value of the enum type.
   */
  private getListFilterWhere(filter?: NotificationListFilter): WhereOptions {
    switch (filter) {
      case NotificationListFilter.ACTIONABLE_UNREAD:
        return { read: false, priorityType: 'Actionable' }
      case NotificationListFilter.EXCLUDE_ACTIONABLE_UNREAD:
        return {
          [Op.or]: [
            { read: true },
            { priorityType: { [Op.ne]: 'Actionable' } },
            { priorityType: null },
          ],
        }
      default:
        return {}
    }
  }

  async findManyWithTemplate(
    nationalId: string,
    query: MeNotificationsQueryDto,
    scopes: string[],
  ): Promise<PaginatedNotificationDto> {
    const locale = mapToLocale(query.locale as Locale)
    const templates = await this.getTemplates(locale)

    const paginatedListResponse = await paginate({
      Model: this.notificationModel,
      limit: query.limit || 10,
      after: query.after || '',
      before: query.before,
      primaryKeyField: 'id',
      orderOption: [['id', 'DESC']],
      where: {
        recipient: nationalId,
        // Callers with @island.is/internal see all their own notifications,
        // regardless of scope (recipient still restricts to their own).
        ...(scopes.includes(ApiScope.internal)
          ? {}
          : {
              scope: {
                [Op.in]: scopes || [DocumentsScope.main],
              },
            }),
        ...this.getListFilterWhere(query.filter),
      },
    })

    const formattedNotifications = await Promise.all(
      paginatedListResponse.data.map(async (notification) => {
        const template = templates.find(
          (t) => t.templateId === notification.templateId,
        )

        if (template) {
          return this.formatAndMapNotification(
            notification,
            notification.templateId,
            locale,
            template,
          )
        } else {
          this.logger.warn(
            'Template not found for notification: ' + notification.id,
          )
          return null
        }
      }),
    )
    paginatedListResponse.data = formattedNotifications.filter((n) => n) // Filter out nulls if any
    return paginatedListResponse
  }

  async update(
    user: User,
    id: number,
    updateNotificationDto: UpdateNotificationDto,
    locale?: Locale,
  ): Promise<RenderedNotificationDto> {
    locale = mapToLocale(locale as Locale)
    const [numberOfAffectedRows, [updatedNotification]] =
      await this.notificationModel.update(updateNotificationDto, {
        where: {
          id: id,
          recipient: user.nationalId,
        },
        returning: true,
      })

    if (numberOfAffectedRows === 0) {
      throw new NoContentException()
    } else {
      return this.formatAndMapNotification(
        updatedNotification,
        updatedNotification.templateId,
        locale,
      )
    }
  }

  async getUnreadNotificationsCount(
    user: User,
  ): Promise<UnreadNotificationsCountDto> {
    try {
      const unreadCount = await this.notificationModel.count({
        where: {
          recipient: user.nationalId,
          read: false,
        },
      })
      return { unreadCount }
    } catch (error) {
      this.logger.error('Error getting unread notifications count:', error)
      throw new InternalServerErrorException(
        'Error getting unread notifications count',
      )
    }
  }

  async findCategories(nationalId: string): Promise<NotificationCategoriesDto> {
    const templateRows = await this.userNotificationSenderModel.findAll({
      attributes: ['senderId', 'templateId', 'category', 'priorityType'],
      where: { recipient: nationalId },
      order: [
        ['senderId', 'ASC'],
        ['category', 'ASC NULLS FIRST'],
      ],
    })

    return this.buildCategories(templateRows)
  }

  /**
   * Categories a delegate has received notifications in on behalf of a
   * principal. Derived from the actor notifications themselves so the delegate
   * never sees categories of notifications they did not receive.
   */
  async findActorCategories(
    toNationalId: string,
    fromNationalId: string,
  ): Promise<NotificationCategoriesDto> {
    const [{ categories }] = (
      await this.findActorCategoriesBulk(toNationalId, [fromNationalId])
    ).principals
    return { categories }
  }

  /**
   * findActorCategories for several principals with one query per table and
   * one CMS label lookup. Returns one entry per requested principal, in order.
   */
  async findActorCategoriesBulk(
    toNationalId: string,
    fromNationalIds: string[],
  ): Promise<ActorCategoriesBulkDto> {
    const principals = [...new Set(fromNationalIds)]
    if (principals.length === 0) {
      return { principals: [] }
    }

    // DISTINCT (recipient, senderId, templateId), done in SQL via GROUP BY
    const rawTriples = (await this.actorNotificationModel.findAll({
      attributes: [],
      where: { recipient: toNationalId },
      include: [
        {
          model: this.notificationModel,
          as: 'userNotification',
          attributes: ['recipient', 'senderId', 'templateId'],
          where: { recipient: principals },
          required: true,
        },
      ],
      group: [
        'userNotification.recipient',
        'userNotification.sender_id',
        'userNotification.template_id',
      ],
      raw: true,
    })) as unknown as Record<string, string | null>[]

    const received = rawTriples
      .map((row) => ({
        recipient: row['userNotification.recipient'],
        // user_notification keeps the sender id as posted, while
        // user_notification_sender stores it normalized
        senderId: row['userNotification.senderId']
          ? normalizeKennitala(row['userNotification.senderId'])
          : null,
        templateId: row['userNotification.templateId'],
      }))
      .filter(
        (
          triple,
        ): triple is {
          recipient: string
          senderId: string
          templateId: string
        } => !!triple.recipient && !!triple.senderId && !!triple.templateId,
      )

    const allTemplateRows =
      received.length > 0
        ? await this.userNotificationSenderModel.findAll({
            attributes: [
              'recipient',
              'senderId',
              'templateId',
              'category',
              'priorityType',
            ],
            where: { [Op.or]: received },
            order: [
              ['senderId', 'ASC'],
              ['category', 'ASC NULLS FIRST'],
            ],
          })
        : []
    const templateRows = this.withoutActionableOnlyCategories(allTemplateRows)

    const labels = await this.findCategoryLabels(templateRows)
    return {
      principals: principals.map((fromNationalId) => ({
        fromNationalId,
        categories: this.toCategories(
          templateRows.filter(({ recipient }) => recipient === fromNationalId),
          labels,
        ),
      })),
    }
  }

  private async buildCategories(
    allTemplateRows: UserNotificationSender[],
  ): Promise<NotificationCategoriesDto> {
    const templateRows = this.withoutActionableOnlyCategories(allTemplateRows)
    const labels = await this.findCategoryLabels(templateRows)
    return { categories: this.toCategories(templateRows, labels) }
  }

  /**
   * Actionable notifications are never blocked by category, so categories
   * whose templates are all actionable are not offered for blocking. A
   * category should only be used by templates of one priority type, but that
   * is not enforced in the CMS, so a mixed category is kept (it still
   * filters its non-actionable templates) and logged for monitoring.
   * Rows without a priority type predate it being stored and are treated as
   * non-actionable.
   */
  private withoutActionableOnlyCategories(
    templateRows: UserNotificationSender[],
  ): UserNotificationSender[] {
    // JSON tuples keep a null category distinct from a 'null' slug
    const groupKey = (row: UserNotificationSender) =>
      JSON.stringify([row.recipient, row.senderId, row.category])

    const groups = new Map<string, UserNotificationSender[]>()
    for (const row of templateRows) {
      const key = groupKey(row)
      groups.set(key, [...(groups.get(key) ?? []), row])
    }

    const keptKeys = new Set<string>()
    const loggedMixed = new Set<string>()
    for (const [key, rows] of groups) {
      const actionable = rows.filter(
        ({ priorityType }) => priorityType === 'Actionable',
      )
      if (actionable.length < rows.length) {
        keptKeys.add(key)
      }

      const { senderId, category } = rows[0]
      const mixedKey = JSON.stringify([senderId, category])
      if (
        actionable.length > 0 &&
        actionable.length < rows.length &&
        !loggedMixed.has(mixedKey)
      ) {
        loggedMixed.add(mixedKey)
        this.logger.warn(
          'Notification category is used by both actionable and non-actionable templates',
          {
            senderId,
            category: category ?? DEFAULT_CATEGORY,
            actionableTemplateIds: actionable.map(
              ({ templateId }) => templateId,
            ),
            nonActionableTemplateIds: rows
              .filter(({ priorityType }) => priorityType !== 'Actionable')
              .map(({ templateId }) => templateId),
          },
        )
      }
    }

    return templateRows.filter((row) => keptKeys.has(groupKey(row)))
  }

  /**
   * Labels come from the CMS so they are always current. Sorted so the same
   * templates make the same request, which the CMS client caches by URL.
   */
  private async findCategoryLabels(
    templateRows: UserNotificationSender[],
  ): Promise<Map<string, NotificationCategoryLabelDto>> {
    const templateIds = [
      ...new Set(
        templateRows
          .filter(({ category }) => category)
          .map(({ templateId }) => templateId),
      ),
    ].sort()
    return templateIds.length > 0
      ? this.getCategoryLabels(templateIds)
      : new Map<string, NotificationCategoryLabelDto>()
  }

  private toCategories(
    templateRows: UserNotificationSender[],
    labels: Map<string, NotificationCategoryLabelDto>,
  ): NotificationCategoryDto[] {
    // Rows are per template, so several templates can share a category.
    // JSON tuples keep a null category distinct from a 'null' slug.
    const rows = [
      ...new Map(
        templateRows.map((row) => [
          JSON.stringify([row.senderId, row.category]),
          row,
        ]),
      ).values(),
    ]

    return rows.map(({ senderId, category }) => ({
      senderId,
      category: category ?? DEFAULT_CATEGORY,
      categoryLabel: category
        ? labels.get(category) ?? { is: category }
        : DEFAULT_CATEGORY_LABEL,
    }))
  }

  private async getCategoryLabels(
    templateIds: string[],
  ): Promise<Map<string, NotificationCategoryLabelDto>> {
    try {
      const res = (await this.cmsService.fetchData(GetTemplateCategories, {
        templateIds,
      })) as unknown as {
        hnippTemplateCollection: {
          items: { categoryIs?: string | null; categoryEn?: string | null }[]
        }
      }

      const { items } = res.hnippTemplateCollection
      const labels = new Map<string, NotificationCategoryLabelDto>()
      for (const { categoryIs, categoryEn } of items) {
        const category = toTemplateCategory(categoryIs)
        if (category) {
          const enLabel = categoryEn?.trim()
          labels.set(category, {
            is: (categoryIs as string).trim(),
            ...(enLabel && { en: enLabel }),
          })
        }
      }
      return labels
    } catch (error) {
      this.logger.warn('Failed to fetch notification category labels', {
        error,
      })
      return new Map()
    }
  }

  async getUnseenNotificationsCount(
    user: User,
  ): Promise<UnseenNotificationsCountDto> {
    try {
      const unseenCount = await this.notificationModel.count({
        where: {
          recipient: user.nationalId,
          seen: false,
        },
      })
      return { unseenCount }
    } catch (error) {
      this.logger.error('Error getting unseen notifications count:', error)
      throw new InternalServerErrorException(
        'Error getting unseen notifications count',
      )
    }
  }

  async markAllAsSeen(user: User): Promise<void> {
    try {
      await this.notificationModel.update(
        { seen: true },
        { where: { recipient: user.nationalId, seen: false } },
      )
    } catch (error) {
      this.logger.error('Error marking all notifications as seen:', error)
      throw new InternalServerErrorException(
        'Error marking all notifications as seen',
      )
    }
  }

  async markAllAsRead(user: User): Promise<void> {
    try {
      await this.notificationModel.update(
        { read: true },
        { where: { recipient: user.nationalId, read: false } },
      )
    } catch (error) {
      this.logger.error('Error marking all notifications as read:', error)
      throw new InternalServerErrorException(
        'Error marking all notifications as read',
      )
    }
  }

  /**
   * Finds actor notifications for a specific recipient
   */
  async findActorNotifications(
    recipient: string,
    query?: ExtendedPaginationDto,
  ): Promise<PaginatedActorNotificationDto> {
    const result = await paginate({
      Model: this.actorNotificationModel,
      limit: query?.limit || 10,
      after: query?.after || '',
      before: query?.before,
      primaryKeyField: 'id',
      orderOption: [['id', 'DESC']],
      where: { recipient },
      include: [
        {
          model: this.notificationModel,
          as: 'userNotification',
          attributes: ['messageId', 'recipient', 'scope'],
          required: true,
        },
      ],
      attributes: [
        'id',
        'messageId',
        'userNotificationId',
        'recipient',
        'wasSent',
        'created',
      ],
    })

    // Map results to include fields from joined user_notification
    const mappedData = result.data.map((item) => {
      const actorNotification = item as ActorNotification & {
        userNotification: {
          messageId: string
          recipient: string
          scope: string
        }
      }
      return {
        ...actorNotification.toJSON(),
        rootMessageId: actorNotification.userNotification.messageId,
        onBehalfOfNationalId: actorNotification.userNotification.recipient,
        scope: actorNotification.userNotification.scope,
      }
    })

    return {
      ...result,
      data: mappedData,
    }
  }

  /**
   * Finds delivery records for a notification. When `isActor` is true, looks up
   * deliveries by actor_notification_id; otherwise returns only direct
   * deliveries for the user notification (actor_notification_id IS NULL).
   */
  async findDeliveries(
    id: number,
    isActor = false,
  ): Promise<NotificationDeliveryDto[]> {
    const where = isActor
      ? { actorNotificationId: id }
      : { userNotificationId: id, actorNotificationId: null }

    const deliveries = await this.notificationDeliveryModel.findAll({
      where,
      order: [['created', 'ASC']],
      attributes: ['id', 'channel', 'sentTo', 'created'],
    })

    return deliveries.map((d) => ({
      id: d.id,
      channel: d.channel,
      sentTo: d.sentTo,
      created: d.created,
    }))
  }
}
