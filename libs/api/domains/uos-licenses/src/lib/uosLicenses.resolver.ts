import { Args, Query, ResolveField, Resolver } from '@nestjs/graphql'
import { UseGuards } from '@nestjs/common'
import {
  CurrentUser,
  IdsUserGuard,
  Scopes,
  ScopesGuard,
  type User,
} from '@island.is/auth-nest-tools'
import { ApiScope } from '@island.is/auth/scopes'
import {
  type LogoUrl,
  type OrganizationLogoByReferenceIdDataLoader,
  OrganizationLogoByReferenceIdLoader,
} from '@island.is/cms'
import { Loader } from '@island.is/nest/dataloader'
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

/** Budget number (fjárlaganúmer) of Umhverfis- og orkustofnun, used to look up its logo in Contentful. */
const UOS_REFERENCE_ID = '14211'

@CodeOwner(CodeOwners.Deloitte)
@UseGuards(IdsUserGuard, ScopesGuard, FeatureFlagGuard)
@Scopes(ApiScope.uosLicenses)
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

  @ResolveField('logoUrl', () => String, { nullable: true })
  resolveLogoUrl(
    @Loader(OrganizationLogoByReferenceIdLoader)
    organizationLogoLoader: OrganizationLogoByReferenceIdDataLoader,
  ): Promise<LogoUrl> {
    return organizationLogoLoader.load(UOS_REFERENCE_ID)
  }
}
