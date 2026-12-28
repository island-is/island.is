import { Args, Query, Resolver } from '@nestjs/graphql'
import { UseGuards } from '@nestjs/common'
import {
  CurrentUser,
  IdsUserGuard,
  Scopes,
  ScopesGuard,
  type User,
} from '@island.is/auth-nest-tools'
import { Audit, AuditService } from '@island.is/nest/audit'
import { ApiScope } from '@island.is/auth/scopes'
import { UserShip } from '../models/userShip.model'
import { UserShipsCollection } from '../models/userShipsCollection.model'
import { UserShipsService } from '../services/userShips.service'
import { UserShipInput } from '../dto/userShip.input'
import { CodeOwner } from '@island.is/nest/core'
import { CodeOwners } from '@island.is/shared/constants'

const namespace = '@island.is/api/ship-registry'

@CodeOwner(CodeOwners.Hugsmidjan)
@UseGuards(IdsUserGuard, ScopesGuard)
@Scopes(ApiScope.ships)
@Audit({ namespace })
@Resolver(() => UserShip)
export class UserShipsResolver {
  constructor(
    private readonly userShipsService: UserShipsService,
    private readonly auditService: AuditService,
  ) {}

  @Query(() => UserShipsCollection, {
    name: 'shipRegistryUserShips',
    nullable: true,
  })
  @Audit()
  async userShips(@CurrentUser() user: User): Promise<UserShipsCollection> {
    return this.userShipsService.getUserShips(user)
  }

  @Query(() => UserShip, {
    name: 'shipRegistryUserShip',
    nullable: true,
  })
  async userShip(
    @Args('input') input: UserShipInput,
    @CurrentUser() user: User,
  ): Promise<UserShip | null> {
    return this.auditService.auditPromise(
      {
        auth: user,
        namespace,
        action: 'userShip',
        resources: input.registrationNumber,
      },
      this.userShipsService.getUserShip(user, input),
    )
  }
}
