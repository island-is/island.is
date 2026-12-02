import { Args, Mutation, Query, Resolver } from '@nestjs/graphql'
import {
  IdsUserGuard,
  CurrentUser,
  Scopes,
  ScopesGuard,
} from '@island.is/auth-nest-tools'
import type { User } from '@island.is/auth-nest-tools'
import { notificationScopes } from '@island.is/auth/scopes'
import { Audit, AuditService } from '@island.is/nest/audit'
import {
  BadRequestException,
  Inject,
  InternalServerErrorException,
  UseGuards,
} from '@nestjs/common'
import * as kennitala from 'kennitala'
import { LOGGER_PROVIDER, type Logger } from '@island.is/logging'
import { NotificationSettingsService } from './notificationSettings.service'
import {
  getErrorMessage,
  normalizeNationalId,
  toCategoryKey,
} from './notificationSettings.utils'
import {
  NotificationCategoryInput,
  NotificationSettings,
  UpdateActorNotificationCategoriesInput,
  UpdateNotificationCategoriesInput,
} from './notificationSettings.model'
import { AUDIT_NAMESPACE } from './notifications.resolver'
import { Loader } from '@island.is/nest/dataloader'
import { OrganizationTitleByNationalIdLoader } from '@island.is/cms'
import type { OrganizationTitleByNationalIdDataLoader } from '@island.is/cms'
import type { Locale } from '@island.is/shared/types'

const LOG_CATEGORY = 'notification-settings-resolver'

const toValidNationalId = (fromNationalId: string): string => {
  const nationalId = normalizeNationalId(fromNationalId)
  if (!kennitala.isValid(nationalId)) {
    throw new BadRequestException(`National id ${fromNationalId} is not valid`)
  }
  return nationalId
}

@UseGuards(IdsUserGuard, ScopesGuard)
@Resolver()
@Audit({ namespace: AUDIT_NAMESPACE })
@Scopes(...notificationScopes)
export class NotificationSettingsResolver {
  constructor(
    private readonly service: NotificationSettingsService,
    private readonly auditService: AuditService,
    @Inject(LOGGER_PROVIDER) private readonly logger: Logger,
  ) {}

  @Query(() => NotificationSettings, { name: 'userNotificationSettings' })
  @Audit()
  async getNotificationSettings(
    @CurrentUser() user: User,
    @Loader(OrganizationTitleByNationalIdLoader)
    titleLoader: OrganizationTitleByNationalIdDataLoader,
    @Args('locale', { type: () => String, nullable: true })
    locale: Locale = 'is',
  ): Promise<NotificationSettings> {
    try {
      return await this.service.getNotificationSettings(
        user,
        locale,
        titleLoader,
      )
    } catch (e) {
      this.logger.info('failed to get notification settings', {
        category: LOG_CATEGORY,
        error: getErrorMessage(e),
      })
      throw e
    }
  }

  @Mutation(() => NotificationSettings, {
    name: 'updateNotificationCategorySettings',
  })
  async updateNotificationCategorySettings(
    @CurrentUser() user: User,
    @Loader(OrganizationTitleByNationalIdLoader)
    titleLoader: OrganizationTitleByNationalIdDataLoader,
    @Args('input') input: UpdateNotificationCategoriesInput,
    @Args('locale', { type: () => String, nullable: true })
    locale: Locale = 'is',
  ): Promise<NotificationSettings> {
    try {
      await this.applyAuditedUpdates({
        user,
        action: 'updateNotificationCategorySettings',
        input,
        updateCategories: (categories) =>
          this.service.updateCategories(user, categories),
        updatePriority: (value) =>
          this.service.updateOnlyActionablePriorityNotifications(user, value),
      })
    } catch (e) {
      this.logger.info('failed to update notification category settings', {
        category: LOG_CATEGORY,
        error: getErrorMessage(e),
      })
      throw e
    }

    try {
      return await this.service.getNotificationSettings(
        user,
        locale,
        titleLoader,
      )
    } catch (e) {
      // The update was already applied and audited, so don't report failure.
      this.logger.warn(
        'failed to read notification settings after successful update',
        {
          category: LOG_CATEGORY,
          error: getErrorMessage(e),
        },
      )
      return {
        senders: [],
        onlyActionablePriorityNotifications:
          input.onlyActionablePriorityNotifications,
      }
    }
  }

  @Query(() => NotificationSettings, {
    name: 'actorNotificationSettings',
    nullable: true,
  })
  @Audit()
  async getActorNotificationSettings(
    @CurrentUser() user: User,
    @Loader(OrganizationTitleByNationalIdLoader)
    titleLoader: OrganizationTitleByNationalIdDataLoader,
    @Args('fromNationalId', { type: () => String }) fromNationalId: string,
    @Args('locale', { type: () => String, nullable: true })
    locale: Locale = 'is',
  ): Promise<NotificationSettings> {
    const nationalId = toValidNationalId(fromNationalId)
    try {
      return await this.service.getActorNotificationSettings(
        user,
        nationalId,
        locale,
        titleLoader,
      )
    } catch (e) {
      this.logger.info('failed to get actor notification settings', {
        category: LOG_CATEGORY,
        error: getErrorMessage(e),
      })
      throw e
    }
  }

  @Mutation(() => NotificationSettings, {
    name: 'updateActorNotificationCategorySettings',
  })
  async updateActorNotificationCategorySettings(
    @CurrentUser() user: User,
    @Loader(OrganizationTitleByNationalIdLoader)
    titleLoader: OrganizationTitleByNationalIdDataLoader,
    @Args('input') input: UpdateActorNotificationCategoriesInput,
    @Args('locale', { type: () => String, nullable: true })
    locale: Locale = 'is',
  ): Promise<NotificationSettings> {
    const nationalId = toValidNationalId(input.fromNationalId)

    try {
      await this.applyAuditedUpdates({
        user,
        action: 'updateActorNotificationCategorySettings',
        input,
        meta: { fromNationalId: nationalId },
        updateCategories: (categories) =>
          this.service.updateActorCategories(user, nationalId, categories),
        updatePriority: (value) =>
          this.service.updateActorOnlyActionablePriorityNotifications(
            user,
            nationalId,
            value,
          ),
      })
    } catch (e) {
      this.logger.info(
        'failed to update actor notification category settings',
        {
          category: LOG_CATEGORY,
          error: getErrorMessage(e),
        },
      )
      throw e
    }

    try {
      return await this.service.getActorNotificationSettings(
        user,
        nationalId,
        locale,
        titleLoader,
      )
    } catch (e) {
      // The update was already applied and audited, so don't report failure.
      this.logger.warn(
        'failed to read actor notification settings after successful update',
        {
          category: LOG_CATEGORY,
          error: getErrorMessage(e),
        },
      )
      return {
        senders: [],
        onlyActionablePriorityNotifications:
          input.onlyActionablePriorityNotifications,
      }
    }
  }

  /**
   * Applies the category changes and then the priority flag. The two writes
   * hit separate endpoints and cannot be made atomic, so each one is audited
   * on its own: applied category changes are recorded even when the priority
   * write fails afterwards.
   */
  private async applyAuditedUpdates({
    user,
    action,
    input,
    meta = {},
    updateCategories,
    updatePriority,
  }: {
    user: User
    action: string
    input: UpdateNotificationCategoriesInput
    meta?: Record<string, unknown>
    updateCategories: (categories: NotificationCategoryInput[]) => Promise<void>
    updatePriority: (value: boolean) => Promise<void>
  }): Promise<void> {
    const categories = input.categories ?? []
    const keysWhere = (blocked: boolean) =>
      categories
        .filter((c) => c.blocked === blocked)
        .map(({ senderId, category }) => toCategoryKey(senderId, category))

    await this.auditService.auditPromise(
      {
        auth: user,
        namespace: AUDIT_NAMESPACE,
        action,
        resources: categories.map(({ senderId, category }) =>
          toCategoryKey(senderId, category),
        ),
        meta: {
          ...meta,
          blocked: keysWhere(true),
          unblocked: keysWhere(false),
        },
      },
      updateCategories(categories),
    )

    const priority = input.onlyActionablePriorityNotifications
    if (typeof priority !== 'boolean') {
      return
    }

    try {
      await this.auditService.auditPromise(
        {
          auth: user,
          namespace: AUDIT_NAMESPACE,
          action,
          meta: { ...meta, onlyActionablePriorityNotifications: priority },
        },
        updatePriority(priority),
      )
    } catch (e) {
      // Make it explicit that the category changes were already applied.
      this.logger.error('partial notification settings update', {
        category: LOG_CATEGORY,
        action,
        error: getErrorMessage(e),
      })
      throw new InternalServerErrorException(
        categories.length > 0
          ? 'Category settings were updated, but updating onlyActionablePriorityNotifications failed'
          : 'Updating onlyActionablePriorityNotifications failed',
      )
    }
  }
}
