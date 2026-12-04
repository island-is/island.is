import { Args, Query, Resolver } from '@nestjs/graphql'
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
import { UosLicensesService } from './uosLicenses.service'
import { UosLicense } from './models/uosLicense.model'
import { UosLicenses } from './models/uosLicenses.model'
import { UosLicensesInput } from './dto/uosLicenses.input'
import { UosLicenseInput } from './dto/uosLicense.input'

@CodeOwner(CodeOwners.Deloitte)
@UseGuards(IdsUserGuard, ScopesGuard, FeatureFlagGuard)
@Scopes(ApiScope.company)
@FeatureFlag(Features.isServicePortalUosLicensesPageEnabled)
@Audit({ namespace: '@island.is/api/uos-licenses' })
@Resolver(() => UosLicense)
export class UosLicensesResolver {
  constructor(private readonly service: UosLicensesService) {}

  @Query(() => UosLicenses, { name: 'uosLicenses', nullable: true })
  @Audit()
  async licenses(
    @CurrentUser() user: User,
    @Args('input', { nullable: true }) input?: UosLicensesInput,
  ): Promise<UosLicenses> {
    return this.service.getLicenses(user, input?.kind, input?.locale)
  }

  @Query(() => UosLicense, { name: 'uosLicense', nullable: true })
  @Audit()
  async license(
    @CurrentUser() user: User,
    @Args('input') input: UosLicenseInput,
  ): Promise<UosLicense | null> {
    return this.service.getLicense(user, input.id, input.locale)
  }
}
