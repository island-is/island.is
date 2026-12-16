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
  ForbiddenException,
  Inject,
  InternalServerErrorException,
  UseGuards,
} from '@nestjs/common'
import * as kennitala from 'kennitala'
import { FeatureFlagService, Features } from '@island.is/nest/feature-flags'
import { LOGGER_PROVIDER, type Logger } from '@island.is/logging'
import { NotificationSettingsService } from './notificationSettings.service'
import {
  getErrorMessage,
  normalizeNationalId,
  normalizeSenderId,
  toCategoryKey,
} from './notificationSettings.utils'
import {
  NotificationCategoryInput,
  NotificationSenderInput,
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
    private readonly featureFlagService: FeatureFlagService,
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
        updateSettings: (settings) =>
          this.service.updateSettings(user, settings),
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
    // Consistent with ActorProfile.notificationSettings being null in
    // delegated sessions
    if (user.actor) {
      throw new ForbiddenException(
        'Actor notification settings cannot be changed in a delegated session',
      )
    }
    const nationalId = toValidNationalId(input.fromNationalId)

    try {
      await this.applyAuditedUpdates({
        user,
        action: 'updateActorNotificationCategorySettings',
        input,
        meta: { fromNationalId: nationalId },
        updateSettings: (settings) =>
          this.service.updateActorSettings(user, nationalId, settings),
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
   * Applies the sender and category changes and then the priority flag. The
   * two writes hit separate endpoints and cannot be made atomic, so each one
   * is audited on its own: applied sender and category changes are recorded
   * even when the priority write fails afterwards.
   */
  private async applyAuditedUpdates({
    user,
    action,
    input,
    meta = {},
    updateSettings,
    updatePriority,
  }: {
    user: User
    action: string
    input: UpdateNotificationCategoriesInput
    meta?: Record<string, unknown>
    updateSettings: (settings: {
      categories: NotificationCategoryInput[]
      senders: NotificationSenderInput[]
    }) => Promise<void>
    updatePriority: (value: boolean) => Promise<void>
  }): Promise<void> {
    const categories = input.categories ?? []
    const senders = input.senders ?? []
    await this.assertSendersEnabled(user, senders)

    const keysWhere = (blocked: boolean) =>
      categories
        .filter((c) => c.blocked === blocked)
        .map(({ senderId, category }) => toCategoryKey(senderId, category))
    const sendersWhere = (blocked: boolean) =>
      senders
        .filter((s) => s.blocked === blocked)
        .map(({ senderId }) => normalizeSenderId(senderId))

    await this.auditService.auditPromise(
      {
        auth: user,
        namespace: AUDIT_NAMESPACE,
        action,
        resources: [
          ...categories.map(({ senderId, category }) =>
            toCategoryKey(senderId, category),
          ),
          ...senders.map(({ senderId }) => normalizeSenderId(senderId)),
        ],
        meta: {
          ...meta,
          blocked: keysWhere(true),
          unblocked: keysWhere(false),
          blockedSenders: sendersWhere(true),
          unblockedSenders: sendersWhere(false),
        },
      },
      updateSettings({ categories, senders }),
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
      // Make it explicit that the sender and category changes were already
      // applied.
      this.logger.error('partial notification settings update', {
        category: LOG_CATEGORY,
        action,
        error: getErrorMessage(e),
      })
      throw new InternalServerErrorException(
        categories.length > 0 || senders.length > 0
          ? 'Notification settings were updated, but updating onlyActionablePriorityNotifications failed'
          : 'Updating onlyActionablePriorityNotifications failed',
      )
    }
  }

  // Checked here rather than with @FeatureFlag, which would gate category
  // settings too
  private async assertSendersEnabled(
    user: User,
    senders: NotificationSenderInput[],
  ): Promise<void> {
    if (senders.length === 0) {
      return
    }

    const sendersEnabled = await this.featureFlagService.getValue(
      Features.isNotificationBlockedSendersEnabled,
      false,
      user,
    )
    if (!sendersEnabled) {
      throw new BadRequestException('Blocking senders is not enabled')
    }
  }
}
