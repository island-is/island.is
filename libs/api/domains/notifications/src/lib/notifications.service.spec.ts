import type { Logger } from '@island.is/logging'
import {
  NotificationListFilter,
  type UserNotificationApi,
} from '@island.is/clients/user-notification'
import { createCurrentUser } from '@island.is/testing/fixtures'

import { NotificationsService } from './notifications.service'
import { UserNotificationsFilter } from './notifications.model'

describe('NotificationsService.getNotifications', () => {
  const user = createCurrentUser()
  const pageInfo = { hasNextPage: false }

  const setup = () => {
    const findMany = jest
      .fn()
      .mockResolvedValue({ data: [], totalCount: 0, pageInfo })
    const api = {
      withMiddleware: () => ({ meNotificationsControllerFindMany: findMany }),
    } as unknown as UserNotificationApi
    const logger = { debug: jest.fn() } as unknown as Logger
    return { service: new NotificationsService(logger, api), findMany }
  }

  it('does not send a filter when none is given', async () => {
    const { service, findMany } = setup()

    await service.getNotifications('is', user, { limit: 5, after: 'abc' })

    expect(findMany).toHaveBeenCalledWith({
      locale: 'is',
      limit: 5,
      before: undefined,
      after: 'abc',
      filter: undefined,
    })
  })

  it.each`
    filter                                               | expected
    ${UserNotificationsFilter.ACTIONABLE_UNREAD}         | ${NotificationListFilter.ACTIONABLEUNREAD}
    ${UserNotificationsFilter.EXCLUDE_ACTIONABLE_UNREAD} | ${NotificationListFilter.EXCLUDEACTIONABLEUNREAD}
  `(
    'passes $filter to the user-notification service',
    async ({ filter, expected }) => {
      const { service, findMany } = setup()

      await service.getNotifications('is', user, undefined, filter)

      expect(findMany).toHaveBeenCalledWith(
        expect.objectContaining({ filter: expected }),
      )
      // Same values on both sides of the contract
      expect(expected).toBe(filter)
    },
  )
})
