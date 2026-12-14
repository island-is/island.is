import type { GraphQLContext } from '@island.is/auth-nest-tools'
import type { UserNotificationApi } from '@island.is/clients/user-notification'
import {
  createCurrentUser,
  createNationalId,
} from '@island.is/testing/fixtures'

import { ActorCategoriesLoader } from './actorCategories.loader'

describe('ActorCategoriesLoader', () => {
  it('loads the categories of every principal in one call', async () => {
    const [first, second] = [
      createNationalId('person'),
      createNationalId('person'),
    ]
    const category = {
      senderId: createNationalId('company'),
      category: 'skattar',
      categoryLabel: { is: 'Skattar' },
    }
    const findBulk = jest.fn().mockResolvedValue({
      principals: [
        { fromNationalId: first, categories: [category] },
        { fromNationalId: second, categories: [] },
      ],
    })
    const api = {
      withMiddleware: () => ({
        meNotificationsControllerFindActorCategoriesBulk: findBulk,
      }),
    } as unknown as UserNotificationApi
    const ctx = { req: { user: createCurrentUser() } } as GraphQLContext

    const loader = new ActorCategoriesLoader(api).generateDataLoader(ctx)
    const results = await Promise.all([loader.load(first), loader.load(second)])

    expect(findBulk).toHaveBeenCalledTimes(1)
    expect(findBulk).toHaveBeenCalledWith({
      findActorCategoriesBulkDto: { fromNationalIds: [first, second] },
    })
    expect(results).toEqual([[category], []])
  })
})
