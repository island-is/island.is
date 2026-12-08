import { UseGuards } from '@nestjs/common'
import { Args, Mutation, Query, Resolver } from '@nestjs/graphql'

import {
  CurrentUser,
  IdsUserGuard,
  Scopes,
  ScopesGuard,
  type User,
} from '@island.is/auth-nest-tools'
import { ApiScope } from '@island.is/auth/scopes'

import { RemoveAppLoginInput } from '../dto/appLogin.input'
import { AppLogin } from '../models/appLogin.model'
import { AppLoginService } from '../services/appLogin.service'

@UseGuards(IdsUserGuard, ScopesGuard)
@Scopes(ApiScope.internal)
@Resolver(() => AppLogin)
export class AppLoginResolver {
  constructor(private readonly appLoginService: AppLoginService) {}

  @Query(() => [AppLogin], { name: 'authAppLogins', nullable: true })
  getAppLogins(@CurrentUser() user: User): Promise<AppLogin[]> {
    return this.appLoginService.getAppLogins(user)
  }

  @Mutation(() => Boolean, { name: 'removeAuthAppLogin' })
  removeAppLogin(
    @CurrentUser() user: User,
    @Args('input') input: RemoveAppLoginInput,
  ): Promise<boolean> {
    return this.appLoginService.removeAppLogin(user, input.id)
  }
}
