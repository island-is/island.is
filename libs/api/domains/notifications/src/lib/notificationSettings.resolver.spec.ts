import { ForbiddenException } from '@nestjs/common'
import type { AuditService } from '@island.is/nest/audit'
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
      updateActorCategories: jest.fn(),
      updateActorOnlyActionablePriorityNotifications: jest.fn(),
    }
    const resolver = new NotificationSettingsResolver(
      service as unknown as NotificationSettingsService,
      {} as AuditService,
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

    expect(service.updateActorCategories).not.toHaveBeenCalled()
    expect(
      service.updateActorOnlyActionablePriorityNotifications,
    ).not.toHaveBeenCalled()
  })
})
