import { UseGuards } from '@nestjs/common'
import {
  Args,
  ID,
  Parent,
  Query,
  ResolveField,
  Resolver,
} from '@nestjs/graphql'

import { ApiScope } from '@island.is/auth/scopes'
import type { User } from '@island.is/auth-nest-tools'
import {
  CurrentUser,
  IdsUserGuard,
  Scopes,
  ScopesGuard,
} from '@island.is/auth-nest-tools'
import { Audit, AuditService } from '@island.is/nest/audit'
import { CodeOwner } from '@island.is/nest/core'
import {
  FeatureFlag,
  FeatureFlagGuard,
  Features,
} from '@island.is/nest/feature-flags'
import { CodeOwners } from '@island.is/shared/constants'

import { FarmerLandSubsidiesInput } from './dto/farmerLandSubsidies.input.model'
import { FarmerLand } from './models/farmerLand.model'
import { LandsCollection } from './models/farmerLandsCollection.model'
import { FarmerLandSubsidiesCollection } from './models/farmerLandSubsidiesCollection.model'
import { LandBeneficiary } from './models/landBeneficiary.model'
import { LandRegistryEntry } from './models/landRegistryEntry.model'
import { FarmersService } from './farmers.service'

const namespace = '@island.is/api/farmers'

@UseGuards(IdsUserGuard, ScopesGuard, FeatureFlagGuard)
@Scopes(ApiScope.internal, ApiScope.internalProcuring)
@FeatureFlag(Features.isServicePortalFarmersLandsPageEnabled)
@Audit({ namespace })
@CodeOwner(CodeOwners.Hugsmidjan)
@Resolver(() => FarmerLand)
export class FarmersResolver {
  constructor(
    private readonly farmersService: FarmersService,
    private readonly auditService: AuditService,
  ) {}

  @Query(() => LandsCollection, { name: 'farmerLands', nullable: true })
  @Audit()
  async farmerLandsList(@CurrentUser() user: User): Promise<LandsCollection> {
    return this.farmersService.getList(user)
  }

  @Query(() => FarmerLand, { name: 'farmerLand', nullable: true })
  @Audit()
  async getFarmerLand(
    @CurrentUser() user: User,
    @Args('id', { type: () => ID }) id: string,
  ): Promise<FarmerLand | null> {
    return this.farmersService.getLand(user, id)
  }

  @Query(() => FarmerLandSubsidiesCollection, {
    name: 'farmerLandSubsidies',
    nullable: true,
  })
  @Audit()
  async getFarmerLandSubsidies(
    @CurrentUser() user: User,
    @Args('input', { type: () => FarmerLandSubsidiesInput })
    input: FarmerLandSubsidiesInput,
  ): Promise<FarmerLandSubsidiesCollection | null> {
    return this.farmersService.getSubsidies(user, input)
  }

  @ResolveField('beneficiaries', () => [LandBeneficiary], { nullable: true })
  async resolveBeneficiaries(
    @CurrentUser() user: User,
    @Parent() land: FarmerLand,
  ): Promise<LandBeneficiary[] | null> {
    this.auditService.audit({
      auth: user,
      namespace,
      action: 'resolveBeneficiaries',
      resources: land.id,
    })
    return this.farmersService.getBeneficiaries(user, land.id)
  }

  @ResolveField('landRegistry', () => [LandRegistryEntry], { nullable: true })
  async resolveLandRegistry(
    @CurrentUser() user: User,
    @Parent() land: FarmerLand,
  ): Promise<LandRegistryEntry[] | null> {
    this.auditService.audit({
      auth: user,
      namespace,
      action: 'resolveLandRegistry',
      resources: land.id,
    })
    return this.farmersService.getLandRegistry(user, land.id)
  }
}
