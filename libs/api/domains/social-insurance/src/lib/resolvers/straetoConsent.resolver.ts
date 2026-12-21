import { Args, Mutation, Query, Resolver } from '@nestjs/graphql'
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
import {
  FeatureFlag,
  FeatureFlagGuard,
  Features,
} from '@island.is/nest/feature-flags'
import { CodeOwners } from '@island.is/shared/constants'
import { StraetoConsentInput } from '../dtos/straetoConsent.input'
import { StraetoConsent } from '../models/straeto/straetoConsent.model'
import { SocialInsuranceService } from '../socialInsurance.service'

@Resolver(() => StraetoConsent)
@UseGuards(IdsUserGuard, ScopesGuard, FeatureFlagGuard)
@Scopes(ApiScope.internal, ApiScope.socialInsuranceAdministration)
@FeatureFlag(Features.isServicePortalTRStraetoConsentEnabled)
@Audit({ namespace: '@island.is/api/social-insurance' })
@CodeOwner(CodeOwners.Hugsmidjan)
export class StraetoConsentResolver {
  constructor(private readonly service: SocialInsuranceService) {}

  @Query(() => StraetoConsent, {
    name: 'socialInsuranceStraetoConsent',
    nullable: true,
  })
  @Audit()
  getStraetoConsent(@CurrentUser() user: User): Promise<StraetoConsent | null> {
    return this.service.getStraetoConsent(user)
  }

  @Mutation(() => StraetoConsent, {
    name: 'updateSocialInsuranceStraetoConsent',
  })
  @Audit<StraetoConsent>({
    meta: (consent) => ({ isSharing: consent.isSharing }),
  })
  updateStraetoConsent(
    @Args('input') input: StraetoConsentInput,
    @CurrentUser() user: User,
  ): Promise<StraetoConsent> {
    return this.service.setStraetoConsent(user, input.isSharing)
  }
}
