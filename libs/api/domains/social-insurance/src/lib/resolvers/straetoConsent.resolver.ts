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
import { SocialInsuranceService } from '../socialInsurance.service'

@Resolver()
@UseGuards(IdsUserGuard, ScopesGuard, FeatureFlagGuard)
@Scopes(ApiScope.internal, ApiScope.socialInsuranceAdministration)
@FeatureFlag(Features.isServicePortalTRStraetoConsentEnabled)
@Audit({ namespace: '@island.is/api/social-insurance' })
@CodeOwner(CodeOwners.Hugsmidjan)
export class StraetoConsentResolver {
  constructor(private readonly service: SocialInsuranceService) {}

  @Query(() => Boolean, {
    name: 'socialInsuranceCanShareWithStraeto',
    nullable: true,
  })
  @Audit()
  canShareWithStraeto(@CurrentUser() user: User): Promise<boolean> {
    return this.service.canShareWithStraeto(user)
  }

  @Query(() => Boolean, {
    name: 'socialInsuranceIsSharingWithStraeto',
    nullable: true,
  })
  @Audit()
  isSharingWithStraeto(@CurrentUser() user: User): Promise<boolean> {
    return this.service.isSharingWithStraeto(user)
  }

  @Mutation(() => Boolean, {
    name: 'updateSocialInsuranceStraetoConsent',
  })
  @Audit<boolean>({
    meta: (isSharing) => ({ isSharing }),
  })
  updateStraetoConsent(
    @Args('input') input: StraetoConsentInput,
    @CurrentUser() user: User,
  ): Promise<boolean> {
    return this.service.setStraetoConsent(user, input.isSharing)
  }
}
