import { UseGuards } from '@nestjs/common'
import { Query, Resolver } from '@nestjs/graphql'

import {
  CurrentUser,
  IdsUserGuard,
  Scopes,
  ScopesGuard,
  type User,
} from '@island.is/auth-nest-tools'
import { ApiScope } from '@island.is/auth/scopes'
import { CodeOwner } from '@island.is/nest/core'
import { Features } from '@island.is/nest/feature-flags'
import { CodeOwners } from '@island.is/shared/constants'

import { PasskeyRestrictionService } from './passkey-restriction.service'

// Any scope that reads health data, since that is what's restricted.
@UseGuards(IdsUserGuard, ScopesGuard)
@Scopes(
  ApiScope.health,
  ApiScope.healthAppointments,
  ApiScope.healthAssistiveAndNutrition,
  ApiScope.healthDentists,
  ApiScope.healthDispensations,
  ApiScope.healthHealthcare,
  ApiScope.healthLists,
  ApiScope.healthMedicines,
  ApiScope.healthPayments,
  ApiScope.healthPrescription,
  ApiScope.healthRightsStatus,
  ApiScope.healthTherapies,
)
@Resolver()
@CodeOwner(CodeOwners.Aranja)
export class PasskeyRestrictionResolver {
  constructor(
    private readonly passkeyRestrictionService: PasskeyRestrictionService,
  ) {}

  @Query(() => Boolean, {
    name: 'healthPasskeyRestricted',
    nullable: true,
    description:
      'Whether this session logged in with a passkey and so gets no health data.',
  })
  healthPasskeyRestricted(@CurrentUser() user: User): Promise<boolean> {
    return this.passkeyRestrictionService.isRestricted(
      user,
      Features.isHealthPasskeyStepUpRequired,
    )
  }
}
