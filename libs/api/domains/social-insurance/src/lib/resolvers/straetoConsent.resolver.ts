import { Mutation, Query, Resolver } from '@nestjs/graphql'
import { UseGuards } from '@nestjs/common'
import {
  CurrentUser,
  IdsUserGuard,
  Scopes,
  ScopesGuard,
  type User,
} from '@island.is/auth-nest-tools'
import { ApiScope } from '@island.is/auth/scopes'
import { Audit } from '@island.is/nest/audit'
import { CodeOwner } from '@island.is/nest/core'
import { CodeOwners } from '@island.is/shared/constants'
import { StraetoConsent } from '../models/straeto/straetoConsent.model'
import { SocialInsuranceService } from '../socialInsurance.service'

@Resolver(() => StraetoConsent)
@UseGuards(IdsUserGuard, ScopesGuard)
@Scopes(ApiScope.internal, ApiScope.socialInsuranceAdministration)
@Audit({ namespace: '@island.is/api/social-insurance' })
@CodeOwner(CodeOwners.Hugsmidjan)
export class StraetoConsentResolver {
  constructor(private readonly service: SocialInsuranceService) {}

  @Query(() => StraetoConsent, {
    name: 'socialInsuranceStraetoConsent',
  })
  @Audit()
  getStraetoConsent(@CurrentUser() user: User): Promise<StraetoConsent> {
    return this.service.getStraetoConsent(user)
  }

  @Mutation(() => StraetoConsent, {
    name: 'socialInsuranceToggleStraetoConsent',
  })
  @Audit()
  toggleStraetoConsent(@CurrentUser() user: User): Promise<StraetoConsent> {
    return this.service.toggleStraetoConsent(user)
  }
}
