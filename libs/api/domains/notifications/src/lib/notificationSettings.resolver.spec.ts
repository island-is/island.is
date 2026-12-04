import { BadRequestException, ForbiddenException } from '@nestjs/common'
import type { AuditService } from '@island.is/nest/audit'
import type { FeatureFlagService } from '@island.is/nest/feature-flags'
import type { Logger } from '@island.is/logging'
import type { OrganizationTitleByNationalIdDataLoader } from '@island.is/cms'
import {
  createCurrentUser,
  createNationalId,
} from '@island.is/testing/fixtures'

import { NotificationSettingsResolver } from './notificationSettings.resolver'
import type { NotificationSettingsService } from './notificationSettings.service'

describe('NotificationSettingsResolver.updateActorNotificationCategorySettings', () => {
  it('rejects delegated sessions without writing anything', async () => {
    const service = {
      updateActorSettings: jest.fn(),
      updateActorOnlyActionablePriorityNotifications: jest.fn(),
    }
    const resolver = new NotificationSettingsResolver(
      service as unknown as NotificationSettingsService,
      {} as AuditService,
      {} as FeatureFlagService,
      {} as Logger,
    )
    const user = createCurrentUser({
      actor: { nationalId: createNationalId('person') },
    })

    await expect(
      resolver.updateActorNotificationCategorySettings(
        user,
        {} as OrganizationTitleByNationalIdDataLoader,
        {
          fromNationalId: createNationalId('company'),
          categories: [],
          onlyActionablePriorityNotifications: true,
        },
      ),
    ).rejects.toThrow(ForbiddenException)

    expect(service.updateActorSettings).not.toHaveBeenCalled()
    expect(
      service.updateActorOnlyActionablePriorityNotifications,
    ).not.toHaveBeenCalled()
  })
})

describe('NotificationSettingsResolver blocked senders', () => {
  const user = createCurrentUser()
  const titleLoader = {} as OrganizationTitleByNationalIdDataLoader

  const setup = (sendersEnabled: boolean) => {
    const service = {
      updateSettings: jest.fn().mockResolvedValue(undefined),
      updateActorSettings: jest.fn().mockResolvedValue(undefined),
      getNotificationSettings: jest.fn().mockResolvedValue({ senders: [] }),
    }
    const auditService = {
      auditPromise: jest.fn((_audit, promise: Promise<unknown>) => promise),
    }
    const featureFlagService = {
      getValue: jest.fn().mockResolvedValue(sendersEnabled),
    }
    const logger = { info: jest.fn(), warn: jest.fn(), error: jest.fn() }

    const resolver = new NotificationSettingsResolver(
      service as unknown as NotificationSettingsService,
      auditService as unknown as AuditService,
      featureFlagService as unknown as FeatureFlagService,
      logger as unknown as Logger,
    )

    return { resolver, service }
  }

  const input = {
    senders: [{ senderId: createNationalId('company'), blocked: true }],
  }

  it('should reject sender changes when the feature flag is disabled', async () => {
    const { resolver, service } = setup(false)

    await expect(
      resolver.updateNotificationCategorySettings(user, titleLoader, input),
    ).rejects.toBeInstanceOf(BadRequestException)
    expect(service.updateSettings).not.toHaveBeenCalled()
  })

  it('should update sender settings when the feature flag is enabled', async () => {
    const { resolver, service } = setup(true)

    await resolver.updateNotificationCategorySettings(user, titleLoader, input)

    expect(service.updateSettings).toHaveBeenCalledWith(user, {
      categories: [],
      senders: input.senders,
    })
  })

  it('should reject actor sender changes when the feature flag is disabled', async () => {
    const { resolver, service } = setup(false)

    await expect(
      resolver.updateActorNotificationCategorySettings(user, titleLoader, {
        ...input,
        fromNationalId: createNationalId('person'),
      }),
    ).rejects.toBeInstanceOf(BadRequestException)
    expect(service.updateActorSettings).not.toHaveBeenCalled()
  })
})
