import { Injectable } from '@nestjs/common'

import { User } from '@island.is/auth-nest-tools'

import { ApplicationTypes } from '@island.is/application/types'

import {
  DelegationGuard,
  DelegationRequest,
} from '../application/guards/delegation.guard'

/**
 * Checks an actor's delegation against the type of the application the SDF
 * route names. The type comes from the stored application, which the actor
 * cannot choose, and only falls back to what the request says when no
 * application is found for the user or the route has no application id.
 */
@Injectable()
export class SdfDelegationGuard extends DelegationGuard {
  protected async resolveTypeId(
    request: DelegationRequest,
    user: User,
  ): Promise<ApplicationTypes | null | undefined> {
    return (
      (await this.getTypeIdFromApplicationId(
        request.params.applicationId,
        user,
      )) ||
      request.query.typeId ||
      request.body.typeId ||
      (await this.getTypeIdFromToken(request.body.token, user))
    )
  }
}
