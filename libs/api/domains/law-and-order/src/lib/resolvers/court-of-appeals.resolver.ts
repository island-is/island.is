import type { User } from '@island.is/auth-nest-tools'
import {
  CurrentUser,
  IdsUserGuard,
  Scopes,
  ScopesGuard,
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
import type { Locale } from '@island.is/shared/types'
import { UseGuards } from '@nestjs/common'
import { Args, Mutation, Query, Resolver } from '@nestjs/graphql'
import { GetAppealSummonsInput } from '../dto/getAppealSummonsInput'
import { GetCourtOfAppealsLawyersInput } from '../dto/getCourtOfAppealsLawyersInput'
import { GetVerdictsInput } from '../dto/getVerdictInput'
import { PostAppealSummonsChoiceInput } from '../dto/postAppealSummonsChoiceInput'
import { PostAppealDecisionInput } from '../dto/postVerdictAppealDecisionInput.model'
import { AppealSummons } from '../models/law-and-order/appealSummons.model'
import { Lawyers } from '../models/law-and-order/lawyers.model'
import { Verdict } from '../models/law-and-order/verdict.model'
import { CourtOfAppealsService } from '../services/court-of-appeals.service'

@UseGuards(IdsUserGuard, ScopesGuard, FeatureFlagGuard)
@Resolver()
@FeatureFlag(Features.isLawAndOrderCourtOfAppealsEnabled)
@Audit({ namespace: '@island.is/api/law-and-order' })
@Scopes(ApiScope.lawAndOrder)
@CodeOwner(CodeOwners.Hugsmidjan)
export class CourtOfAppealsResolver {
  constructor(private readonly courtOfAppealsService: CourtOfAppealsService) {}

  @Query(() => AppealSummons, {
    name: 'lawAndOrderAppealSummons',
    nullable: true,
  })
  @Audit()
  getAppealSummons(
    @CurrentUser() user: User,
    @Args('input') input: GetAppealSummonsInput,
    @Args('locale', { type: () => String, nullable: true })
    locale: Locale = 'is',
  ) {
    return this.courtOfAppealsService.getAppealSummons(
      user,
      input.caseId,
      locale,
    )
  }

  @Mutation(() => AppealSummons, {
    name: 'lawAndOrderAppealSummonsChoicePost',
    nullable: true,
  })
  @Audit()
  postAppealSummonsChoice(
    @CurrentUser() user: User,
    @Args('input') input: PostAppealSummonsChoiceInput,
    @Args('locale', { type: () => String, nullable: true })
    locale: Locale = 'is',
  ) {
    return this.courtOfAppealsService.postAppealSummonsChoice(
      user,
      input,
      locale,
    )
  }

  @Query(() => Lawyers, {
    name: 'lawAndOrderCourtOfAppealsLawyers',
    nullable: true,
  })
  @Audit()
  getLawyers(
    @CurrentUser() user: User,
    @Args('input') input: GetCourtOfAppealsLawyersInput,
    @Args('locale', { type: () => String, nullable: true })
    locale: Locale = 'is',
  ) {
    return this.courtOfAppealsService.getLawyers(user, input.role, locale)
  }

  @Query(() => Verdict, {
    name: 'lawAndOrderCourtOfAppealsVerdict',
    nullable: true,
  })
  @Audit()
  getVerdict(
    @CurrentUser() user: User,
    @Args('input') input: GetVerdictsInput,
    @Args('locale', { type: () => String, nullable: true })
    locale: Locale = 'is',
  ) {
    return this.courtOfAppealsService.getVerdict(user, input.caseId, locale)
  }

  @Mutation(() => Verdict, {
    name: 'lawAndOrderCourtOfAppealsVerdictPost',
    nullable: true,
  })
  @Audit()
  postVerdict(
    @CurrentUser() user: User,
    @Args('input') input: PostAppealDecisionInput,
    @Args('locale', { type: () => String, nullable: true })
    locale: Locale = 'is',
  ) {
    return this.courtOfAppealsService.postVerdictAppealDecision(
      user,
      input,
      locale,
    )
  }
}
