import {
  Args,
  ID,
  Mutation,
  Parent,
  Query,
  ResolveField,
  Resolver,
} from '@nestjs/graphql'

import { UseGuards } from '@nestjs/common'

import type { User } from '@island.is/auth-nest-tools'
import {
  CurrentUser,
  IdsUserGuard,
  Scopes,
  ScopesGuard,
} from '@island.is/auth-nest-tools'
import { ApiScope } from '@island.is/auth/scopes'
import type {
  LogoUrl,
  OrganizationLogoByNationalIdDataLoader,
} from '@island.is/cms'
import { OrganizationLogoByNationalIdLoader } from '@island.is/cms'
import { CodeOwner } from '@island.is/nest/core'
import { CodeOwners } from '@island.is/shared/constants'
import { Audit } from '@island.is/nest/audit'
import { Loader } from '@island.is/nest/dataloader'
import {
  FeatureFlag,
  FeatureFlagGuard,
  Features,
} from '@island.is/nest/feature-flags'
import { LocaleEnum } from '@island.is/nest/graphql'

import { HealthDirectorateService } from '../health-directorate.service'
import { HealthDirectorateCreateConversationInput } from '../dto/createHealthConversation.input'
import { HealthDirectorateConversationIdInput } from '../dto/healthConversationId.input'
import { HealthDirectorateHealthConversationsFilterInput } from '../dto/healthConversationsFilter.input'
import { HealthDirectoratePaginatedHealthConversationsInput } from '../dto/paginatedHealthConversations.input'
import { HealthDirectorateReplyToConversationInput } from '../dto/replyToHealthConversation.input'
import { HealthDirectorateHealthConversation } from '../models/healthConversation.model'
import { HealthDirectoratePaginatedHealthConversations } from '../models/paginatedHealthConversations.model'
import { HealthDirectorateHealthConversationDetail } from '../models/healthConversationDetail.model'
import { HealthDirectorateHealthConversationRecipient } from '../models/healthConversationRecipient.model'
import { HealthDirectorateConversationOrganization } from '../models/healthConversationOrganization.model'
import { PasskeyRestricted } from '@island.is/api/domains/passkey-restriction'

@CodeOwner(CodeOwners.Hugsmidjan)
@PasskeyRestricted(Features.isHealthPasskeyStepUpRequired)
@UseGuards(IdsUserGuard, ScopesGuard, FeatureFlagGuard)
@Audit({ namespace: '@island.is/api/health-directorate' })
@Resolver(() => HealthDirectorateHealthConversation)
export class HealthConversationsResolver {
  constructor(private api: HealthDirectorateService) {}

  @Query(() => [HealthDirectorateHealthConversation], {
    name: 'healthDirectorateHealthConversations',
    nullable: true,
    deprecationReason: 'Use healthDirectoratePaginatedHealthConversations.',
  })
  @Audit()
  @Scopes(ApiScope.internal, ApiScope.health)
  @FeatureFlag(Features.isServicePortalHealthMessagesPageEnabled)
  getHealthConversations(
    @Args('input', {
      type: () => HealthDirectorateHealthConversationsFilterInput,
      nullable: true,
    })
    input: HealthDirectorateHealthConversationsFilterInput | undefined,
    @CurrentUser() user: User,
  ): Promise<HealthDirectorateHealthConversation[] | null> {
    return this.api.getHealthConversations(user, input?.status, input?.starred)
  }

  @Query(() => HealthDirectoratePaginatedHealthConversations, {
    name: 'healthDirectoratePaginatedHealthConversations',
    nullable: true,
  })
  @Audit()
  @Scopes(ApiScope.internal, ApiScope.health)
  @FeatureFlag(Features.isServicePortalHealthMessagesPageEnabled)
  getPaginatedHealthConversations(
    @Args('input', {
      type: () => HealthDirectoratePaginatedHealthConversationsInput,
      nullable: true,
    })
    input: HealthDirectoratePaginatedHealthConversationsInput | undefined,
    @CurrentUser() user: User,
  ): Promise<HealthDirectoratePaginatedHealthConversations | null> {
    return this.api.getPaginatedHealthConversations(user, input)
  }

  @Query(() => HealthDirectorateHealthConversationDetail, {
    name: 'healthDirectorateHealthConversation',
    nullable: true,
  })
  @Audit()
  @Scopes(ApiScope.internal, ApiScope.health)
  @FeatureFlag(Features.isServicePortalHealthMessagesPageEnabled)
  getHealthConversation(
    @Args('id', { type: () => ID }) id: string,
    @CurrentUser() user: User,
  ): Promise<HealthDirectorateHealthConversationDetail | null> {
    return this.api.getHealthConversation(user, id)
  }

  @Query(() => [HealthDirectorateHealthConversationRecipient], {
    name: 'healthDirectorateHealthConversationRecipients',
    nullable: true,
  })
  @Audit()
  @Scopes(ApiScope.internal, ApiScope.health)
  @FeatureFlag(Features.isServicePortalHealthMessagesPageEnabled)
  getHealthConversationRecipients(
    @Args('locale', { type: () => LocaleEnum, nullable: true })
    locale: LocaleEnum = LocaleEnum.Is,
    @CurrentUser() user: User,
  ): Promise<HealthDirectorateHealthConversationRecipient[] | null> {
    return this.api.getHealthConversationRecipients(user, locale)
  }

  @Mutation(() => HealthDirectorateHealthConversationDetail, {
    name: 'healthDirectorateCreateHealthConversation',
    nullable: true,
  })
  @Audit()
  @Scopes(ApiScope.internal, ApiScope.health)
  @FeatureFlag(Features.isServicePortalHealthMessagesPageEnabled)
  createHealthConversation(
    @Args('input') input: HealthDirectorateCreateConversationInput,
    @CurrentUser() user: User,
  ): Promise<HealthDirectorateHealthConversationDetail | null> {
    return this.api.createHealthConversation(user, input)
  }

  @Mutation(() => HealthDirectorateHealthConversationDetail, {
    name: 'healthDirectorateReplyToHealthConversation',
    nullable: true,
  })
  @Audit()
  @Scopes(ApiScope.internal, ApiScope.health)
  @FeatureFlag(Features.isServicePortalHealthMessagesPageEnabled)
  replyToHealthConversation(
    @Args('input') input: HealthDirectorateReplyToConversationInput,
    @CurrentUser() user: User,
  ): Promise<HealthDirectorateHealthConversationDetail | null> {
    return this.api.replyToHealthConversation(user, input.id, input)
  }

  @Mutation(() => Boolean, {
    name: 'healthDirectorateMarkHealthConversationAsRead',
  })
  @Audit()
  @Scopes(ApiScope.internal, ApiScope.health)
  @FeatureFlag(Features.isServicePortalHealthMessagesPageEnabled)
  markHealthConversationAsRead(
    @Args('input') input: HealthDirectorateConversationIdInput,
    @CurrentUser() user: User,
  ): Promise<boolean> {
    return this.api.markHealthConversationAsRead(user, input.id)
  }

  @Mutation(() => Boolean, {
    name: 'healthDirectorateArchiveHealthConversation',
  })
  @Audit()
  @Scopes(ApiScope.internal, ApiScope.health)
  @FeatureFlag(Features.isServicePortalHealthMessagesPageEnabled)
  archiveHealthConversation(
    @Args('input') input: HealthDirectorateConversationIdInput,
    @CurrentUser() user: User,
  ): Promise<boolean> {
    return this.api.archiveHealthConversation(user, input.id)
  }

  @Mutation(() => Boolean, {
    name: 'healthDirectorateUnarchiveHealthConversation',
  })
  @Audit()
  @Scopes(ApiScope.internal, ApiScope.health)
  @FeatureFlag(Features.isServicePortalHealthMessagesPageEnabled)
  unarchiveHealthConversation(
    @Args('input') input: HealthDirectorateConversationIdInput,
    @CurrentUser() user: User,
  ): Promise<boolean> {
    return this.api.unarchiveHealthConversation(user, input.id)
  }

  @Mutation(() => Boolean, {
    name: 'healthDirectorateStarHealthConversation',
  })
  @Audit()
  @Scopes(ApiScope.internal, ApiScope.health)
  @FeatureFlag(Features.isServicePortalHealthMessagesPageEnabled)
  starHealthConversation(
    @Args('input') input: HealthDirectorateConversationIdInput,
    @CurrentUser() user: User,
  ): Promise<boolean> {
    return this.api.starHealthConversation(user, input.id)
  }

  @Mutation(() => Boolean, {
    name: 'healthDirectorateUnstarHealthConversation',
  })
  @Audit()
  @Scopes(ApiScope.internal, ApiScope.health)
  @FeatureFlag(Features.isServicePortalHealthMessagesPageEnabled)
  unstarHealthConversation(
    @Args('input') input: HealthDirectorateConversationIdInput,
    @CurrentUser() user: User,
  ): Promise<boolean> {
    return this.api.unstarHealthConversation(user, input.id)
  }
}

@CodeOwner(CodeOwners.Hugsmidjan)
@PasskeyRestricted(Features.isHealthPasskeyStepUpRequired)
@UseGuards(IdsUserGuard, ScopesGuard, FeatureFlagGuard)
@Resolver(() => HealthDirectorateConversationOrganization)
export class HealthConversationOrganizationResolver {
  @ResolveField('logoUrl', () => String, { nullable: true })
  resolveLogoUrl(
    @Loader(OrganizationLogoByNationalIdLoader)
    organizationLogoLoader: OrganizationLogoByNationalIdDataLoader,
    @Parent() organization: HealthDirectorateConversationOrganization,
  ): Promise<LogoUrl> {
    return organizationLogoLoader.load(organization.nationalId)
  }
}
