import DataLoader from 'dataloader'
import { Injectable } from '@nestjs/common'

import { AuthMiddleware } from '@island.is/auth-nest-tools'
import type { GraphQLContext } from '@island.is/auth-nest-tools'
import {
  UserNotificationApi,
  type NotificationCategoryDto,
} from '@island.is/clients/user-notification'
import type { NestDataLoader } from '@island.is/nest/dataloader'

// The bulk endpoint accepts at most 100 principals per request
const MAX_BATCH_SIZE = 100

export type ActorCategoriesDataLoader = DataLoader<
  string,
  NotificationCategoryDto[],
  string
>

/**
 * Categories the current user has received as a delegate, keyed by the
 * principal's national id. Loads every actor profile in a request with one
 * call instead of one per profile.
 */
@Injectable()
export class ActorCategoriesLoader
  implements NestDataLoader<string, NotificationCategoryDto[]>
{
  constructor(private readonly userNotificationApi: UserNotificationApi) {}

  generateDataLoader(ctx: GraphQLContext): ActorCategoriesDataLoader {
    return new DataLoader(
      async (fromNationalIds) => {
        const user = ctx.req.user
        if (!user) {
          throw new Error(
            'ActorCategoriesLoader requires an authenticated user',
          )
        }

        const { principals } = await this.userNotificationApi
          .withMiddleware(new AuthMiddleware(user))
          .meNotificationsControllerFindActorCategoriesBulk({
            findActorCategoriesBulkDto: {
              fromNationalIds: [...fromNationalIds],
            },
          })

        const byPrincipal = new Map(
          principals.map(({ fromNationalId, categories }) => [
            fromNationalId,
            categories,
          ]),
        )
        return fromNationalIds.map((id) => byPrincipal.get(id) ?? [])
      },
      { maxBatchSize: MAX_BATCH_SIZE },
    )
  }
}
